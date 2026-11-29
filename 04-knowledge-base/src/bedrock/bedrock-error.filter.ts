import { BedrockAgentRuntimeServiceException } from '@aws-sdk/client-bedrock-agent-runtime';
import { BedrockRuntimeServiceException } from '@aws-sdk/client-bedrock-runtime';
import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Response } from 'express';

/**
 * Помилки Bedrock (AccessDeniedException, ThrottlingException, ValidationException...)
 * віддаємо з їхньою назвою і статусом, а не як безлику 500.
 */
// Knowledge Bases (bedrock-agent-runtime) мають власний базовий клас помилок
@Catch(BedrockRuntimeServiceException, BedrockAgentRuntimeServiceException)
export class BedrockErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(BedrockErrorFilter.name);

  catch(
    error: BedrockRuntimeServiceException | BedrockAgentRuntimeServiceException,
    host: ArgumentsHost,
  ) {
    const status = error.$metadata.httpStatusCode ?? 500;
    this.logger.error(`${error.name} (${status}): ${error.message}`);

    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ error: error.name, message: error.message });
  }
}
