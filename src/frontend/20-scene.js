/* Image Prompt Studio — Scene tab. */
function ipsRenderScene(host) {
  const s = IPSApp.state;
  const scene = s.scene;
  const focusItems = IPS_VOCAB.focuses.map((f) => [f.id, f.label]);
  const modItems = IPS_VOCAB.modifiers.map((m) => [m.id, m.label]);
  host.innerHTML = `
    <details class="ips-section" open>
      <summary>Framing</summary>
      <div class="ips-inner">
        ${IPSApp.chips('ips-focus-chips', focusItems, scene.focus)}
        <div class="ips-grid-3">
          ${IPSApp.selectField('ips-angle', 'Angle', IPS_VOCAB.angles.map((a) => [a.id, a.label]), scene.angle)}
          ${IPSApp.selectField('ips-lens', 'Lens', IPS_VOCAB.lenses.map((a) => [a.id, a.label]), scene.lens)}
          ${IPSApp.selectField('ips-composition', 'Composition', IPS_VOCAB.compositions.map((a) => [a.id, a.label]), scene.composition)}
        </div>
        <div class="ips-note">Framing decides which body zones and garments are compiled. Every choice is a starting point — override visibility under Character.</div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Pose and mood</summary>
      <div class="ips-inner">
        <div class="ips-grid-3">
          ${IPSApp.selectField('ips-pose', 'Pose', IPS_VOCAB.poses.map((a) => [a.id, a.label]), scene.pose)}
          ${IPSApp.selectField('ips-expression', 'Expression', IPS_VOCAB.expressions.map((a) => [a.id, a.label]), scene.expression)}
          ${IPSApp.selectField('ips-duo', 'Second subject / interaction', IPS_VOCAB.duoPoses.map((a) => [a.id, a.label]), scene.duo)}
        </div>
      </div>
    </details>

    <details class="ips-section" open>
      <summary>Setting</summary>
      <div class="ips-inner">
        <div class="ips-grid-2">
          ${IPSApp.selectField('ips-background', 'Background', IPS_VOCAB.backgrounds.map((b) => [b.id, b.label]), scene.background)}
          ${IPSApp.selectField('ips-lighting', 'Lighting', IPS_VOCAB.lighting.map((b) => [b.id, b.label]), scene.lighting)}
          ${IPSApp.selectField('ips-weather', 'Weather / air', IPS_VOCAB.weather.map((b) => [b.id, b.label]), scene.weather)}
          ${IPSApp.selectField('ips-style', 'Art style', IPS_VOCAB.styles.map((b) => [b.id, b.label]), scene.style)}
        </div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Clothing states and effects</summary>
      <div class="ips-inner">
        ${IPSApp.chips('ips-mod-chips', modItems, s.modifiers, 'ips-accent2')}
        <div class="ips-note">Optional. States only change wording; the selected garments stay the source of truth.</div>
      </div>
    </details>

    <details class="ips-section">
      <summary>Extra direction</summary>
      <div class="ips-inner">
        <label class="ips-field"><span class="ips-label">Free text appended to the prompt</span>
          <textarea id="ips-extra" placeholder="Anything else the image should show.">${ipsEsc(scene.extra || '')}</textarea>
        </label>
        <div class="ips-note">This text is not pruned or edited. It goes in exactly as written.</div>
      </div>
    </details>

    <div id="ips-scene-warnings"></div>`;

  const bindSelect = (id, key) => {
    const el = host.querySelector(id);
    el.addEventListener('change', () => {
      scene[key] = el.value;
      IPSApp.update({ rerender: true });
    });
  };
  bindSelect('#ips-angle', 'angle');
  bindSelect('#ips-lens', 'lens');
  bindSelect('#ips-composition', 'composition');
  bindSelect('#ips-pose', 'pose');
  bindSelect('#ips-expression', 'expression');
  bindSelect('#ips-duo', 'duo');
  bindSelect('#ips-background', 'background');
  bindSelect('#ips-lighting', 'lighting');
  bindSelect('#ips-weather', 'weather');
  bindSelect('#ips-style', 'style');

  host.querySelector('#ips-extra').addEventListener('input', (event) => {
    scene.extra = event.target.value;
    IPSApp.markChanged();
    IPSApp.refreshOutput();
  });

  host.querySelector('#ips-focus-chips').addEventListener('click', (event) => {
    const chip = event.target.closest('.ips-chip');
    if (!chip) return;
    scene.focus = chip.dataset.value;
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  host.querySelector('#ips-mod-chips').addEventListener('click', (event) => {
    const chip = event.target.closest('.ips-chip');
    if (!chip) return;
    const id = chip.dataset.value;
    const idx = s.modifiers.indexOf(id);
    if (idx >= 0) s.modifiers.splice(idx, 1);
    else s.modifiers.push(id);
    IPSApp.update({ rerender: true });
  });

  const warnBox = host.querySelector('#ips-scene-warnings');
  const compiled = ipsCompile(s);
  if (compiled.warnings.length) {
    warnBox.innerHTML = `<div class="ips-section"><div class="ips-inner"><div class="ips-warn">${compiled.warnings
      .map((w) => `<div>• ${ipsEsc(w)}</div>`)
      .join('')}</div></div></div>`;
  }
}
