import {
  BedrockAgentRuntimeClient,
  type Citation,
  RetrieveAndGenerateCommand,
  RetrieveCommand,
} from '@aws-sdk/client-bedrock-agent-runtime';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BEDROCK_AGENT } from './knowledge.tokens.js';

export interface Passage {
  text: string;
  source: string;
  score: number;
}

@Injectable()
export class KnowledgeService {
  private readonly knowledgeBaseId: string;
  private readonly modelId: string;

  constructor(
    @Inject(BEDROCK_AGENT) private readonly client: BedrockAgentRuntimeClient,
    config: ConfigService,
  ) {
    this.knowledgeBaseId = config.getOrThrow('KNOWLEDGE_BASE_ID');
    this.modelId = config.getOrThrow('BEDROCK_MODEL_ID');
  }

  /** Retrieve: лише пошук. Знайдені шматки документів ми передаємо моделі самі. */
  async search(query: string): Promise<Passage[]> {
    const response = await this.client.send(
      new RetrieveCommand({
        knowledgeBaseId: this.knowledgeBaseId,
        retrievalQuery: { text: query },
        retrievalConfiguration: {
          vectorSearchConfiguration: { numberOfResults: 3 },
        },
      }),
    );
    return (response.retrievalResults ?? []).map((result) => ({
      text: result.content?.text ?? '',
      source: fileName(result.location?.s3Location?.uri),
      score: result.score ?? 0,
    }));
  }

  /** RetrieveAndGenerate: пошук і відповідь з цитатами одним викликом. */
  async answer(question: string) {
    const response = await this.client.send(
      new RetrieveAndGenerateCommand({
        input: { text: question },
        retrieveAndGenerateConfiguration: {
          type: 'KNOWLEDGE_BASE',
          knowledgeBaseConfiguration: {
            knowledgeBaseId: this.knowledgeBaseId,
            modelArn: this.modelId,
          },
        },
      }),
    );
    return {
      answer: response.output?.text ?? '',
      sources: citedFiles(response.citations ?? []),
    };
  }
}

/** Унікальні назви файлів, на які посилається відповідь. */
function citedFiles(citations: Citation[]): string[] {
  const uris = citations.flatMap((citation) =>
    (citation.retrievedReferences ?? []).map((ref) =>
      fileName(ref.location?.s3Location?.uri),
    ),
  );
  return [...new Set(uris)];
}

/** s3://bucket/povernennya.md -> povernennya.md */
function fileName(uri: string | undefined): string {
  return uri?.split('/').pop() ?? 'невідомо';
}
