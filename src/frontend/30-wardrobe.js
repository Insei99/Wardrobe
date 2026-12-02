/* Image Prompt Studio — Wardrobe tab. */
function ipsWardrobePieces(slot) {
  return IPS_LIB.filter((p) => p.slot === slot);
}

function ipsSlotVisibility(mode) {
  return mode === 'force' ? ' always' : mode === 'hide' ? ' hidden' : '';
}

function ipsRenderWardrobe(host) {
  const s = IPSApp.state;
  const zones = ipsVisibleZones(s);

  const rows = IPS_SLOTS.map(([slot, label]) => {
    const pieces = ipsWardrobePieces(slot);
    const current = s.wardrobe[slot] || '';
    const piece = ipsPiece(s, slot);
    const visible = ipsSlotVisible(s, slot);
    const override = s.slotOverrides[slot];
    const mode = override === true ? 'force' : override === false ? 'hide' : 'auto';
    const piecesOptions = [['', '— none —']].concat(pieces.map((p) => [p.id, p.name]));
    const extra = piece && piece.footwearType
      ? `<span class="ips-tagline">type: ${ipsEsc(piece.footwearType)}</span>`
      : piece && piece.opacity && piece.opacity !== 'none'
        ? `<span class="ips-tagline">opacity: ${ipsEsc(piece.opacity)}${piece.coversFeet ? ', covers feet' : ''}</span>`
        : '';
    return `<div class="ips-slot${visible ? '' : ' ips-hidden'}" data-slot-row="${slot}">
      <div class="ips-slot-label">${ipsEsc(label)}</div>
      <div class="ips-slot-main">
        <div class="ips-btn-row">
          <select data-slot="${slot}" data-role="piece" style="flex:1;min-width:150px">
            ${piecesOptions.map((o) => IPSApp.option(o[0], o[1], current)).join('')}
          </select>
          <select data-slot="${slot}" data-role="visibility" title="Visibility in this crop" style="width:104px">
            ${IPSApp.option('auto', 'Auto crop', mode)}
            ${IPSApp.option('force', 'Always show', mode)}
            ${IPSApp.option('hide', 'Always hide', mode)}
          </select>
          <button type="button" class="ips-btn ips-ghost" data-slot="${slot}" data-role="random" title="Random piece in this slot">↻</button>
        </div>
        ${extra}
        ${
          piece
            ? `<details><summary class="ips-note" style="cursor:pointer">Edit text and tags</summary>
                <div class="ips-field" style="margin-top:6px">
                  <textarea data-slot="${slot}" data-role="prose" placeholder="Visible clothing description" style="min-height:58px">${ipsEsc(
                    (s.pieceOverrides[slot] && s.pieceOverrides[slot].prose) || piece.prose || '',
                  )}</textarea>
                  <input type="text" data-slot="${slot}" data-role="tags" value="${ipsEsc(
                    (s.pieceOverrides[slot] && s.pieceOverrides[slot].tags) || piece.tags || '',
                  )}" placeholder="tags, comma, separated">
                </div>
              </details>`
            : ''
        }
      </div>
    </div>`;
  }).join('');

  const visibleCount = IPS_SLOTS.filter(([slot]) => ipsSlotVisible(s, slot)).length;

  host.innerHTML = `
    <div class="ips-section">
      <div class="ips-inner">
        <div class="ips-btn-row">
          <button type="button" class="ips-btn ips-primary" id="ips-random-outfit">Randomise outfit</button>
          <button type="button" class="ips-btn" id="ips-clear-outfit">Clear all slots</button>
          <button type="button" class="ips-btn ips-ghost" id="ips-reset-overrides">Reset text edits</button>
        </div>
        <div class="ips-note">${visibleCount} of ${IPS_SLOTS.length} slots are inside the current crop. Prose is compiled per visible region; tags are always optional.</div>
      </div>
    </div>
    <div class="ips-section">
      <div class="ips-inner" style="padding-top:2px">${rows}</div>
    </div>
    <div class="ips-section">
      <div class="ips-inner">
        <div class="ips-note">Hidden slots still keep their selection, so switching to a wider framing restores them.</div>
      </div>
    </div>`;

  host.querySelectorAll('[data-role="piece"]').forEach((select) => {
    select.addEventListener('change', () => {
      const slot = select.dataset.slot;
      s.wardrobe[slot] = select.value;
      delete s.pieceOverrides[slot];
      IPSApp.update({ rerender: true, forceOutput: true });
    });
  });

  host.querySelectorAll('[data-role="visibility"]').forEach((select) => {
    select.addEventListener('change', () => {
      const slot = select.dataset.slot;
      if (select.value === 'auto') delete s.slotOverrides[slot];
      else s.slotOverrides[slot] = select.value === 'force';
      IPSApp.update({ rerender: true });
    });
  });

  host.querySelectorAll('[data-role="random"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.slot;
      const pieces = ipsWardrobePieces(slot);
      if (!pieces.length) return;
      const pick = pieces[Math.floor(Math.random() * pieces.length)];
      s.wardrobe[slot] = pick.id;
      delete s.pieceOverrides[slot];
      IPSApp.update({ rerender: true, forceOutput: true });
    });
  });

  host.querySelectorAll('[data-role="prose"], [data-role="tags"]').forEach((input) => {
    input.addEventListener('input', () => {
      const slot = input.dataset.slot;
      const piece = ipsPiece(s, slot);
      if (!piece) return;
      const current = s.pieceOverrides[slot] || { prose: piece.prose || '', tags: piece.tags || '' };
      current[input.dataset.role] = input.value;
      s.pieceOverrides[slot] = current;
      IPSApp.markChanged();
      IPSApp.refreshOutput();
    });
  });

  host.querySelector('#ips-random-outfit').addEventListener('click', () => {
    for (const [slot] of IPS_SLOTS) {
      const pieces = ipsWardrobePieces(slot);
      if (!pieces.length) continue;
      if (slot === 'onePiece' && Math.random() < 0.5) { s.wardrobe[slot] = ''; continue; }
      s.wardrobe[slot] = pieces[Math.floor(Math.random() * pieces.length)].id;
      delete s.pieceOverrides[slot];
    }
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  host.querySelector('#ips-clear-outfit').addEventListener('click', () => {
    for (const [slot] of IPS_SLOTS) {
      if (['makeup', 'manicure', 'pedicure'].includes(slot)) continue;
      s.wardrobe[slot] = '';
    }
    s.pieceOverrides = {};
    IPSApp.update({ rerender: true, forceOutput: true });
  });

  host.querySelector('#ips-reset-overrides').addEventListener('click', () => {
    s.pieceOverrides = {};
    IPSApp.update({ rerender: true, forceOutput: true });
  });
}
