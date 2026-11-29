import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';

@Module({
  imports: [OrdersModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
