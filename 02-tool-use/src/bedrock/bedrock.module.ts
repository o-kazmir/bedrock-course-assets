import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BedrockService } from './bedrock.service.js';
import { BEDROCK } from './bedrock.tokens.js';

@Global()
@Module({
  providers: [
    {
      provide: BEDROCK,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new BedrockRuntimeClient({
          region: config.getOrThrow('AWS_REGION'),
          // Повторює throttling і 5xx з експоненційною паузою
          maxAttempts: 3,
          // Без таймауту запит може висіти дуже довго
          requestHandler: { requestTimeout: 30_000 },
        }),
    },
    BedrockService,
  ],
  exports: [BedrockService],
})
export class BedrockModule {}
