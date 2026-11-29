// Питання про правила магазину: асистент шукає відповідь у Knowledge Base.
const BASE = `http://localhost:${process.env.PORT ?? 3000}`;

const QUESTIONS = [
  'Скільки коштує курʼєрська доставка?',
  'Чи можна повернути відкритий корм?',
  'Миска із замовлення 10235 приїхала розбитою, що робити?',
  'У вас є гаряча лінія? Хочу подзвонити.',
];

console.log('== Асистент: Retrieve як інструмент searchPolicies');
for (const question of QUESTIONS) {
  const result = await post(`${BASE}/assistant/ask`, { question });
  console.log(`\n> ${question}`);
  for (const call of result.toolCalls ?? []) console.log(`  інструмент: ${call}`);
  console.log(`  ${result.answer ?? result.message}`);
}

console.log('\n== RetrieveAndGenerate: пошук і відповідь з цитатами одним викликом');
const question = 'За скільки днів повертаєте гроші?';
const result = await post(`${BASE}/knowledge/ask`, { question });
console.log(`\n> ${question}\n  ${result.answer ?? result.message}`);
console.log(`  джерела: ${result.sources?.join(', ')}`);

async function post(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(notRunning);
  if (!response.headers.get('content-type')?.includes('json')) notRunning();
  return response.json();
}

function notRunning() {
  console.error(`Застосунок не відповідає на ${BASE}. Запустіть його: make start`);
  process.exit(1);
}
