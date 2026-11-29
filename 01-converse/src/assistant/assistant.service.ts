import { Injectable } from '@nestjs/common';
import { BedrockService, textOf } from '../bedrock/bedrock.service.js';
import { ASSISTANT_PROMPT } from './assistant.prompt.js';

@Injectable()
export class AssistantService {
  constructor(private readonly bedrock: BedrockService) {}

  async ask(question: string) {
    const response = await this.bedrock.converse(ASSISTANT_PROMPT, [
      { role: 'user', content: [{ text: question }] },
    ]);
    return {
      answer: textOf(response.output?.message),
      stopReason: response.stopReason,
      usage: response.usage,
    };
  }

  stream(question: string, signal: AbortSignal) {
    return this.bedrock.converseStream(
      ASSISTANT_PROMPT,
      [{ role: 'user', content: [{ text: question }] }],
      signal,
    );
  }
}
