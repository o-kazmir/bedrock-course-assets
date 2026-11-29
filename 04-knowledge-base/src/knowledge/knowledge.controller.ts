import { Body, Controller, Post } from '@nestjs/common';
import { QuestionDto } from '../assistant/question.dto.js';
import { KnowledgeService } from './knowledge.service.js';

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Post('ask')
  ask(@Body() { question }: QuestionDto) {
    return this.knowledge.answer(question);
  }
}
