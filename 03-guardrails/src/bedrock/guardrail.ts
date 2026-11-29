import type { GuardrailAssessment } from '@aws-sdk/client-bedrock-runtime';

/** Які саме правила guardrail спрацювали: назви топіків, типи фільтрів і PII. */
export function firedPolicies(assessment: GuardrailAssessment): string[] {
  const topics = assessment.topicPolicy?.topics ?? [];
  const filters = assessment.contentPolicy?.filters ?? [];
  const pii = assessment.sensitiveInformationPolicy?.piiEntities ?? [];

  return [
    ...topics.filter((t) => t.action !== 'NONE').map((t) => `topic:${t.name}`),
    ...filters
      .filter((f) => f.action !== 'NONE')
      .map((f) => `filter:${f.type}`),
    ...pii.filter((p) => p.action !== 'NONE').map((p) => `pii:${p.type}`),
  ];
}
