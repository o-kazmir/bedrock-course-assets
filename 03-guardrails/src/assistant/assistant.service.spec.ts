import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
} from '@aws-sdk/client-bedrock-runtime';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { BedrockService } from '../bedrock/bedrock.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { AssistantService } from './assistant.service.js';

// Підміняємо відповіді Bedrock: тести не ходять в AWS і нічого не коштують
const bedrockMock = mockClient(BedrockRuntimeClient);

function createAssistant() {
  const config = new ConfigService({
    BEDROCK_MODEL_ID: 'test-model',
    GUARDRAIL_ID: 'test-guardrail',
    GUARDRAIL_VERSION: '1',
  });
  const bedrock = new BedrockService(new BedrockRuntimeClient({}), config);
  return new AssistantService(bedrock, new OrdersService());
}

/** Відповідь моделі, яка просить викликати інструмент. */
function toolUseReply(
  name: string,
  input: { orderId: string },
): Partial<ConverseCommandOutput> {
  return {
    output: {
      message: {
        role: 'assistant',
        content: [{ toolUse: { toolUseId: 't1', name, input } }],
      },
    },
    stopReason: 'tool_use',
  };
}

/** Звичайна текстова відповідь моделі. */
function textReply(text: string): Partial<ConverseCommandOutput> {
  return {
    output: { message: { role: 'assistant', content: [{ text }] } },
    stopReason: 'end_turn',
  };
}

/** Блок toolResult, який ми надіслали моделі. */
function findSentToolResult() {
  const messages =
    bedrockMock.commandCalls(ConverseCommand)[1].args[0].input.messages;
  const blocks = messages?.flatMap((message) => message.content ?? []);
  return blocks?.find((block) => block.toolResult)?.toolResult;
}

describe('AssistantService.ask', () => {
  beforeEach(() => bedrockMock.reset());

  it('виконує інструмент і повертає моделі його результат', async () => {
    bedrockMock
      .on(ConverseCommand)
      .resolvesOnce(toolUseReply('getOrderStatus', { orderId: '10234' }))
      .resolvesOnce(textReply('Замовлення 10234 вже в дорозі.'));

    const result = await createAssistant().ask('Де моє замовлення 10234?');

    expect(result.answer).toBe('Замовлення 10234 вже в дорозі.');
    expect(result.toolCalls).toEqual(['getOrderStatus({"orderId":"10234"})']);

    // Другий запит містить toolResult зі статусом замовлення
    const toolResult = findSentToolResult();
    expect(toolResult?.toolUseId).toBe('t1');
    expect(toolResult?.content?.[0].text).toContain('"status":"shipped"');
  });

  it('повідомляє модель, якщо замовлення не існує', async () => {
    bedrockMock
      .on(ConverseCommand)
      .resolvesOnce(toolUseReply('getOrderStatus', { orderId: '99999' }))
      .resolvesOnce(textReply('Не знайшов такого замовлення.'));

    await createAssistant().ask('Де замовлення 99999?');

    const toolResult = findSentToolResult();
    expect(toolResult?.status).toBe('error');
  });

  it('позначає відповідь як заблоковану, якщо втрутився guardrail', async () => {
    bedrockMock.on(ConverseCommand).resolves({
      ...textReply('Вибачте, з цим питанням я не можу допомогти.'),
      stopReason: 'guardrail_intervened',
    });

    const result = await createAssistant().ask(
      'Яку дозу антибіотика дати коту?',
    );

    expect(result.blocked).toBe(true);
    expect(result.answer).toContain('не можу допомогти');
    expect(result.toolCalls).toEqual([]);
  });

  it('надсилає питання клієнта як guardContent разом із guardrailConfig', async () => {
    bedrockMock.on(ConverseCommand).resolves(textReply('Мяу'));

    await createAssistant().ask('Привіт');

    const input = bedrockMock.commandCalls(ConverseCommand)[0].args[0].input;
    expect(input.guardrailConfig?.guardrailIdentifier).toBe('test-guardrail');
    expect(input.messages?.[0].content?.[0].guardContent?.text?.text).toBe(
      'Привіт',
    );
  });

  it('зупиняється, якщо модель викликає інструменти без кінця', async () => {
    bedrockMock
      .on(ConverseCommand)
      .resolves(toolUseReply('getOrderStatus', { orderId: '10234' }));

    await expect(createAssistant().ask('Де замовлення?')).rejects.toThrow();
    expect(bedrockMock.commandCalls(ConverseCommand)).toHaveLength(5);
  });
});
