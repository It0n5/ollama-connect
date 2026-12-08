# ollama-connect

**OllamaConnect** adds a working [Ollama](https://ollama.com) connection to any web page with one script tag: a settings panel for the user, and a small client for your code. One file, no dependencies, no build step.

![An example page using the panel to chat with a model](docs/screenshot.png)

*The screenshots show the panel connected to the mock server in `test/`, not to a real Ollama.*

The panel gives people the controls they expect (server address, model picker, model download, sampling settings) and a **Diagnostics** tab that works out why a connection fails and says what to change. Your code gets `generate`, `chat`, `embed` and a few helpers for retrieval.

If you only want a client and no interface, see the smaller sibling project, `ollama-bridge`.

## Quick start

```html
<script src="ollama-connect.js"></script>
<script>
  const ollama = new OllamaConnect();   // draws the panel, connects to http://localhost:11434

  async function ask(question) {
    const stream = await ollama.chat([{ role: 'user', content: question }]);
    for await (const piece of stream) document.body.append(piece);
  }
</script>
```

`examples/index.html` is a complete page: a prompt box, a streamed reply and a Stop button.

As an ES module in the browser, import the wrapper: `import OllamaConnect from './ollama-connect.mjs'`. In Node 18 or later, `require('./ollama-connect.js')` works too; with no page, no panel is drawn and the API is the same.

### If it does not connect

Ollama only answers pages it has been told to trust. Pages served from `localhost` or `127.0.0.1` are trusted by default; anything else has to be added with the `OLLAMA_ORIGINS` environment variable before starting Ollama. The Diagnostics tab prints the exact line to use for the page it is running on.

![The Diagnostics tab after a run](docs/diagnostics.png)

## Using the client

```js
// One answer, all at once
const text = await ollama.generate('Why is the sky blue?', { stream: false });

// Streamed, with a way to stop
const controller = new AbortController();
const stream = await ollama.chat(messages, { signal: controller.signal });
for await (const piece of stream) render(piece);
// controller.abort() cancels it. Leaving the loop early (break, return) does too.

// Embeddings: one request for the whole batch
const vectors = await ollama.embed(['first text', 'second text']);

// Models
await ollama.listModels();
ollama.setSelectedModel('llama3.2');
for await (const step of ollama.pullModel('nomic-embed-text')) console.log(step.status, step.completed, step.total);
```

Streaming is on by default: `generate` and `chat` then resolve to an async iterator of text pieces. With `stream: false` they resolve to the whole string.

Errors are `OllamaConnect.OllamaConnectError`, with `code` (the HTTP status, or one of the codes below) and `endpoint`.

| Code | Meaning |
|---|---|
| HTTP status | The server refused the request; the message carries the server's reason |
| `0` | Network failure, or the server reported a failure part-way through a stream |
| `408` | Timed out (`timeout` in the configuration, or per call) |
| `499` | Cancelled through an `AbortSignal` |
| `1001` | No model selected |
| `1002` | Retrieval used without a vector store |

### Methods

| Method | Returns |
|---|---|
| `healthCheck()` | `{ ok, version, latencyMs }` or `{ ok: false, error, code }` |
| `listModels()` | Installed models, filtered by `modelFilter` |
| `showModel(name)`, `listRunning()` | Details of one model; models currently loaded |
| `getSelectedModel()`, `setSelectedModel(name)` | The model used when a call does not name one |
| `pullModel(name, { signal })` | Async iterator of download progress |
| `deleteModel(name)` | Removes a model from the server |
| `generate(prompt, opts)`, `chat(messages, opts)` | Text, or an async iterator of text |
| `embed(textOrArray, model?)` | An array of vectors |
| `ragIndex(docs, metadata?)`, `ragQuery(query, topK?)`, `ragGenerate(query, opts?)` | See "Retrieval" |
| `runDiagnostics()` | The same results the Diagnostics tab shows |
| `updateConfig(partial)`, `getConfig()` | Change or read settings at run time |
| `on(event, fn)`, `off(event, fn)` | Events, listed below |
| `destroy()` | Removes the panel and stops timers |

Per-call options for `generate` and `chat`: `model`, `system`, `stream`, `format`, `temperature`, `topP`, `topK`, `repeatPenalty`, `maxTokens`, `contextWindow`, `signal`, `timeout`.

### Events

`ready`, `health-change`, `models-loaded`, `model-changed`, `config-changed`, `stream-chunk`, `pull-progress`, `rag-result`, `error`.

## Configuration

Pass any of these to `new OllamaConnect({...})`.

| Option | Default | What it does |
|---|---|---|
| `host`, `port`, `basePath` | `http://localhost`, `11434`, `/api` | Where Ollama is |
| `timeout` | `30000` | Milliseconds to wait for a reply to start |
| `headers` | `{}` | Extra request headers. Never saved in the browser |
| `defaultModel` | `''` | Model to select; otherwise the first one found |
| `embeddingModel` | `''` | Model for `embed` and retrieval; falls back to the selected model |
| `modelFilter` | `[]` | Show only these models; `*` is a wildcard |
| `autoLoadModels` | `true` | List models on start |
| `systemPrompt` | `''` | Added to every request that has none |
| `temperature`, `topP`, `topK`, `repeatPenalty` | `0.7`, `0.9`, `40`, `1.1` | Sampling |
| `contextWindow`, `maxTokens` | `4096`, `-1` | Context size; reply limit (`-1` for none) |
| `stream`, `format` | `true`, `''` | Streaming on or off; `'json'` asks for JSON output |
| `enableVectorDB`, `vectorDB`, `ragTopK`, `ragPromptTemplate` | `false`, `null`, `5`, a short template | Retrieval; see below |
| `theme` | `'auto'` | `'light'`, `'dark'`, or follow the system |
| `position` | `'top-right'` | A corner (`top-left`, `bottom-right`, ...), or `'none'` for no panel |
| `containerId` | `''` | Draw the panel inside this element instead of floating |
| `minimized`, `showDiagnostics` | `false`, `true` | Start as a small icon; include the Diagnostics tab |
| `webFonts` | `true` | Load IBM Plex from Google Fonts for the panel. `false` uses the system font and makes no outside request |
| `healthInterval`, `autoReconnect`, `maxRetries`, `retryDelay` | `15000`, `true`, `5`, `3000` | Background connection checks |
| `debug` | `false` | Log requests to the console |
| `onReady`, `onError`, `onModelChange`, `onHealthChange`, `onStreamChunk` | `null` | Shortcuts for the matching events |

Settings changed in the panel are remembered in the browser (`localStorage`), except `headers`.

## Retrieval

A small retrieval helper is built in: it splits text into chunks, embeds them, stores the vectors, and puts the best matches into the prompt.

```js
const ollama = new OllamaConnect({ enableVectorDB: true, embeddingModel: 'nomic-embed-text' });

await ollama.ragIndex([manualText, faqText], { source: 'docs' });
const { chunks, augmentedPrompt } = await ollama.ragQuery('How do I reset the device?');
const answer = await ollama.ragGenerate('How do I reset the device?', { stream: false });
```

With `enableVectorDB` on and no `vectorDB` given, vectors are kept in memory. For storage that survives a reload, pass `vectorDB: new OllamaConnect.IndexedDBVectorDB()`. Any object with `init`, `add`, `query`, `count` and `clear` can be used instead.

Search is exact cosine similarity over every stored vector, which suits a few thousand chunks. For more, use a real vector database behind your own server.

## Tests

```
npm test
```

Seventeen tests run the client against a mock Ollama server in `test/mock-ollama.js`, without a browser. They need Node 18 or later and no packages. `npm run mock` starts the mock on port 11434, which is also a way to try the panel without installing Ollama.

## Security notes

- The page talks to whatever server address is configured. Text that comes back from the server (model names, version, errors) is shown as text, never as HTML.
- `deleteModel` and `pullModel` change what is installed on the Ollama server. Only expose them to people who should be able to do that.
- Do not put secrets in `headers` on a public page; anything in page source can be read.

## License

[MIT](LICENSE)
