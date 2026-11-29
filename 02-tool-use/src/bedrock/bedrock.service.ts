import {
  BedrockRuntimeClient,
  ConverseCommand,
  ConverseStreamCommand,
  type Message,
  type TokenUsage,
  type ToolConfiguration,
} from '@aws-sdk/client-bedrock-runtime';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BEDROCK } from './bedrock.tokens.js';

const MAX_TOKENS = 1_000;

@Injectable()
export class BedrockService {
  private readonly logger = new Logger(BedrockService.name);
  readonly modelId: string;

  constructor(
    @Inject(BEDROCK) private readonly client: BedrockRuntimeClient,
    config: ConfigService,
  ) {
    this.modelId = config.getOrThrow('BEDROCK_MODEL_ID');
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
      }),
    );
    this.logUsage(response.usage);
    return response;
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

  private logStop(stopReason: string | undefined) {
    if (stopReason !== 'end_turn') this.logger.warn(`stopReason=${stopReason}`);
  }
}

/** Склеює текстові блоки відповіді. Інші блоки (наприклад, міркування моделі) пропускаємо. */
export function textOf(message: Message | undefined): string {
  return (message?.content ?? []).map((block) => block.text ?? '').join('');
}
