import { BedrockAgentRuntimeClient } from '@aws-sdk/client-bedrock-agent-runtime';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KnowledgeController } from './knowledge.controller.js';
import { KnowledgeService } from './knowledge.service.js';
import { BEDROCK_AGENT } from './knowledge.tokens.js';

@Module({
  controllers: [KnowledgeController],
  providers: [
    {
      // Knowledge Bases живуть в окремому клієнті: bedrock-agent-runtime
      provide: BEDROCK_AGENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new BedrockAgentRuntimeClient({
          region: config.getOrThrow('AWS_REGION'),
          maxAttempts: 3,
          requestHandler: { requestTimeout: 30_000 },
        }),
    },
    KnowledgeService,
  ],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
