import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssistantModule } from './assistant/assistant.module.js';
import { BedrockModule } from './bedrock/bedrock.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BedrockModule,
    AssistantModule,
  ],
})
export class AppModule {}
