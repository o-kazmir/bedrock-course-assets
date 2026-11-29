import {
  Body,
  Controller,
  type MessageEvent,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { AssistantService } from './assistant.service.js';
import { QuestionDto } from './question.dto.js';
import { TriageDto } from './triage.dto.js';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('ask')
  ask(@Body() { question }: QuestionDto) {
    return this.assistant.ask(question);
  }

  @Post('triage')
  triage(@Body() { message }: TriageDto) {
    return this.assistant.triage(message);
  }

  // Server-Sent Events: кожен шматок тексту - окрема подія
  @Sse('stream')
  stream(@Query() { question }: QuestionDto) {
    return toEvents((signal) => this.assistant.stream(question, signal));
  }
}

/**
 * Перетворює потік тексту на Observable, який Nest віддає як SSE.
 * Коли клієнт закриває зʼєднання, Nest відписується - і ми скасовуємо запит до Bedrock.
 */
function toEvents(
  createStream: (signal: AbortSignal) => AsyncIterable<string>,
): Observable<MessageEvent> {
  return new Observable((subscriber) => {
    const abort = new AbortController();

    (async () => {
      for await (const text of createStream(abort.signal)) {
        subscriber.next({ data: { text } });
      }
      subscriber.complete();
    })().catch((error) => subscriber.error(error));

    return () => abort.abort();
  });
}
