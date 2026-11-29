import {
  ApplyGuardrailCommand,
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
  type GuardrailConfiguration,
  ConverseStreamCommand,
  type Message,
  type TokenUsage,
  type ToolConfiguration,
} from '@aws-sdk/client-bedrock-runtime';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BEDROCK } from './bedrock.tokens.js';
import { firedPolicies } from './guardrail.js';

const MAX_TOKENS = 1_000;

@Injectable()
export class BedrockService {
  private readonly logger = new Logger(BedrockService.name);
  readonly modelId: string;
  private readonly guardrail: GuardrailConfiguration;

  constructor(
    @Inject(BEDROCK) private readonly client: BedrockRuntimeClient,
    config: ConfigService,
  ) {
    this.modelId = config.getOrThrow('BEDROCK_MODEL_ID');
    this.guardrail = {
      guardrailIdentifier: config.getOrThrow('GUARDRAIL_ID'),
      guardrailVersion: config.getOrThrow('GUARDRAIL_VERSION'),
      // trace показує, яке саме правило спрацювало
      trace: 'enabled',
    };
  }

  /** Один запит до моделі: повна відповідь приходить разом. */
  async converse(
    system: string,
    messages: Message[],
    toolConfig?: ToolConfiguration,
  ) {
    const response = await this.client.send(
      new ConverseCommand({
        modelId: this.modelId,
        system: [{ text: system }],
        messages,
        inferenceConfig: { maxTokens: MAX_TOKENS, temperature: 0.3 },
        toolConfig,
        guardrailConfig: this.guardrail,
      }),
    );
    this.logUsage(response.usage);
    this.logGuardrail(response);
    return response;
  }

  /**
   * Перевіряє текст guardrail-ом без виклику моделі.
   * Повертає повідомлення про блокування, якщо guardrail втрутився.
   */
  async checkInput(text: string): Promise<string | null> {
    const response = await this.client.send(
      new ApplyGuardrailCommand({
        guardrailIdentifier: this.guardrail.guardrailIdentifier,
        guardrailVersion: this.guardrail.guardrailVersion,
        source: 'INPUT',
        content: [{ text: { text } }],
      }),
    );
    if (response.action !== 'GUARDRAIL_INTERVENED') return null;

    const policies = (response.assessments ?? []).flatMap(firedPolicies);
    this.logger.warn(`guardrail: ${policies.join(', ')}`);
    return response.outputs?.[0]?.text ?? 'Запит заблоковано';
  }

  /** Те саме, але текст приходить шматками, щойно модель їх згенерує. */
  async *converseStream(
    system: string,
    messages: Message[],
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const response = await this.client.send(
      new ConverseStreamCommand({
        modelId: this.modelId,
        system: [{ text: system }],
        messages,
        inferenceConfig: { maxTokens: MAX_TOKENS, temperature: 0.3 },
      }),
      // Клієнт пішов - обриваємо запит, щоб не платити за непотрібні токени
      { abortSignal: signal },
    );

    for await (const event of response.stream ?? []) {
      const text = event.contentBlockDelta?.delta?.text;
      if (text) yield text;
      if (event.messageStop) this.logStop(event.messageStop.stopReason);
      if (event.metadata) this.logUsage(event.metadata.usage);
    }
  }

  private logUsage(usage: TokenUsage | undefined) {
    this.logger.log(
      `model=${this.modelId} in=${usage?.inputTokens} out=${usage?.outputTokens}`,
    );
  }

  private logGuardrail(response: ConverseCommandOutput) {
    if (response.stopReason !== 'guardrail_intervened') return;
    const trace = response.trace?.guardrail;
    const inputAssessments = Object.values(trace?.inputAssessment ?? {});
    const outputAssessments = Object.values(trace?.outputAssessments ?? {});
    const assessments = [...inputAssessments, ...outputAssessments.flat()];
    this.logger.warn(
      `guardrail: ${assessments.flatMap(firedPolicies).join(', ')}`,
    );
  }

  private logStop(stopReason: string | undefined) {
    if (stopReason !== 'end_turn') this.logger.warn(`stopReason=${stopReason}`);
  }
}

/** Склеює текстові блоки відповіді. Інші блоки (наприклад, міркування моделі) пропускаємо. */
export function textOf(message: Message | undefined): string {
  return (message?.content ?? []).map((block) => block.text ?? '').join('');
}
