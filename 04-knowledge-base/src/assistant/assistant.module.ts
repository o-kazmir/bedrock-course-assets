import { Module } from '@nestjs/common';
import { KnowledgeModule } from '../knowledge/knowledge.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';

@Module({
  imports: [OrdersModule, KnowledgeModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
