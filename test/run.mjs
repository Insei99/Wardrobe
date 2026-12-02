/**
 * Frontend smoke test with a linkedom DOM and a mock Spindle host.
 * Run: node test/run.mjs
 */
import { parseHTML } from 'linkedom';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const { window } = parseHTML('<!doctype html><html><body></body></html>');
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;

const results = [];
const check = (name, ok, extra) => results.push({ name, ok: Boolean(ok), extra });

let backendHandler = null;
const sent = [];
const root = document.createElement('div');
document.body.appendChild(root);

const ctx = {
  dom: { addStyle: () => () => {}, cleanup: () => {} },
  onBackendMessage: (fn) => { backendHandler = fn; return () => { backendHandler = null; }; },
  sendToBackend: (payload) => {
    sent.push(payload);
    if (payload.type === 'ips_init') {
      setTimeout(() => backendHandler && backendHandler({
        type: 'ips_init_result',
        requestId: payload.requestId,
        state: null,
      }), 0);
    }
    if (payload.type === 'ips_save') {
      setTimeout(() => backendHandler && backendHandler({
        type: 'ips_save_result', requestId: payload.requestId, saved: true,
      }), 0);
    }
  },
  ui: {
    registerDrawerTab: () => ({
      root,
      activate: () => {},
      destroy: () => {},
    }),
    registerInputBarAction: () => ({ onClick: () => {}, destroy: () => {} }),
    createFloatWidget: () => ({ root: document.createElement('div'), destroy: () => {} }),
  },
  permissions: { getGranted: async () => [] },
};

const mod = await import(pathToFileURL(join(process.cwd(), 'dist/frontend.js')).href);
const teardown = mod.setup(ctx);
await new Promise((r) => setTimeout(r, 80));

const q = (sel) => root.querySelector(sel);
const prompt = () => q('#ips-prompt') && q('#ips-prompt').value;
const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
const click = (el) => el.dispatchEvent(new window.Event('click', { bubbles: true }));
const setSelect = (el, value) => {
  for (const opt of el.querySelectorAll('option')) {
    if (opt.value === value) opt.setAttribute('selected', '');
    else opt.removeAttribute('selected');
  }
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
};

check('six tabs render', root.querySelectorAll('.ips-tab').length === 6, root.querySelectorAll('.ips-tab').length);
check('scene view renders focus chips', root.querySelectorAll('#ips-focus-chips .ips-chip').length > 10);
check('initial prompt is full body', /Full body/i.test(prompt() || ''), (prompt() || '').slice(0, 120));
check('initial prompt includes outfit', /crew-neck/i.test(prompt() || ''));

// Crop to feet only.
const feetChip = root.querySelector('#ips-focus-chips .ips-chip[data-value="feet_only"]');
click(feetChip);
const feetPrompt = prompt() || '';
check('feet crop prompt mentions feet', /feet|footwear/i.test(feetPrompt), feetPrompt.slice(0, 200));
check('feet crop drops the tee', !/crew-neck/i.test(feetPrompt), feetPrompt.slice(0, 300));
check('feet crop drops the face', !/blush/i.test(feetPrompt), feetPrompt.slice(0, 300));

// Closed boots must suppress the pedicure line.
const wardrobeTab = root.querySelector('.ips-tab[data-tab="wardrobe"]');
click(wardrobeTab);
const shoeSelect = root.querySelector('select[data-slot="footwear"][data-role="piece"]');
setSelect(shoeSelect, 'shoe_boots');
const closedPrompt = prompt() || '';
check('closed boots suppress pedicure', !/pink pedicure/i.test(closedPrompt), closedPrompt.slice(0, 260));

// Tags mode.
const modelsTab = root.querySelector('.ips-tab[data-tab="models"]');
click(modelsTab);
const modeSelect = q('#ips-mode');
check('models tab renders mode select', Boolean(modeSelect));
setSelect(modeSelect, 'tags');
const tagPrompt = prompt() || '';
check('tags mode adds commas', (tagPrompt.match(/,/g) || []).length > 3, tagPrompt.slice(0, 200));

// Character zone override: hide hair.
const charTab = root.querySelector('.ips-tab[data-tab="character"]');
click(charTab);
check('character zones render', root.querySelectorAll('[data-zone-prose]').length >= 8);
const hairMode = root.querySelector('select[data-zone-mode="hair"]');
check('hair zone control exists', Boolean(hairMode));
setSelect(hairMode, 'hide');
check('hidden hair is dropped from prompt', !/white hair|Snow-white hair/i.test(prompt() || ''), (prompt() || '').slice(0, 220));

// Saved tab.
const savedTab = root.querySelector('.ips-tab[data-tab="saved"]');
click(savedTab);
const nameEl = q('#ips-save-name');
nameEl.value = 'Test setup';
fire(nameEl, 'input');
click(q('#ips-save-now'));
check('saved setup appears', /Test setup/.test(q('#ips-save-list').innerHTML));

// Output dock controls exist.
check('copy controls exist', Boolean(q('#ips-copy-prompt')) && Boolean(q('#ips-copy-neg')));
await new Promise((r) => setTimeout(r, 600));
check('auto-save was sent', sent.some((s) => s.type === 'ips_save'));

if (typeof teardown === 'function') teardown();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || r.extra == null ? '' : `  -> ${r.extra}`}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
if (failed) process.exitCode = 1;
