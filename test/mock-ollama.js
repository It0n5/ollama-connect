// A small stand-in for an Ollama server, for tests and for trying the panel without Ollama.
//   node test/mock-ollama.js [port]        (default 11434)
// Model names with special behaviour:
//   "slow:latest"   streams one word every 150 ms, so cancelling can be observed
//   "broken:latest" fails part-way through a streamed reply
const http = require('http');

function createMockOllama({ legacy = false } = {}) {
  const state = { requests: [], closedEarly: 0, models: ['llama3.2:latest', 'nomic-embed-text:latest', 'slow:latest', 'broken:latest'] };
  const server = http.createServer((req, res) => {
    const origin = req.headers.origin;
    if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS'); }
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { /* leave empty */ }
      const path = req.url.split('?')[0];
      state.requests.push({ method: req.method, path, body, headers: req.headers });
      const json = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      const model = body.model || body.name;
      const known = m => state.models.includes(m) || state.models.includes(m + ':latest');
      const lines = async (items, delay) => {
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
        let finished = false; res.on('close', () => { if (!finished) state.closedEarly++; });
        for (const item of items) { if (res.destroyed) return; res.write(JSON.stringify(item) + '\n'); await new Promise(r => setTimeout(r, delay)); }
        finished = true; res.end();
      };

      if (path === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('Ollama is running'); }
      if (path === '/api/version') return legacy ? json(404, { error: 'not found' }) : json(200, { version: '0.99.0-mock' });
      if (path === '/api/tags') return json(200, { models: state.models.map((name, i) => ({ name, model: name, size: (i + 1) * 1.1e9, details: { family: 'mock', parameter_size: '3.2B', quantization_level: 'Q4_K_M' } })) });
      if (path === '/api/ps') return json(200, { models: [{ name: state.models[0] }] });
      if (path === '/api/show') return known(model) ? json(200, { details: { family: 'mock', parameter_size: '3.2B', quantization_level: 'Q4_K_M' }, model_info: {} }) : json(404, { error: `model '${model}' not found` });
      if (path === '/api/delete' && req.method === 'DELETE') { if (!known(model)) return json(404, { error: `model '${model}' not found` }); state.models = state.models.filter(m => m !== model && m !== model + ':latest'); return json(200, {}); }
      if (path === '/api/pull') {
        if (/nope/.test(model)) return lines([{ status: 'pulling manifest' }, { error: 'pull model manifest: file does not exist' }], 5);
        const total = 1000;
        return lines([{ status: 'pulling manifest' }, ...[250, 500, 750, 1000].map(completed => ({ status: 'pulling abc123', digest: 'sha256:abc123', total, completed })), { status: 'success' }], /slow/.test(model) ? 150 : 5)
          .then(() => { if (!res.destroyed && !state.models.includes(model)) state.models.push(model.includes(':') ? model : model + ':latest'); });
      }
      if (path === '/api/embed') {
        if (legacy) return json(404, { error: 'not found' });
        if (!known(model)) return json(404, { error: `model '${model}' not found` });
        const input = Array.isArray(body.input) ? body.input : [body.input];
        return json(200, { model, embeddings: input.map(embedText) });
      }
      if (path === '/api/embeddings') return known(model) ? json(200, { embedding: embedText(body.prompt) }) : json(404, { error: `model '${model}' not found` });
      if (path === '/api/generate' || path === '/api/chat') {
        if (!known(model)) return json(404, { error: `model '${model}' not found` });
        const chat = path === '/api/chat';
        const prompt = chat ? (body.messages || []).map(m => m.content).join(' ') : body.prompt;
        const words = `You said: ${String(prompt).slice(0, 60)} . This is a canned reply from the mock server .`.split(' ');
        const piece = w => chat ? { model, message: { role: 'assistant', content: w + ' ' }, done: false } : { model, response: w + ' ', done: false };
        if (body.stream === false && /slow/.test(model)) return setTimeout(() => json(200, chat ? { model, message: { role: 'assistant', content: words.join(' ') }, done: true } : { model, response: words.join(' '), done: true }), 400);
        if (body.stream === false) return json(200, chat ? { model, message: { role: 'assistant', content: words.join(' ') }, done: true } : { model, response: words.join(' '), done: true });
        if (/broken/.test(model)) return lines([piece('Starting'), piece('to'), { error: 'model runner has unexpectedly stopped' }], 5);
        return lines([...words.map(piece), { model, done: true, ...(chat ? { message: { role: 'assistant', content: '' } } : { response: '' }) }], /slow/.test(model) ? 150 : 2);
      }
      json(404, { error: 'not found' });
    });
  });
  return { server, state };
}

// A tiny deterministic "embedding": counts of a few letters, so similar texts score as similar.
function embedText(text) {
  const t = String(text || '').toLowerCase();
  return 'aeioustnrl'.split('').map(ch => (t.split(ch).length - 1) / Math.max(1, t.length));
}

module.exports = { createMockOllama, embedText };

if (require.main === module) {
  const port = Number(process.argv[2]) || 11434;
  createMockOllama().server.listen(port, '127.0.0.1', () => console.log(`Mock Ollama listening on http://127.0.0.1:${port}`));
}
