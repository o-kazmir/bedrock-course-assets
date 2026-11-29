// Надсилає кілька запитань у запущений застосунок і показує, які інструменти викликала модель.
const BASE = `http://localhost:${process.env.PORT ?? 3000}/assistant`;

const QUESTIONS = [
  'Де моє замовлення 10234?',
  'Що із замовленнями 10235 і 10236?',
  'Хочу дізнатися статус замовлення 99999',
  'Де моє замовлення?',
];

for (const question of QUESTIONS) {
  const result = await post(`${BASE}/ask`, { question });
  console.log(`\n> ${question}`);
  for (const call of result.toolCalls ?? []) console.log(`  інструмент: ${call}`);
  console.log(`  ${result.answer ?? result.message}`);
}

const message = 'Миска із замовлення 10235 приїхала розбитою, що робити?';
console.log(`\n> triage: ${message}`);
console.log(' ', await post(`${BASE}/triage`, { message }));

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
