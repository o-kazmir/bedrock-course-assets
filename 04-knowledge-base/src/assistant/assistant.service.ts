import type {
  ContentBlock,
  Message,
  ToolUseBlock,
} from '@aws-sdk/client-bedrock-runtime';
import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { BedrockService, textOf } from '../bedrock/bedrock.service.js';
import { KnowledgeService } from '../knowledge/knowledge.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { ASSISTANT_PROMPT, TRIAGE_PROMPT } from './assistant.prompt.js';
import { ASSISTANT_TOOLS, TRIAGE_TOOLS } from './tools.js';

// Запобіжник: модель не може викликати інструменти безкінечно
const MAX_TOOL_ROUNDS = 5;

// Те, що інструмент повертає моделі
type ToolOutput = Record<string, unknown>;

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly bedrock: BedrockService,
    private readonly orders: OrdersService,
    private readonly knowledge: KnowledgeService,
  ) {}

  /** Відповідь на запитання. Модель може попросити викликати інструменти. */
  async ask(question: string) {
    // guardContent: guardrail перевіряє лише слова клієнта,
    // а не системний промпт і не результати наших інструментів
    const messages: Message[] = [
      {
        role: 'user',
        content: [{ guardContent: { text: { text: question } } }],
      },
    ];
    const toolCalls: string[] = [];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await this.bedrock.converse(
        ASSISTANT_PROMPT,
        messages,
        ASSISTANT_TOOLS,
      );
      const reply = response.output!.message!;
      messages.push(reply);

      if (response.stopReason !== 'tool_use') {
        return {
          answer: textOf(reply),
          stopReason: response.stopReason,
          blocked: response.stopReason === 'guardrail_intervened',
          toolCalls,
        };
      }

      const toolUses = findToolUses(reply);
      toolCalls.push(...toolUses.map(describeToolUse));
      messages.push({
        role: 'user',
        content: await Promise.all(toolUses.map((t) => this.runTool(t))),
      });
    }

    throw new BadGatewayException(
      'Модель не дала відповіді за 5 викликів інструментів',
    );
  }

  /** Розбирає звернення у JSON заданої схеми. */
  async triage(message: string) {
    const response = await this.bedrock.converse(
      TRIAGE_PROMPT,
      [{ role: 'user', content: [{ text: message }] }],
      TRIAGE_TOOLS,
    );
    const toolUse = findToolUses(response.output!.message!)[0];
    if (!toolUse) {
      throw new BadGatewayException('Модель не викликала saveRequest');
    }
    return toolUse.input;
  }

  /** Стрімінг. Питання спершу перевіряємо guardrail-ом окремим запитом. */
  async *stream(question: string, signal: AbortSignal) {
    const blockedMessage = await this.bedrock.checkInput(question);
    if (blockedMessage) {
      yield blockedMessage;
      return;
    }
    yield* this.bedrock.converseStream(
      ASSISTANT_PROMPT,
      [{ role: 'user', content: [{ text: question }] }],
      signal,
    );
  }

  /** Виконує один інструмент і загортає результат у блок toolResult. */
  private async runTool(toolUse: ToolUseBlock): Promise<ContentBlock> {
    this.logger.log(`tool ${describeToolUse(toolUse)}`);
    const result = await this.executeTool(toolUse);
    return {
      toolResult: {
        toolUseId: toolUse.toolUseId,
        // Результат - JSON-рядок: моделі однаково, а типи простіші
        content: [{ text: JSON.stringify(result) }],
        status: 'error' in result ? 'error' : 'success',
      },
    };
  }

  private async executeTool({
    name,
    input,
  }: ToolUseBlock): Promise<ToolOutput> {
    // Вхід згенерувала модель: перевіряємо його, як будь-які дані ззовні
    const args = (input ?? {}) as Record<string, unknown>;
    switch (name) {
      case 'getOrderStatus':
        return this.getOrderStatus(args.orderId);
      case 'searchPolicies':
        return this.searchPolicies(args.query);
      default:
        return { error: `Невідомий інструмент ${name}` };
    }
  }

  private getOrderStatus(orderId: unknown): ToolOutput {
    if (typeof orderId !== 'string') {
      return { error: 'Потрібен orderId рядком' };
    }
    const order = this.orders.findById(orderId);
    if (!order) {
      return { error: `Замовлення ${orderId} не знайдено` };
    }
    return { ...order };
  }

  private async searchPolicies(query: unknown): Promise<ToolOutput> {
    if (typeof query !== 'string') {
      return { error: 'Потрібен query рядком' };
    }
    const passages = await this.knowledge.search(query);
    if (passages.length === 0) {
      return { error: 'У правилах магазину нічого не знайдено' };
    }
    return { passages };
  }
}

function findToolUses(message: Message): ToolUseBlock[] {
  return (message.content ?? []).flatMap((block) =>
    block.toolUse ? [block.toolUse] : [],
  );
}

function describeToolUse(toolUse: ToolUseBlock) {
  return `${toolUse.name}(${JSON.stringify(toolUse.input)})`;
}
