// Надсилає кілька запитань у запущений застосунок: звичайна відповідь, потім стрімінг.
const BASE = `http://localhost:${process.env.PORT ?? 3000}/assistant`;

const answer = await post(`${BASE}/ask`, {
  question: 'Чим годувати кошеня у 3 місяці?',
});
console.log(`> Чим годувати кошеня у 3 місяці?\n${answer.answer}`);
console.log(`  stopReason=${answer.stopReason} tokens=${answer.usage?.totalTokens}\n`);

const question = 'Як привчити кота до когтеточки?';
console.log(`> ${question} (стрімінг)`);
await stream(`${BASE}/stream?question=${encodeURIComponent(question)}`);

async function post(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(notRunning);
  if (!response.headers.get('content-type')?.includes('json')) notRunning();
  return response.json();
}

// Читаємо SSE вручну: рядки "data: {...}" розділені порожнім рядком
async function stream(url) {
  const response = await fetch(url).catch(notRunning);
  if (!response.headers.get('content-type')?.includes('event-stream')) notRunning();
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const event of events) {
      const data = event.split('\n').find((line) => line.startsWith('data: '));
      if (data) process.stdout.write(JSON.parse(data.slice(6)).text ?? '');
    }
  }
  console.log();
}

function notRunning() {
  console.error(`Застосунок не відповідає на ${BASE}. Запустіть його: make start`);
  process.exit(1);
}
