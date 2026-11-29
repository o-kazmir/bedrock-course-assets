import {
  BedrockAgentRuntimeClient,
  RetrieveCommand,
} from '@aws-sdk/client-bedrock-agent-runtime';
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
} from '@aws-sdk/client-bedrock-runtime';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { BedrockService } from '../bedrock/bedrock.service.js';
import { KnowledgeService } from '../knowledge/knowledge.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { AssistantService } from './assistant.service.js';

// Підміняємо відповіді Bedrock: тести не ходять в AWS і нічого не коштують
const bedrockMock = mockClient(BedrockRuntimeClient);
const agentMock = mockClient(BedrockAgentRuntimeClient);

function createAssistant() {
  const config = new ConfigService({
    BEDROCK_MODEL_ID: 'test-model',
    GUARDRAIL_ID: 'test-guardrail',
    GUARDRAIL_VERSION: '1',
    KNOWLEDGE_BASE_ID: 'test-kb',
  });
  const bedrock = new BedrockService(new BedrockRuntimeClient({}), config);
  const knowledge = new KnowledgeService(
    new BedrockAgentRuntimeClient({}),
    config,
  );
  return new AssistantService(bedrock, new OrdersService(), knowledge);
}

/** Відповідь моделі, яка просить викликати інструмент. */
function toolUseReply(
  name: string,
  input: Record<string, string>,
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
  beforeEach(() => {
    bedrockMock.reset();
    agentMock.reset();
  });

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

  it('шукає в Knowledge Base і передає знайдене моделі', async () => {
    agentMock.on(RetrieveCommand).resolves({
      retrievalResults: [
        {
          content: { text: 'Курʼєр Нової Пошти - 120 грн.' },
          location: {
            type: 'S3',
            s3Location: { uri: 's3://docs/dostavka.md' },
          },
          score: 0.7,
        },
      ],
    });
    bedrockMock
      .on(ConverseCommand)
      .resolvesOnce(toolUseReply('searchPolicies', { query: 'курʼєр' }))
      .resolvesOnce(textReply('Курʼєрська доставка коштує 120 грн.'));

    const result = await createAssistant().ask('Скільки коштує курʼєр?');

    expect(result.answer).toBe('Курʼєрська доставка коштує 120 грн.');
    const retrieveInput =
      agentMock.commandCalls(RetrieveCommand)[0].args[0].input;
    expect(retrieveInput.knowledgeBaseId).toBe('test-kb');
    expect(findSentToolResult()?.content?.[0].text).toContain('dostavka.md');
  });

  it('зупиняється, якщо модель викликає інструменти без кінця', async () => {
    bedrockMock
      .on(ConverseCommand)
      .resolves(toolUseReply('getOrderStatus', { orderId: '10234' }));

    await expect(createAssistant().ask('Де замовлення?')).rejects.toThrow();
    expect(bedrockMock.commandCalls(ConverseCommand)).toHaveLength(5);
  });
});
