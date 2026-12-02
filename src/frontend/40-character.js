/* Image Prompt Studio — Character tab. */
function ipsRenderCharacter(host) {
  const s = IPSApp.state;
  const char = ipsActiveCharacter(s);
  const zones = ipsVisibleZones(s);
  const focus = IPS.focus[s.scene.focus] || IPS.focus.full;

  const charOptions = s.characters.map((c) => [c.id, c.name]);
  const zoneRows = IPS_ZONE_ORDER.map((zone) => {
    const data = (char.zones && char.zones[zone]) || { prose: '', tags: '' };
    const override = s.zoneOverrides[zone];
    const mode = override === true ? 'force' : override === false ? 'hide' : 'auto';
    const shown = zones.has(zone);
    return `<div class="ips-zone" data-zone="${zone}">
      <div class="ips-zone-head">
        <span class="ips-grow">${ipsEsc(IPS_ZONE_LABELS[zone])}</span>
        <span class="ips-note ${shown ? '' : 'ips-danger-text'}">${shown ? 'in frame' : 'outside crop'}</span>
        <select data-zone-mode="${zone}" style="width:104px">
          ${IPSApp.option('auto', 'Auto crop', mode)}
          ${IPSApp.option('force', 'Always show', mode)}
          ${IPSApp.option('hide', 'Always hide', mode)}
        </select>
      </div>
      <textarea data-zone-prose="${zone}" placeholder="Prose description" style="min-height:48px">${ipsEsc(data.prose || '')}</textarea>
      <input type="text" data-zone-tags="${zone}" value="${ipsEsc(data.tags || '')}" placeholder="tags">
    </div>`;
  }).join('');

  host.innerHTML = `
    <details class="ips-section" open>
      <summary>Profile</summary>
      <div class="ips-inner">
        <div class="ips-grid-2">
          <label class="ips-field"><span class="ips-label">Active character</span>
            <select id="ips-char-select">${charOptions.map((o) => IPSApp.option(o[0], o[1], char.id)).join('')}</select>
          </label>
          <label class="ips-field"><span class="ips-label">Name</span>
            <input type="text" id="ips-char-name" value="${ipsEsc(char.name)}">
          </label>
          <label class="ips-field"><span class="ips-label">Subject tag</span>
            <input type="text" id="ips-char-subject" value="${ipsEsc(char.subjectTag || '1girl')}">
          </label>
          <label class="ips-field"><span class="ips-label">Age note (not sent unless you add it)</span>
            <input type="text" id="ips-char-age" value="${ipsEsc(char.age || '')}">
          </label>
        </div>
        <div class="ips-btn-row">
          <button type="button" class="ips-btn" id="ips-char-add">Add character</button>
          <button type="button" class="ips-btn" id="ips-char-dup">Duplicate</button>
          <button type="button" class="ips-btn ips-danger" id="ips-char-del">Delete</button>
        </div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Base and style</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Style rule (prose)</span>
          <textarea id="ips-char-style" style="min-height:56px">${ipsEsc((char.styleRule && char.styleRule.prose) || '')}</textarea>
        </label>
        <label class="ips-field"><span class="ips-label">Always keep (prose)</span>
          <textarea id="ips-char-always" style="min-height:52px">${ipsEsc(char.alwaysProse || '')}</textarea>
        </label>
        <label class="ips-field"><span class="ips-label">Always keep (tags)</span>
          <input type="text" id="ips-char-always-tags" value="${ipsEsc(char.alwaysTags || '')}">
        </label>
        <div class="ips-note">Details here are always compiled, even in tight crops. Put only framing-safe description here.</div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Body zones — ${ipsEsc(focus.label)}</summary>
      <div class="ips-inner">
        <div class="ips-note">A zone is compiled only when the camera framing includes it, unless you force it. Zone prose should describe that area on its own.</div>
        ${zoneRows}
        <div class="ips-btn-row"><button type="button" class="ips-btn ips-ghost" id="ips-zone-reset">Reset zone overrides</button></div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Default grooming</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Makeup</span><input type="text" id="ips-def-makeup" value="${ipsEsc(char.makeup || '')}"></label>
        <label class="ips-field"><span class="ips-label">Manicure</span><input type="text" id="ips-def-mani" value="${ipsEsc(char.manicure || '')}"></label>
        <label class="ips-field"><span class="ips-label">Pedicure</span><input type="text" id="ips-def-pedi" value="${ipsEsc(char.pedicure || '')}"></label>
        <label class="ips-field"><span class="ips-label">Accessories</span><input type="text" id="ips-def-acc" value="${ipsEsc(char.accessories || '')}"></label>
        <div class="ips-btn-row"><button type="button" class="ips-btn" id="ips-apply-defaults">Use these as wardrobe text</button></div>
      </div>
    </details>`;

  const updateChar = (fn) => { fn(); IPSApp.markChanged(); IPSApp.refreshOutput(); };

  host.querySelector('#ips-char-select').addEventListener('change', (event) => {
    s.activeChar = event.target.value;
    s.zoneOverrides = {};
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  host.querySelector('#ips-char-name').addEventListener('input', (event) => updateChar(() => { char.name = event.target.value; }));
  host.querySelector('#ips-char-subject').addEventListener('input', (event) => updateChar(() => { char.subjectTag = event.target.value; }));
  host.querySelector('#ips-char-age').addEventListener('input', (event) => updateChar(() => { char.age = event.target.value; }));
  host.querySelector('#ips-char-style').addEventListener('input', (event) => updateChar(() => {
    char.styleRule = char.styleRule || { prose: '', tags: '' };
    char.styleRule.prose = event.target.value;
  }));
  host.querySelector('#ips-char-always').addEventListener('input', (event) => updateChar(() => { char.alwaysProse = event.target.value; }));
  host.querySelector('#ips-char-always-tags').addEventListener('input', (event) => updateChar(() => { char.alwaysTags = event.target.value; }));

  host.querySelectorAll('[data-zone-prose]').forEach((el) => {
    el.addEventListener('input', () => {
      const zone = el.dataset.zoneProse;
      char.zones[zone] = char.zones[zone] || { prose: '', tags: '' };
      char.zones[zone].prose = el.value;
      IPSApp.markChanged();
      IPSApp.refreshOutput();
    });
  });
  host.querySelectorAll('[data-zone-tags]').forEach((el) => {
    el.addEventListener('input', () => {
      const zone = el.dataset.zoneTags;
      char.zones[zone] = char.zones[zone] || { prose: '', tags: '' };
      char.zones[zone].tags = el.value;
      IPSApp.markChanged();
      IPSApp.refreshOutput();
    });
  });
  host.querySelectorAll('[data-zone-mode]').forEach((el) => {
    el.addEventListener('change', () => {
      const zone = el.dataset.zoneMode;
      if (el.value === 'auto') delete s.zoneOverrides[zone];
      else s.zoneOverrides[zone] = el.value === 'force';
      IPSApp.update({ rerender: true, forceOutput: true });
    });
  });

  host.querySelector('#ips-zone-reset').addEventListener('click', () => {
    s.zoneOverrides = {};
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  host.querySelector('#ips-char-add').addEventListener('click', () => {
    const base = ipsClone(CHAR_TEMPLATE());
    base.id = ipsUid('char');
    base.name = 'New character';
    s.characters.push(base);
    s.activeChar = base.id;
    IPSApp.update({ rerender: true, forceOutput: true });
  });
  host.querySelector('#ips-char-dup').addEventListener('click', () => {
    const copy = ipsClone(char);
    copy.id = ipsUid('char');
    copy.name = `${char.name} copy`;
    s.characters.push(copy);
    s.activeChar = copy.id;
    IPSApp.update({ rerender: true, forceOutput: true });
  });
  host.querySelector('#ips-char-del').addEventListener('click', () => {
    if (s.characters.length <= 1) { IPSApp.toast('Keep at least one profile.'); return; }
    s.characters = s.characters.filter((c) => c.id !== char.id);
    s.activeChar = s.characters[0].id;
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  const bindDef = (id, key) => {
    host.querySelector(id).addEventListener('input', (event) => updateChar(() => { char[key] = event.target.value; }));
  };
  bindDef('#ips-def-makeup', 'makeup');
  bindDef('#ips-def-mani', 'manicure');
  bindDef('#ips-def-pedi', 'pedicure');
  bindDef('#ips-def-acc', 'accessories');

  host.querySelector('#ips-apply-defaults').addEventListener('click', () => {
    const applyTo = (slot, prose, tags) => {
      if (!prose) return;
      s.pieceOverrides[slot] = { prose, tags: tags || '' };
    };
    applyTo('makeup', char.makeup, char.makeupTags);
    applyTo('manicure', char.manicure, char.manicureTags);
    applyTo('pedicure', char.pedicure, char.pedicureTags);
    applyTo('neck', char.accessories, char.accessoriesTags);
    IPSApp.update({ rerender: true, forceOutput: true });
    IPSApp.toast('Default grooming copied into the wardrobe text.');
  });
}

function CHAR_TEMPLATE() {
  const zones = {};
  for (const zone of IPS_ZONE_ORDER) zones[zone] = { prose: '', tags: '' };
  return {
    id: 'char_template',
    name: 'New character',
    subjectTag: '1girl',
    age: 'adult',
    styleRule: { prose: '', tags: '' },
    alwaysProse: '',
    alwaysTags: '',
    zones,
    makeup: '',
    makeupTags: '',
    manicure: '',
    manicureTags: '',
    pedicure: '',
    pedicureTags: '',
    accessories: '',
    accessoriesTags: '',
  };
}
