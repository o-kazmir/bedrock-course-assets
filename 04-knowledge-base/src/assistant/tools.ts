import type { ToolConfiguration } from '@aws-sdk/client-bedrock-runtime';

// Інструменти асистента. Модель бачить лише назву, опис і JSON Schema входу,
// а виконує інструмент наш код.
export const ASSISTANT_TOOLS: ToolConfiguration = {
  tools: [
    {
      toolSpec: {
        name: 'getOrderStatus',
        description:
          'Повертає статус, склад і суму замовлення за його номером. ' +
          'Викликай, коли клієнт питає про своє замовлення.',
        inputSchema: {
          json: {
            type: 'object',
            properties: {
              orderId: {
                type: 'string',
                description: 'Номер замовлення, наприклад 10234',
              },
            },
            required: ['orderId'],
          },
        },
      },
    },
    {
      toolSpec: {
        name: 'searchPolicies',
        description:
          'Шукає в правилах магазину: доставка, оплата, повернення, контакти, вибір корму. ' +
          'Викликай перед відповіддю на будь-яке питання про правила чи умови магазину.',
        inputSchema: {
          json: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description:
                  'Пошуковий запит, наприклад «вартість курʼєрської доставки»',
              },
            },
            required: ['query'],
          },
        },
      },
    },
  ],
};

// Інструмент, який ніхто не виконує: ми лише забираємо його вхід як JSON.
// toolChoice змушує модель викликати саме його.
export const TRIAGE_TOOLS: ToolConfiguration = {
  tools: [
    {
      toolSpec: {
        name: 'saveRequest',
        description: 'Зберігає розібране звернення клієнта.',
        inputSchema: {
          json: {
            type: 'object',
            properties: {
              intent: {
                type: 'string',
                enum: [
                  'order_status',
                  'product_question',
                  'complaint',
                  'other',
                ],
              },
              orderId: {
                type: ['string', 'null'],
                description: 'Номер замовлення, якщо клієнт його назвав',
              },
              summary: {
                type: 'string',
                description: 'Суть звернення одним реченням',
              },
            },
            required: ['intent', 'orderId', 'summary'],
          },
        },
      },
    },
  ],
  toolChoice: { tool: { name: 'saveRequest' } },
};
