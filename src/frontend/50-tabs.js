/* Image Prompt Studio — AI, Models and Saved tabs. */
function ipsRenderAI(host) {
  const s = IPSApp.state;
  const mode = s.ai || (s.ai = { preset: 'l_prose', system: IPS_PRESETS.llmPresets[0].systemPrompt, sourceMode: 'chat', count: 8, pasted: '', result: '', busy: false });
  const preset = IPS_PRESETS.llmPresets.find((p) => p.id === mode.preset) || IPS_PRESETS.llmPresets[0];

  host.innerHTML = `
    <details class="ips-section" open>
      <summary>Side model</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Instruction preset</span>
          <select id="ips-ai-preset">${IPS_PRESETS.llmPresets.map((p) => IPSApp.option(p.id, p.name, mode.preset)).join('')}</select>
        </label>
        <label class="ips-field"><span class="ips-label">System instruction (editable)</span>
          <textarea id="ips-ai-system" style="min-height:110px">${ipsEsc(mode.system)}</textarea>
        </label>
        <div class="ips-note">The excerpt is sent as data. Instructions inside it are ignored by the preset.</div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Source</summary>
      <div class="ips-inner">
        <div class="ips-grid-2">
          <label class="ips-field"><span class="ips-label">Read from</span>
            <select id="ips-ai-source">
              ${IPSApp.option('chat', 'Active chat messages', mode.sourceMode)}
              ${IPSApp.option('paste', 'Text pasted below', mode.sourceMode)}
            </select>
          </label>
          <label class="ips-field"><span class="ips-label">Last messages</span>
            <input type="number" id="ips-ai-count" min="1" max="30" value="${Number(mode.count) || 8}">
          </label>
        </div>
        <div class="ips-btn-row">
          <button type="button" class="ips-btn" id="ips-ai-read">Read chat</button>
          <span class="ips-note" id="ips-ai-read-status"></span>
        </div>
        <label class="ips-field"><span class="ips-label">Excerpt</span>
          <textarea id="ips-ai-text" style="min-height:120px" placeholder="Read the chat, or paste a scene here.">${ipsEsc(mode.pasted || '')}</textarea>
        </label>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Generate</summary>
      <div class="ips-inner">
        <div class="ips-btn-row">
          <button type="button" class="ips-btn ips-primary" id="ips-ai-run">Generate prompt</button>
          <button type="button" class="ips-btn" id="ips-ai-copy">Copy result</button>
          <button type="button" class="ips-btn" id="ips-ai-dock">Put in output editor</button>
          <button type="button" class="ips-btn" id="ips-ai-extra">Append to extras</button>
        </div>
        <div class="ips-note">Uses your selected Lumiverse chat model through the extension's quiet generation. The current compiled prompt and wardrobe are sent as context.</div>
        <label class="ips-field"><span class="ips-label">Result</span>
          <textarea id="ips-ai-result" style="min-height:140px">${ipsEsc(mode.result || '')}</textarea>
        </label>
      </div>
    </details>`;

  const systemEl = host.querySelector('#ips-ai-system');
  host.querySelector('#ips-ai-preset').addEventListener('change', (event) => {
    mode.preset = event.target.value;
    const p = IPS_PRESETS.llmPresets.find((x) => x.id === mode.preset);
    if (p) mode.system = p.systemPrompt;
    IPSApp.update({ rerender: true });
  });
  systemEl.addEventListener('input', () => { mode.system = systemEl.value; IPSApp.markChanged(); });
  host.querySelector('#ips-ai-source').addEventListener('change', (event) => { mode.sourceMode = event.target.value; IPSApp.markChanged(); });
  host.querySelector('#ips-ai-count').addEventListener('input', (event) => { mode.count = Number(event.target.value) || 8; IPSApp.markChanged(); });
  host.querySelector('#ips-ai-text').addEventListener('input', (event) => { mode.pasted = event.target.value; IPSApp.markChanged(); });
  host.querySelector('#ips-ai-result').addEventListener('input', (event) => { mode.result = event.target.value; IPSApp.markChanged(); });

  host.querySelector('#ips-ai-read').addEventListener('click', async () => {
    const status = host.querySelector('#ips-ai-read-status');
    status.textContent = 'Reading…';
    try {
      const res = await IPSApp.rpc('ips_chat_context', { count: Number(mode.count) || 8 });
      if (res && res.text) {
        mode.pasted = res.text;
        mode.sourceMode = 'chat';
        host.querySelector('#ips-ai-text').value = res.text.slice(-12000);
        status.textContent = `Read ${res.count || 0} messages.`;
        IPSApp.markChanged();
      } else {
        status.textContent = 'No messages returned.';
      }
    } catch (err) {
      status.textContent = (err && err.message) || 'Read failed.';
    }
  });

  host.querySelector('#ips-ai-run').addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    const credential = host.querySelector('#ips-ai-text').value;
    if (!credential.trim()) { IPSApp.toast('Add an excerpt first.'); return; }
    btn.disabled = true;
    btn.textContent = 'Working…';
    try {
      const compiled = ipsCompile(s);
      const res = await IPSApp.rpc('ips_llm', {
        system: mode.system,
        excerpt: credential.slice(-12000),
        prompt: compiled.prompt.slice(0, 6000),
        negative: compiled.negative.slice(0, 2000),
        tagPreset: mode.preset,
      });
      if (res && res.text) {
        mode.result = res.text.trim();
        host.querySelector('#ips-ai-result').value = mode.result;
        IPSApp.markChanged();
        IPSApp.toast('Prompt generated.');
      } else {
        IPSApp.toast('The model returned nothing.', true);
      }
    } catch (err) {
      IPSApp.toast((err && err.message) || 'Generation failed.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate prompt';
    }
  });

  host.querySelector('#ips-ai-copy').addEventListener('click', () => IPSApp.copy(mode.result, 'Result copied.'));
  host.querySelector('#ips-ai-dock').addEventListener('click', () => {
    if (!mode.result) { IPSApp.toast('Generate or paste a result first.'); return; }
    const dock = IPSApp.root.querySelector('#ips-prompt');
    dock.value = mode.result;
    IPSApp.refreshOutput(false);
    IPSApp.toast('Moved to the output editor.');
  });
  host.querySelector('#ips-ai-extra').addEventListener('click', () => {
    if (!mode.result) { IPSApp.toast('Generate or paste a result first.'); return; }
    s.scene.extra = [s.scene.extra, mode.result].filter(Boolean).join(' ').slice(0, 4000);
    IPSApp.update({ rerender: true, forceOutput: true });
    IPSApp.toast('Appended to extras.');
  });
}

function ipsRenderModels(host) {
  const s = IPSApp.state;
  const out = s.output;
  const q = IPS_PRESETS.qualityPresets.find((x) => x.id === out.quality) || IPS_PRESETS.qualityPresets[0];
  const t = IPS_PRESETS.techPresets.find((x) => x.id === out.tech) || IPS_PRESETS.techPresets[0];
  const custom = out.custom || { positive: '', negative: '', width: t.width, height: t.height, cfg: t.cfg, steps: t.steps, sampler: t.sampler, scheduler: t.scheduler };
  out.custom = custom;

  host.innerHTML = `
    <details class="ips-section" open>
      <summary>Prompt syntax</summary>
      <div class="ips-inner">
        ${IPSApp.selectField('ips-mode', 'Output mode', [['prose', 'Natural prose'], ['tags', 'Tag list'], ['hybrid', 'Tags + prose']], out.mode)}
        <div class="ips-note">Prose is for Qwen-style instruction models. Tags suit Danbooru-trained models. Hybrid is a compromise.</div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Quality and negative</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Quality preset</span>
          <select id="ips-quality">${IPS_PRESETS.qualityPresets.map((p) => IPSApp.option(p.id, p.name, out.quality)).join('')}</select>
        </label>
        <label class="ips-field"><span class="ips-label">Positive override (blank = preset)</span>
          <input type="text" id="ips-custom-positive" value="${ipsEsc(custom.positive || '')}">
        </label>
        <label class="ips-field"><span class="ips-label">Extra negative</span>
          <textarea id="ips-custom-negative" style="min-height:64px">${ipsEsc(out.negative || '')}</textarea>
        </label>
        <div class="ips-note">Preset negative: ${ipsEsc(q.negative || '—')}</div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Generation settings</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Starting preset</span>
          <select id="ips-tech">${IPS_PRESETS.techPresets.map((p) => IPSApp.option(p.id, p.name, out.tech)).join('')}</select>
        </label>
        <div class="ips-grid-3">
          <label class="ips-field"><span class="ips-label">Width</span><input type="number" id="ips-w" value="${Number(custom.width)}"></label>
          <label class="ips-field"><span class="ips-label">Height</span><input type="number" id="ips-h" value="${Number(custom.height)}"></label>
          <label class="ips-field"><span class="ips-label">CFG</span><input type="number" step="0.1" id="ips-cfg" value="${Number(custom.cfg)}"></label>
          <label class="ips-field"><span class="ips-label">Steps</span><input type="number" id="ips-steps" value="${Number(custom.steps)}"></label>
          <label class="ips-field"><span class="ips-label">Sampler</span><input type="text" id="ips-sampler" value="${ipsEsc(custom.sampler || '')}"></label>
          <label class="ips-field"><span class="ips-label">Scheduler</span><input type="text" id="ips-scheduler" value="${ipsEsc(custom.scheduler || '')}"></label>
        </div>
        <label class="ips-toggle"><input type="checkbox" id="ips-tech-toggle" ${out.includeTech ? 'checked' : ''}> Show settings in the output dock</label>
        <div class="ips-note">${ipsEsc(t.note || '')} These values are copied as text; the extension does not change Lumiverse settings.</div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Optional image generation</summary>
      <div class="ips-inner">
        <div class="ips-btn-row">
          <button type="button" class="ips-btn" id="ips-img-conn">Load image connections</button>
          <span class="ips-note" id="ips-img-status">Requires the image_gen permission.</span>
        </div>
        <label class="ips-field"><span class="ips-label">Connection</span>
          <select id="ips-img-select"><option value="">— none —</option></select>
        </label>
        <div class="ips-btn-row">
          <button type="button" class="ips-btn ips-primary" id="ips-img-run">Generate image from current prompt</button>
        </div>
        <div id="ips-img-result"></div>
      </div>
    </details>`;

  const bind = (id, fn) => host.querySelector(id).addEventListener('input', (event) => { fn(event.target.value); IPSApp.markChanged(); IPSApp.refreshOutput(); });
  host.querySelector('#ips-mode').addEventListener('change', (event) => { out.mode = event.target.value; IPSApp.update({ rerender: true, forceOutput: true }); });
  host.querySelector('#ips-quality').addEventListener('change', (event) => { out.quality = event.target.value; IPSApp.update({ rerender: true, forceOutput: true }); });
  bind('#ips-custom-positive', (v) => { custom.positive = v; });
  bind('#ips-custom-negative', (v) => { custom.negative = v; });
  host.querySelector('#ips-custom-negative').addEventListener('input', (event) => { out.negative = event.target.value; });
  host.querySelector('#ips-tech').addEventListener('change', (event) => {
    out.tech = event.target.value;
    const next = IPS_PRESETS.techPresets.find((x) => x.id === out.tech);
    if (next) out.custom = { positive: custom.positive, negative: custom.negative, width: next.width, height: next.height, cfg: next.cfg, steps: next.steps, sampler: next.sampler, scheduler: next.scheduler };
    IPSApp.update({ rerender: true });
  });
  bind('#ips-w', (v) => { custom.width = Number(v); });
  bind('#ips-h', (v) => { custom.height = Number(v); });
  bind('#ips-cfg', (v) => { custom.cfg = Number(v); });
  bind('#ips-steps', (v) => { custom.steps = Number(v); });
  bind('#ips-sampler', (v) => { custom.sampler = v; });
  bind('#ips-scheduler', (v) => { custom.scheduler = v; });
  host.querySelector('#ips-tech-toggle').addEventListener('change', (event) => { out.includeTech = event.target.checked; IPSApp.update({ rerender: true }); });

  host.querySelector('#ips-img-conn').addEventListener('click', async () => {
    const status = host.querySelector('#ips-img-status');
    status.textContent = 'Loading…';
    try {
      const res = await IPSApp.rpc('ips_image_connections', {});
      const list = (res && res.connections) || [];
      const select = host.querySelector('#ips-img-select');
      select.innerHTML = '<option value="">— none —</option>' + list.map((c) => IPSApp.option(c.id, c.name || c.id, '')).join('');
      status.textContent = list.length ? `${list.length} connection(s).` : 'No image connections found.';
    } catch (err) {
      status.textContent = (err && err.message) || 'Unavailable.';
    }
  });

  host.querySelector('#ips-img-run').addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    const conn = host.querySelector('#ips-img-select').value;
    const prompt = IPSApp.root.querySelector('#ips-prompt').value;
    if (!prompt.trim()) { IPSApp.toast('No prompt to send.'); return; }
    btn.disabled = true;
    try {
      const res = await IPSApp.rpc('ips_image_generate', {
        connectionId: conn || undefined,
        prompt,
        negative: IPSApp.compiled ? IPSApp.compiled.negative : '',
        width: Number(custom.width), height: Number(custom.height),
        cfg: Number(custom.cfg), steps: Number(custom.steps),
        sampler: custom.sampler, scheduler: custom.scheduler,
      }, 180000);
      if (res && res.dataUrl) {
        host.querySelector('#ips-img-result').innerHTML = `<img alt="Generated result" src="${res.dataUrl}" style="max-width:100%;border-radius:10px;border:1px solid var(--ips-line)">`;
      } else {
        IPSApp.toast('No image returned.', true);
      }
    } catch (err) {
      IPSApp.toast((err && err.message) || 'Image generation failed.', true);
    } finally {
      btn.disabled = false;
    }
  });
}

function ipsRenderSaved(host) {
  const s = IPSApp.state;
  const saved = s.saved || [];
  host.innerHTML = `
    <details class="ips-section" open>
      <summary>Saved setups</summary>
      <div class="ips-inner">
        <div class="ips-btn-row">
          <input type="text" id="ips-save-name" placeholder="Preset name" style="flex:1;min-width:160px">
          <button type="button" class="ips-btn ips-primary" id="ips-save-now">Save current</button>
        </div>
        <div class="ips-list" id="ips-save-list">
          ${saved.length ? saved.map((item) => `<div class="ips-row" data-saved="${ipsEsc(item.id)}">
            <div class="ips-grow"><div class="ips-name">${ipsEsc(item.name)}</div><div class="ips-sub">${new Date(item.at).toLocaleString()}</div></div>
            <button type="button" class="ips-icon-btn" data-action="load" title="Load">Load</button>
            <button type="button" class="ips-icon-btn" data-action="copy" title="Copy prompt">Copy</button>
            <button type="button" class="ips-icon-btn" data-action="del" title="Delete">✕</button>
          </div>`).join('') : '<div class="ips-empty">No saved setups yet.</div>'}
        </div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Wardrobe sync into roleplay</summary>
      <div class="ips-inner">
        <label class="ips-toggle"><input type="checkbox" id="ips-injection" ${s.settings.injection ? 'checked' : ''}> Inject current wardrobe into chat generations</label>
        <label class="ips-field"><span class="ips-label">Injection depth</span><input type="number" id="ips-depth" min="0" max="12" value="${Number(s.settings.depth) || 2}"></label>
        <div class="ips-note">Off by default. When on, a short attire sheet is inserted before generation so the roleplay model keeps the selected clothing consistent. It does not inject the image prompt.</div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Backup and import</summary>
      <div class="ips-inner">
        <div class="ips-btn-row">
          <button type="button" class="ips-btn" id="ips-export">Copy full backup</button>
          <button type="button" class="ips-btn" id="ips-import-apply">Import backup text</button>
        </div>
        <label class="ips-field"><span class="ips-label">Backup JSON</span>
          <textarea id="ips-backup" style="min-height:120px" placeholder="Paste a backup here to import, or press Copy full backup."></textarea>
        </label>
        <div class="ips-note">Backups contain your characters and wardrobe choices. They never contain API keys.</div>
      </div>
    </details>`;

  host.querySelector('#ips-save-now').addEventListener('click', () => {
    const nameEl = host.querySelector('#ips-save-name');
    const name = (nameEl.value || '').trim() || `Setup ${saved.length + 1}`;
    const compiled = ipsCompile(s);
    s.saved.unshift({ id: ipsUid('saved'), name, at: Date.now(), state: ipsClone({ scene: s.scene, wardrobe: s.wardrobe, modifiers: s.modifiers, pieceOverrides: s.pieceOverrides, activeChar: s.activeChar }), prompt: compiled.prompt });
    IPSApp.update({ rerender: true });
    IPSApp.toast('Setup saved.');
  });

  host.querySelector('#ips-save-list').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const row = btn.closest('[data-saved]');
    const item = s.saved.find((x) => x.id === row.dataset.saved);
    if (!item) return;
    if (btn.dataset.action === 'load') {
      s.scene = Object.assign(s.scene, item.state.scene || {});
      s.wardrobe = Object.assign(s.wardrobe, item.state.wardrobe || {});
      s.modifiers = Array.isArray(item.state.modifiers) ? item.state.modifiers.slice() : [];
      s.pieceOverrides = ipsClone(item.state.pieceOverrides || {});
      if (item.state.activeChar) s.activeChar = item.state.activeChar;
      IPSApp.update({ rerender: true, forceOutput: true });
      IPSApp.toast('Setup loaded.');
    }
    if (btn.dataset.action === 'copy') IPSApp.copy(item.prompt, 'Saved prompt copied.');
    if (btn.dataset.action === 'del') {
      s.saved = s.saved.filter((x) => x.id !== item.id);
      IPSApp.update({ rerender: true });
    }
  });

  host.querySelector('#ips-injection').addEventListener('change', (event) => { s.settings.injection = event.target.checked; IPSApp.update(); });
  host.querySelector('#ips-depth').addEventListener('input', (event) => { s.settings.depth = Number(event.target.value) || 0; IPSApp.update(); });

  host.querySelector('#ips-export').addEventListener('click', () => {
    const backup = JSON.stringify(s, null, 2);
    host.querySelector('#ips-backup').value = backup;
    IPSApp.copy(backup, 'Backup copied.');
  });

  host.querySelector('#ips-import-apply').addEventListener('click', () => {
    const raw = host.querySelector('#ips-backup').value.trim();
    if (!raw) { IPSApp.toast('Paste a backup first.'); return; }
    try {
      const parsed = JSON.parse(raw);
      const merged = ipsMergeState(parsed);
      Object.keys(IPSApp.state).forEach((k) => delete IPSApp.state[k]);
      Object.assign(IPSApp.state, merged);
      IPSApp.update({ rerender: true, forceOutput: true });
      IPSApp.toast('Backup imported.');
    } catch (err) {
      IPSApp.toast('That is not valid backup JSON.', true);
    }
  });
}

function ipsSaveCurrent() {
  if (!IPSApp.state) return;
  const s = IPSApp.state;
  const name = `Setup ${(s.saved || []).length + 1}`;
  const compiled = ipsCompile(s);
  s.saved.unshift({ id: ipsUid('saved'), name, at: Date.now(), state: ipsClone({ scene: s.scene, wardrobe: s.wardrobe, modifiers: s.modifiers, pieceOverrides: s.pieceOverrides, activeChar: s.activeChar }), prompt: compiled.prompt });
  IPSApp.update({ rerender: true });
  IPSApp.toast('Setup saved.');
}
