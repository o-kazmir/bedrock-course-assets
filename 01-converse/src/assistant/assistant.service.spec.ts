import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { BedrockService } from '../bedrock/bedrock.service.js';
import { AssistantService } from './assistant.service.js';

// Підміняємо відповіді Bedrock: тести не ходять в AWS і нічого не коштують
const bedrockMock = mockClient(BedrockRuntimeClient);

function createAssistant() {
  const config = new ConfigService({ BEDROCK_MODEL_ID: 'test-model' });
  const bedrock = new BedrockService(new BedrockRuntimeClient({}), config);
  return new AssistantService(bedrock);
}

describe('AssistantService.ask', () => {
  beforeEach(() => bedrockMock.reset());

  it('повертає текст відповіді моделі', async () => {
    bedrockMock.on(ConverseCommand).resolves({
      output: {
        message: { role: 'assistant', content: [{ text: 'Мяу!' }] },
      },
      stopReason: 'end_turn',
      usage: { inputTokens: 50, outputTokens: 3, totalTokens: 53 },
    });

    const result = await createAssistant().ask('Привіт');

    expect(result.answer).toBe('Мяу!');
    expect(result.stopReason).toBe('end_turn');
  });

  it('надсилає системний промпт і запитання користувача', async () => {
    bedrockMock.on(ConverseCommand).resolves({});

    await createAssistant().ask('Чим годувати кошеня?');

    const input = bedrockMock.commandCalls(ConverseCommand)[0].args[0].input;
    expect(input.modelId).toBe('test-model');
    expect(input.system?.[0].text).toContain('Котячий Двір');
    expect(input.messages).toEqual([
      { role: 'user', content: [{ text: 'Чим годувати кошеня?' }] },
    ]);
  });
});
