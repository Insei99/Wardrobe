/* Image Prompt Studio — shell, tabs, output dock. */
const IPSApp = {
  root: null,
  ctx: null,
  state: null,
  tab: 'scene',
  dockHeight: 220,
  dockFull: false,
  changed: false,
  saveTimer: null,
  compiled: null,
};

IPSApp.parse = function parse(value) {
  if (typeof value !== 'string') return '';
  return value;
};

IPSApp.html = function html(parts) {
  return parts.filter((p) => p != null).join('');
};

IPSApp.option = function option(value, label, selected) {
  return `<option value="${ipsEsc(value)}"${value === selected ? ' selected' : ''}>${ipsEsc(label)}</option>`;
};

IPSApp.selectField = function selectField(id, label, options, value, extra) {
  return `<label class="ips-field"><span class="ips-label">${ipsEsc(label)}</span>
    <select id="${id}" ${extra || ''}>${options.map((o) => IPSApp.option(o[0], o[1], value)).join('')}</select>
  </label>`;
};

IPSApp.chips = function chips(id, items, value, cls) {
  return `<div class="ips-chips" id="${id}">${items.map((item) => {
    const active = Array.isArray(value) ? value.includes(item[0]) : item[0] === value;
    return `<button type="button" class="ips-chip ${cls || ''}" data-value="${ipsEsc(item[0])}" aria-pressed="${active}">${ipsEsc(item[1])}</button>`;
  }).join('')}</div>`;
};

IPSApp.toast = function toast(message, isError) {
  if (!IPSApp.root) return;
  const old = IPSApp.root.querySelector('.ips-toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'ips-toast' + (isError ? ' ips-toast-error' : '');
  el.textContent = message;
  IPSApp.root.appendChild(el);
  setTimeout(() => el.remove(), 2600);
};

IPSApp.markChanged = function markChanged() {
  IPSApp.changed = true;
  clearTimeout(IPSApp.saveTimer);
  IPSApp.saveTimer = setTimeout(() => {
    if (IPSApp.ctx && IPSApp.state) {
      try {
        IPSApp.state.attire = ipsAttireLines(IPSApp.state);
        IPSApp.ctx.sendToBackend({ type: 'ips_save', state: IPSApp.state });
      } catch (e) { /* host offline */ }
    }
    IPSApp.changed = false;
  }, 350);
};

IPSApp.setTab = function setTab(tab) {
  IPSApp.tab = tab;
  if (!IPSApp.root) return;
  IPSApp.root.querySelectorAll('.ips-tab').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === tab));
  });
  IPSApp.root.querySelectorAll('.ips-view').forEach((view) => {
    view.hidden = view.dataset.view !== tab;
  });
  IPSApp.renderView(tab);
};

IPSApp.renderView = function renderView(tab) {
  const host = IPSApp.root && IPSApp.root.querySelector(`.ips-view[data-view="${tab}"]`);
  if (!host) return;
  if (tab === 'scene' && typeof ipsRenderScene === 'function') ipsRenderScene(host);
  if (tab === 'wardrobe' && typeof ipsRenderWardrobe === 'function') ipsRenderWardrobe(host);
  if (tab === 'character' && typeof ipsRenderCharacter === 'function') ipsRenderCharacter(host);
  if (tab === 'ai' && typeof ipsRenderAI === 'function') ipsRenderAI(host);
  if (tab === 'models' && typeof ipsRenderModels === 'function') ipsRenderModels(host);
  if (tab === 'saved' && typeof ipsRenderSaved === 'function') ipsRenderSaved(host);
};

IPSApp.refreshOutput = function refreshOutput(force) {
  if (!IPSApp.root) return;
  IPSApp.compiled = ipsCompile(IPSApp.state);
  const ta = IPSApp.root.querySelector('#ips-prompt');
  if (!ta) return;
  if (force || document.activeElement !== ta) ta.value = IPSApp.compiled.prompt;
  const meta = IPSApp.root.querySelector('#ips-dock-meta');
  if (meta) {
    const warnings = IPSApp.compiled.warnings;
    meta.innerHTML = [
      `<span>${ta.value.length} chars</span>`,
      `<span>~${Math.ceil(ta.value.length / 4)} tokens</span>`,
      `<span>${ipsEsc((IPSApp.state.output.mode || 'prose').toUpperCase())}</span>`,
      warnings.length ? `<span class="ips-warn">${warnings.length} note${warnings.length === 1 ? '' : 's'}</span>` : '',
    ].join('');
    meta.title = warnings.join('\n');
  }
  const neg = IPSApp.root.querySelector('#ips-negative');
  if (neg && document.activeElement !== neg) neg.value = IPSApp.compiled.negative;
};

IPSApp.update = function update(opts) {
  IPSApp.markChanged();
  if (opts && opts.rerender) IPSApp.renderView(IPSApp.tab);
  IPSApp.refreshOutput(Boolean(opts && opts.forceOutput));
};

IPSApp.copy = async function copy(text, label) {
  const value = String(text || '');
  if (!value) { IPSApp.toast('Nothing to copy yet.'); return; }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    IPSApp.toast(label || 'Copied.');
  } catch (e) {
    IPSApp.toast('Copy failed — select the text manually.', true);
  }
};

IPSApp.mountShell = function mountShell(root) {
  IPSApp.root = root;
  root.classList.add('ips-root');
  root.innerHTML = `
    <div class="ips-head">
      <div class="ips-title">Image <span>Prompt Studio</span></div>
      <div class="ips-status" id="ips-status"></div>
      <div class="ips-spacer"></div>
      <button type="button" class="ips-btn ips-ghost" id="ips-save-preset" title="Save the current setup as a preset">Save preset</button>
      <button type="button" class="ips-btn ips-ghost" id="ips-fullscreen" title="Expand the output editor">Expand</button>
    </div>
    <div class="ips-tabs" role="tablist">
      <button type="button" class="ips-tab" data-tab="scene" role="tab">Scene</button>
      <button type="button" class="ips-tab" data-tab="wardrobe" role="tab">Wardrobe</button>
      <button type="button" class="ips-tab" data-tab="character" role="tab">Character</button>
      <button type="button" class="ips-tab" data-tab="ai" role="tab">AI scene</button>
      <button type="button" class="ips-tab" data-tab="models" role="tab">Models</button>
      <button type="button" class="ips-tab" data-tab="saved" role="tab">Saved</button>
    </div>
    <div class="ips-body">
      <div class="ips-view" data-view="scene"></div>
      <div class="ips-view" data-view="wardrobe" hidden></div>
      <div class="ips-view" data-view="character" hidden></div>
      <div class="ips-view" data-view="ai" hidden></div>
      <div class="ips-view" data-view="models" hidden></div>
      <div class="ips-view" data-view="saved" hidden></div>
    </div>
    <div class="ips-dock" id="ips-dock" style="height:${IPSApp.dockHeight}px">
      <div class="ips-resize" id="ips-resize" title="Drag to resize"></div>
      <div class="ips-dock-bar">
        <button type="button" class="ips-btn ips-primary" id="ips-copy-prompt">Copy prompt</button>
        <button type="button" class="ips-btn" id="ips-copy-neg">Copy negative</button>
        <button type="button" class="ips-btn ips-ghost" id="ips-copy-meta" title="Copy technical settings">Copy settings</button>
        <button type="button" class="ips-btn ips-ghost" id="ips-toggle-neg" title="Show or hide the negative prompt">Negative</button>
        <div class="ips-spacer"></div>
        <button type="button" class="ips-btn ips-ghost" id="ips-regen" title="Rebuild from the current selections">Rebuild</button>
        <button type="button" class="ips-btn ips-ghost" id="ips-dock-close" title="Collapse or expand the editor">Collapse</button>
      </div>
      <textarea id="ips-prompt" spellcheck="false" placeholder="The generated prompt appears here. You can edit it."></textarea>
      <textarea id="ips-negative" spellcheck="false" placeholder="Negative prompt" style="min-height:52px;display:none"></textarea>
      <div class="ips-dock-meta" id="ips-dock-meta"></div>
    </div>`;

  root.querySelectorAll('.ips-tab').forEach((btn) => {
    btn.addEventListener('click', () => IPSApp.setTab(btn.dataset.tab));
  });

  const prompt = root.querySelector('#ips-prompt');
  prompt.addEventListener('input', () => {
    const meta = root.querySelector('#ips-dock-meta');
    if (meta) meta.firstElementChild.textContent = `${prompt.value.length} chars`;
  });

  root.querySelector('#ips-copy-prompt').addEventListener('click', () => IPSApp.copy(prompt.value, 'Prompt copied.'));
  root.querySelector('#ips-copy-neg').addEventListener('click', () => {
    const neg = root.querySelector('#ips-negative');
    IPSApp.copy(neg.value, 'Negative prompt copied.');
  });
  root.querySelector('#ips-copy-meta').addEventListener('click', () => {
    IPSApp.copy(IPSApp.compiled ? IPSApp.compiled.meta : '', 'Settings copied.');
  });
  root.querySelector('#ips-regen').addEventListener('click', () => IPSApp.refreshOutput(true));
  root.querySelector('#ips-toggle-neg').addEventListener('click', () => {
    const neg = root.querySelector('#ips-negative');
    neg.style.display = neg.style.display === 'none' ? 'block' : 'none';
  });
  root.querySelector('#ips-dock-close').addEventListener('click', () => {
    const dock = root.querySelector('#ips-dock');
    const collapsed = dock.dataset.collapsed === 'true';
    dock.dataset.collapsed = String(!collapsed);
    dock.style.height = collapsed ? `${IPSApp.dockHeight}px` : '86px';
    root.querySelector('#ips-dock-close').textContent = collapsed ? 'Collapse' : 'Expand';
  });
  root.querySelector('#ips-fullscreen').addEventListener('click', () => {
    IPSApp.dockFull = !IPSApp.dockFull;
    root.querySelector('#ips-dock').classList.toggle('ips-dock-full', IPSApp.dockFull);
    root.querySelector('#ips-fullscreen').textContent = IPSApp.dockFull ? 'Exit full' : 'Expand';
  });
  root.querySelector('#ips-save-preset').addEventListener('click', () => {
    if (typeof ipsSaveCurrent === 'function') ipsSaveCurrent();
  });

  // Drag-to-resize the output editor.
  const handle = root.querySelector('#ips-resize');
  const dock = root.querySelector('#ips-dock');
  let startY = 0;
  let startH = 0;
  handle.addEventListener('pointerdown', (event) => {
    if (IPSApp.dockFull) return;
    startY = event.clientY;
    startH = dock.getBoundingClientRect().height;
    handle.setPointerCapture(event.pointerId);
    const move = (ev) => {
      const next = Math.max(86, Math.min(root.clientHeight - 120, startH + (startY - ev.clientY)));
      dock.style.height = `${next}px`;
      IPSApp.dockHeight = next;
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });

  // Global click handler for chips and slot controls is installed by each view.
  IPSApp.setTab('scene');
  IPSApp.refreshOutput(true);
};
