import {
  BedrockAgentRuntimeClient,
  RetrieveAndGenerateCommand,
} from '@aws-sdk/client-bedrock-agent-runtime';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';
import { describe, expect, it } from 'vitest';
import { KnowledgeService } from './knowledge.service.js';

const agentMock = mockClient(BedrockAgentRuntimeClient);

describe('KnowledgeService.answer', () => {
  it('повертає відповідь і унікальні файли-джерела', async () => {
    const reference = {
      content: { text: 'Відкритий корм не повертається.' },
      location: {
        type: 'S3' as const,
        s3Location: { uri: 's3://docs/povernennya.md' },
      },
    };
    agentMock.on(RetrieveAndGenerateCommand).resolves({
      output: { text: 'Ні, відкритий корм повернути не можна.' },
      citations: [
        { retrievedReferences: [reference] },
        { retrievedReferences: [reference] },
      ],
      sessionId: 's1',
    });
    const config = new ConfigService({
      KNOWLEDGE_BASE_ID: 'test-kb',
      BEDROCK_MODEL_ID: 'test-model',
    });
    const knowledge = new KnowledgeService(
      new BedrockAgentRuntimeClient({}),
      config,
    );

    const result = await knowledge.answer('Чи можна повернути відкритий корм?');

    expect(result).toEqual({
      answer: 'Ні, відкритий корм повернути не можна.',
      sources: ['povernennya.md'],
    });
  });
});
