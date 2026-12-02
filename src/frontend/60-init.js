/* Image Prompt Studio — Spindle entry point. */
export function setup(ctx) {
  const removeStyle = ctx.dom.addStyle(IPS_STYLES);
  const pending = new Map();
  let requestSeq = 0;

  IPSApp.ctx = ctx;
  IPSApp.rpc = function rpc(type, extra, timeoutMs) {
    return new Promise((resolve, reject) => {
      const requestId = `ips_${Date.now().toString(36)}_${requestSeq++}`;
      const timer = setTimeout(() => {
        pending.delete(requestId);
        reject(new Error('The extension backend did not respond. Check that it is enabled.'));
      }, timeoutMs || 30000);
      pending.set(requestId, { resolve, reject, timer });
      try {
        ctx.sendToBackend(Object.assign({ type, requestId }, extra || {}));
      } catch (err) {
        clearTimeout(timer);
        pending.delete(requestId);
        reject(err);
      }
    });
  };

  const offMessage = ctx.onBackendMessage((payload) => {
    if (!payload || !payload.requestId) return;
    const entry = pending.get(payload.requestId);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(payload.requestId);
    if (payload.error) entry.reject(new Error(payload.error));
    else entry.resolve(payload);
  });

  IPSApp.state = ipsDefaultState();

  const tab = ctx.ui.registerDrawerTab({
    id: 'image_prompt_studio',
    title: 'Image Prompt Studio',
    shortName: 'Studio',
    description: 'Build image-generation prompts from characters, wardrobe, camera framing and scene settings.',
    keywords: ['image', 'prompt', 'wardrobe', 'outfit', 'camera', 'scene'],
    headerTitle: 'Image Prompt Studio',
    iconSvg:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>',
  });

  IPSApp.mountShell(tab.root);

  let inputAction = null;
  try {
    inputAction = ctx.ui.registerInputBarAction({
      id: 'open-prompt-studio',
      label: 'Open Prompt Studio',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>',
    });
    inputAction.onClick(() => {
      try { tab.activate(); } catch (e) { /* older host */ }
    });
  } catch (e) {
    inputAction = null;
  }

  // Optional floating launcher. It opens the same drawer tab rather than
  // duplicating UI state, so both surfaces always stay in sync.
  let fab = null;
  try {
    if (ctx.ui && typeof ctx.ui.createFloatWidget === 'function') {
      fab = ctx.ui.createFloatWidget({
        width: 48,
        height: 48,
        snapToEdge: true,
        chromeless: true,
        tooltip: 'Prompt Studio',
      });
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ips-fab';
      button.textContent = '✦';
      button.title = 'Open Prompt Studio';
      button.addEventListener('click', () => {
        try { tab.activate(); } catch (e) { /* ignore */ }
      });
      fab.root.appendChild(button);
    }
  } catch (e) {
    fab = null;
  }

  IPSApp.rpc('ips_init', {}, 30000)
    .then((res) => {
      if (res && res.state) {
        IPSApp.state = ipsMergeState(res.state);
        IPSApp.renderView(IPSApp.tab);
        IPSApp.refreshOutput(true);
      }
      const status = IPSApp.root.querySelector('#ips-status');
      if (status) status.textContent = 'Loaded';
    })
    .catch((err) => {
      const status = IPSApp.root.querySelector('#ips-status');
      if (status) status.textContent = 'Local session';
      IPSApp.toast((err && err.message) || 'Could not load saved state; using local defaults.', true);
    });

  return () => {
    try { offMessage(); } catch (e) { /* ignore */ }
    try { if (inputAction) inputAction.destroy(); } catch (e) { /* ignore */ }
    try { if (fab) fab.destroy(); } catch (e) { /* ignore */ }
    try { tab.destroy(); } catch (e) { /* ignore */ }
    try { removeStyle(); } catch (e) { /* ignore */ }
    try { ctx.dom.cleanup(); } catch (e) { /* ignore */ }
  };
}
