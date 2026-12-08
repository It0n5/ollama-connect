// Run with: npm test   (Node 18 or later, no packages needed)
// The library is used without a page here, so no panel is drawn.
const test = require('node:test');
const assert = require('node:assert');
const OllamaConnect = require('../ollama-connect.js');
const { createMockOllama } = require('./mock-ollama.js');

async function setup(serverOptions = {}, config = {}) {
  const mock = createMockOllama(serverOptions);
  await new Promise(resolve => mock.server.listen(0, '127.0.0.1', resolve));
  const port = mock.server.address().port;
  const oc = new OllamaConnect({ host: 'http://127.0.0.1', port, healthInterval: 0, ...config });
  await new Promise(resolve => oc.on('ready', resolve));
  const close = () => { oc.destroy(); mock.server.closeAllConnections?.(); return new Promise(resolve => mock.server.close(resolve)); };
  return { oc, mock, close, port };
}
const collect = async (iterable) => { let out = ''; for await (const piece of iterable) out += piece; return out; };

test('starts without a page, reports the server version and lists models', async () => {
  const { oc, close } = await setup();
  const health = await oc.healthCheck();
  assert.strictEqual(health.ok, true);
  assert.strictEqual(health.version, '0.99.0-mock');
  const models = await oc.listModels();
  assert.deepStrictEqual(models.map(m => m.name), ['broken:latest', 'llama3.2:latest', 'nomic-embed-text:latest', 'slow:latest']);
  assert.strictEqual(oc.getSelectedModel(), 'broken:latest', 'the first model is selected when none was configured');
  await close();
});

test('an unreachable server gives ok: false and an error event, not an exception', async () => {
  const oc = new OllamaConnect({ host: 'http://127.0.0.1', port: 9, healthInterval: 0 });
  const errors = []; oc.on('error', e => errors.push(e));
  await new Promise(resolve => oc.on('ready', resolve));
  assert.strictEqual((await oc.healthCheck()).ok, false);
  assert.ok(errors.length > 0);
  oc.destroy();
});

test('model filter: "*" is a wildcard and other characters are literal', async () => {
  const { oc, close } = await setup({}, { modelFilter: ['llama3.2*'] });
  assert.deepStrictEqual((await oc.listModels()).map(m => m.name), ['llama3.2:latest']);
  oc.config.modelFilter = ['llama3x2*']; // "." must not act as "any character"
  assert.deepStrictEqual(await oc.listModels(), []);
  await close();
});

test('generate and chat, streamed and not', async () => {
  const { oc, close, mock } = await setup({}, { defaultModel: 'llama3.2', systemPrompt: 'Be brief.' });
  const whole = await oc.generate('hello there', { stream: false });
  assert.match(whole, /You said: hello there/);
  assert.match(await collect(await oc.generate('hello again')), /You said: hello again .*mock server/);
  assert.match(await collect(await oc.chat([{ role: 'user', content: 'hi' }])), /canned reply/);
  assert.match(await oc.chat([{ role: 'user', content: 'hi' }], { stream: false }), /canned reply/);
  const chat = mock.state.requests.filter(r => r.path === '/api/chat').pop();
  assert.deepStrictEqual(chat.body.messages[0], { role: 'system', content: 'Be brief.' }, 'the system prompt is added once');
  const gen = mock.state.requests.find(r => r.path === '/api/generate');
  assert.strictEqual(gen.body.system, 'Be brief.');
  assert.strictEqual(gen.body.options.temperature, 0.7);
  await close();
});

test('no model selected is a clear error', async () => {
  const mock = createMockOllama(); mock.state.models = [];
  await new Promise(resolve => mock.server.listen(0, '127.0.0.1', resolve));
  const oc = new OllamaConnect({ host: 'http://127.0.0.1', port: mock.server.address().port, healthInterval: 0 });
  await new Promise(resolve => oc.on('ready', resolve));
  await assert.rejects(() => oc.generate('x'), err => err instanceof OllamaConnect.OllamaConnectError && err.code === 1001);
  oc.destroy(); mock.server.closeAllConnections?.(); await new Promise(resolve => mock.server.close(resolve));
});

test('a server error carries its status and message', async () => {
  const { oc, close } = await setup();
  await assert.rejects(() => oc.generate('x', { model: 'missing', stream: false }), err => err.code === 404 && /model 'missing' not found/.test(err.message));
  await close();
});

test('a failure part-way through a stream is thrown, not swallowed', async () => {
  const { oc, close } = await setup();
  let seen = '';
  await assert.rejects(async () => { for await (const piece of await oc.generate('x', { model: 'broken' })) seen += piece; }, /unexpectedly stopped/);
  assert.strictEqual(seen, 'Starting to ');
  await close();
});

test('leaving a stream early closes the connection, so the server can stop', async () => {
  const { oc, close, mock } = await setup();
  let pieces = 0;
  for await (const piece of await oc.generate('x', { model: 'slow' })) { if (++pieces === 2) break; }
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.strictEqual(mock.state.closedEarly, 1);
  await close();
});

test('an AbortSignal cancels a stream and a waiting request', async () => {
  const { oc, close, mock } = await setup();
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 250);
  await assert.rejects(async () => { for await (const piece of await oc.chat([{ role: 'user', content: 'x' }], { model: 'slow', signal: controller.signal })) void piece; },
    err => err instanceof OllamaConnect.OllamaConnectError && err.code === 499);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.strictEqual(mock.state.closedEarly, 1);
  const already = new AbortController(); already.abort();
  await assert.rejects(() => oc.generate('x', { model: 'llama3.2', stream: false, signal: already.signal }), err => err.code === 499);
  await close();
});

test('a request that takes too long times out with code 408', async () => {
  const { oc, close } = await setup();
  await assert.rejects(() => oc.generate('x', { model: 'slow', stream: false, timeout: 60 }), err => err instanceof OllamaConnect.OllamaConnectError && err.code === 408);
  assert.match(await oc.generate('x', { model: 'slow', stream: false, timeout: 3000 }), /You said/);
  await close();
});

test('embed sends one batch to /api/embed and uses the embedding model', async () => {
  const { oc, close, mock } = await setup({}, { defaultModel: 'llama3.2', embeddingModel: 'nomic-embed-text' });
  const vectors = await oc.embed(['alpha', 'beta', 'gamma']);
  assert.strictEqual(vectors.length, 3); assert.strictEqual(vectors[0].length, 10);
  const calls = mock.state.requests.filter(r => r.path === '/api/embed');
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(calls[0].body, { model: 'nomic-embed-text', input: ['alpha', 'beta', 'gamma'] });
  assert.deepStrictEqual(await oc.embed([]), []);
  await assert.rejects(() => oc.embed('x', 'missing'), err => err.code === 404);
  await close();
});

test('embed falls back to the older endpoint on servers without /api/embed', async () => {
  const { oc, close, mock } = await setup({ legacy: true }, { defaultModel: 'llama3.2' });
  assert.strictEqual((await oc.healthCheck()).version, '', 'an old server without a version endpoint still connects');
  const vectors = await oc.embed(['alpha', 'beta']);
  assert.strictEqual(vectors.length, 2);
  assert.strictEqual(mock.state.requests.filter(r => r.path === '/api/embeddings').length, 2);
  await close();
});

test('pull reports progress, adds the model, and surfaces a failed pull', async () => {
  const { oc, close } = await setup();
  const seen = []; oc.on('pull-progress', c => seen.push(c.status));
  let last; for await (const chunk of oc.pullModel('phi3')) last = chunk;
  assert.strictEqual(last.status, 'success'); assert.ok(seen.includes('pulling manifest'));
  assert.ok((await oc.listModels()).some(m => m.name === 'phi3:latest'));
  await assert.rejects(async () => { for await (const c of oc.pullModel('nope')) void c; }, /file does not exist/);
  await close();
});

test('show and delete send the model under both field names', async () => {
  const { oc, close, mock } = await setup();
  await oc.showModel('llama3.2');
  await oc.deleteModel('slow:latest');
  const show = mock.state.requests.find(r => r.path === '/api/show'), del = mock.state.requests.find(r => r.path === '/api/delete');
  assert.deepStrictEqual(show.body, { model: 'llama3.2', name: 'llama3.2' });
  assert.deepStrictEqual(del.body, { model: 'slow:latest', name: 'slow:latest' });
  assert.ok(!(await oc.listModels()).some(m => m.name === 'slow:latest'));
  await close();
});

test('RAG: index, query, and a prompt that keeps "$" sequences intact', async () => {
  const { oc, close } = await setup({}, { defaultModel: 'llama3.2', enableVectorDB: true, ragTopK: 2 });
  assert.ok(oc.config.vectorDB instanceof OllamaConnect.MemoryVectorDB, 'a memory store is created when none was given');
  const added = await oc.ragIndex(['Bananas are yellow and sweet.\n\nPrices: $& and $1 are literal text here.', 'Granite is a hard, grey rock.']);
  assert.strictEqual(added.chunksAdded, 3);
  assert.deepStrictEqual(await oc.ragIndex([' ', '']), { chunksAdded: 0 });
  const { chunks, augmentedPrompt } = await oc.ragQuery('Prices: $& and $1 are literal text here.');
  assert.strictEqual(chunks.length, 2);
  assert.match(chunks[0].text, /^Prices/);
  assert.ok(augmentedPrompt.includes('$& and $1 are literal text here. (score: 1.00)'));
  assert.ok(augmentedPrompt.endsWith('Question: Prices: $& and $1 are literal text here.'));
  assert.match(await oc.ragGenerate('What colour are bananas?', { stream: false }), /You said/);
  await close();
});

test('chunkText keeps every sentence and splits oversized ones', () => {
  const { chunkText } = OllamaConnect;
  assert.deepStrictEqual(chunkText('Short one.\n\nShort two'), ['Short one.', 'Short two']);
  const long = 'First sentence here. '.repeat(30) + 'and a tail with no full stop';
  const chunks = chunkText(long, { maxChunkSize: 200, overlap: 20 });
  assert.ok(chunks.every(c => c.length <= 240), 'chunks stay near the limit');
  assert.ok(chunks[chunks.length - 1].endsWith('and a tail with no full stop'), 'the unpunctuated tail is kept');
  const blob = 'x'.repeat(1300);
  assert.ok(chunkText(blob, { maxChunkSize: 500, overlap: 0 }).every(c => c.length <= 500), 'one very long "sentence" is cut by length');
});

test('events can be unsubscribed and destroy stops everything', async () => {
  const { oc, close } = await setup();
  let count = 0; const fn = () => count++;
  oc.on('models-loaded', fn); await oc.listModels(); oc.off('models-loaded', fn); await oc.listModels();
  assert.strictEqual(count, 1);
  await close();
});
