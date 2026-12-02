/**
 * Backend smoke test with a mock Spindle worker API.
 * Run: node test/run-backend.mjs
 */
import { readFileSync } from 'node:fs';

const results = [];
const check = (name, ok, extra) => results.push({ name, ok: Boolean(ok), extra });

const files = new Map();
const sent = [];
let interceptor = null;
let frontendHandler = null;
const chatMessages = [
  { role: 'assistant', name: 'Sora', content: 'She pulls the oversized tee up to her collarbones.' },
  { role: 'user', name: 'You', content: 'The room is warm.' },
];

const spindle = {
  host: { capabilities: { 'frontend-session-routing-v1': 1 } },
  log: { info() {}, warn() {}, error() {} },
  permissions: { has: () => true, onDenied() {} },
  userStorage: {
    async getJson(path, { fallback } = {}) { return files.has(path) ? JSON.parse(files.get(path)) : fallback; },
    async setJson(path, value) { files.set(path, JSON.stringify(value)); },
  },
  sendToFrontend(payload) { sent.push(payload); },
  onFrontendMessage(handler) { frontendHandler = handler; },
  registerInterceptor(handler) { interceptor = handler; },
  chats: {
    async getActive() { return { id: 'chat_1', character_id: 'char_1' }; },
  },
  chat: {
    async getMessages() { return chatMessages; },
  },
  generate: {
    async quiet() { return { content: 'A generated prompt line.' }; },
  },
  imageGen: {
    async listConnections() { return [{ id: 'conn_1', name: 'Local SD' }]; },
    async generate() { return { imageDataUrl: 'data:image/png;base64,AAA', imageId: 'img_1' }; },
  },
};

const source = readFileSync(new URL('../src/backend.js', import.meta.url), 'utf8');
// The worker script registers itself against a global `spindle`.
new Function('spindle', source)(spindle);

async function rpc(type, extra) {
  const requestId = `r_${Math.random().toString(36).slice(2)}`;
  await frontendHandler(Object.assign({ type, requestId }, extra || {}), 'user_1', undefined);
  const answer = sent.filter((p) => p.requestId === requestId).pop();
  return answer;
}

const init = await rpc('ips_init');
check('init returns state object', init && init.type === 'ips_init_result' && typeof init.state === 'object');

const savedState = {
  v: 1,
  settings: { injection: true, depth: 2 },
  wardrobe: { top: 'top_white_tee', bottom: 'bottom_jeans' },
  characters: [],
  pieceOverrides: { top: { prose: 'A test top.' } },
};
const save = await rpc('ips_save', { state: savedState });
check('save acknowledges', save && save.saved === true);
check('state persisted', files.has('ips_state_v1.json'));

const init2 = await rpc('ips_init');
check('reload returns saved settings', init2.state.settings.injection === true);

const messages = [{ role: 'user', content: 'hi', __isChatHistory: true }];
const injected = await interceptor(messages, { userId: 'user_1' });
check('interceptor injects attire', Array.isArray(injected.messages) && injected.messages.length === 2, JSON.stringify(injected).slice(0, 160));
check('attire text is included', injected.messages.some((m) => String(m.content).includes('CURRENT ATTIRE')));

const offState = JSON.parse(JSON.stringify(savedState));
offState.settings.injection = false;
await rpc('ips_save', { state: offState });
const unchanged = await interceptor(messages, { userId: 'user_1' });
check('interceptor is opt-in', unchanged === messages || unchanged.length === messages.length);

const ctx = await rpc('ips_chat_context', { count: 2 });
check('chat excerpt reads messages', ctx && /Sora/.test(ctx.text || ''), (ctx && ctx.text || '').slice(0, 80));

const llm = await rpc('ips_llm', { system: 'test', excerpt: 'test', prompt: 'test' });
check('quiet generation returns text', llm && llm.text === 'A generated prompt line.');

const conns = await rpc('ips_image_connections');
check('image connections list', conns && conns.connections && conns.connections[0].id === 'conn_1');

const image = await rpc('ips_image_generate', { prompt: 'test', width: 832, height: 1216 });
check('image generation returns data url', image && /^data:image/.test(image.dataUrl || ''));

const bad = await rpc('not_a_request');
check('unknown request returns an error', bad && typeof bad.error === 'string');

let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || r.extra == null ? '' : `  -> ${r.extra}`}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
if (failed) process.exitCode = 1;
