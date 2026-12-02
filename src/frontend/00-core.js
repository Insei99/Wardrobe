/* Image Prompt Studio — core data, state and prompt compiler. */
const IPS_STYLES = __STYLES__;
const IPS_LIB = __LIB__;
const IPS_VOCAB = __VOCAB__;
const IPS_PRESETS = __PRESETS__;
const IPS_CHARS = __CHARS__;

const IPS_SLOTS = [
  ['top', 'Top'],
  ['bottom', 'Bottom'],
  ['onePiece', 'One-piece'],
  ['outerwear', 'Outerwear'],
  ['legwear', 'Legwear'],
  ['footwear', 'Footwear'],
  ['headwear', 'Head'],
  ['neck', 'Neck'],
  ['wrist', 'Wrist'],
  ['waist', 'Waist'],
  ['feetAccessory', 'Feet'],
  ['makeup', 'Makeup'],
  ['manicure', 'Manicure'],
  ['pedicure', 'Pedicure'],
];

const IPS_ZONE_LABELS = {
  headFace: 'Face and expression',
  hair: 'Hair',
  ears: 'Ears',
  upperBody: 'Upper body',
  hips: 'Hips',
  legs: 'Legs',
  hands: 'Hands',
  feet: 'Feet',
  tail: 'Tail',
};
const IPS_ZONE_ORDER = Object.keys(IPS_ZONE_LABELS);
const IPS_CLOSED_FOOTWEAR = ['closed_boots', 'closed_heels', 'sneakers', 'special'];

const IPS = {
  lib: IPS_LIB,
  libById: Object.fromEntries(IPS_LIB.map((p) => [p.id, p])),
  vocab: IPS_VOCAB,
  byId(group) {
    const out = {};
    for (const item of IPS_VOCAB[group] || []) out[item.id] = item;
    return out;
  },
};
IPS.focus = IPS.byId('focuses');
IPS.angle = IPS.byId('angles');
IPS.lens = IPS.byId('lenses');
IPS.composition = IPS.byId('compositions');
IPS.pose = IPS.byId('poses');
IPS.duo = IPS.byId('duoPoses');
IPS.expression = IPS.byId('expressions');
IPS.background = IPS.byId('backgrounds');
IPS.lighting = IPS.byId('lighting');
IPS.weather = IPS.byId('weather');
IPS.style = IPS.byId('styles');
IPS.modifier = IPS.byId('modifiers');

function ipsClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function ipsUid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function ipsEsc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function ipsDefaultState() {
  return {
    v: 1,
    characters: ipsClone(IPS_CHARS),
    activeChar: IPS_CHARS[0] ? IPS_CHARS[0].id : '',
    scene: {
      focus: 'full',
      angle: 'auto',
      lens: 'none',
      composition: 'center',
      pose: 'stand',
      duo: 'solo',
      expression: 'neutral',
      style: 'anime',
      lighting: 'auto',
      background: 'bedroom',
      weather: 'none',
      extra: '',
    },
    wardrobe: {
      top: 'top_white_tee',
      bottom: 'bottom_jeans',
      onePiece: '',
      outerwear: '',
      legwear: 'leg_bare',
      footwear: 'shoe_sneakers',
      headwear: 'head_none',
      neck: 'neck_choker',
      wrist: 'wrist_none',
      waist: 'waist_none',
      feetAccessory: 'feet_none',
      makeup: 'makeup_default',
      manicure: 'mani_pink_french',
      pedicure: 'pedi_pink',
    },
    pieceOverrides: {},
    zoneOverrides: {},
    slotOverrides: {},
    modifiers: [],
    output: {
      mode: 'prose',
      quality: 'q_standard',
      tech: 't_tall',
      negative: '',
      includeTech: false,
      labels: false,
    },
    saved: [],
    settings: {
      injection: false,
      depth: 2,
    },
  };
}

function ipsMergeState(raw) {
  const base = ipsDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const out = Object.assign(base, raw);
  out.scene = Object.assign(base.scene, raw.scene || {});
  out.wardrobe = Object.assign(base.wardrobe, raw.wardrobe || {});
  out.output = Object.assign(base.output, raw.output || {});
  out.settings = Object.assign(base.settings, raw.settings || {});
  out.characters = Array.isArray(raw.characters) && raw.characters.length ? raw.characters : base.characters;
  out.activeChar = out.characters.some((c) => c.id === out.activeChar) ? out.activeChar : out.characters[0].id;
  out.modifiers = Array.isArray(raw.modifiers) ? raw.modifiers.filter((id) => IPS.modifier[id]) : [];
  out.saved = Array.isArray(raw.saved) ? raw.saved : [];
  out.pieceOverrides = raw.pieceOverrides && typeof raw.pieceOverrides === 'object' ? raw.pieceOverrides : {};
  out.zoneOverrides = raw.zoneOverrides && typeof raw.zoneOverrides === 'object' ? raw.zoneOverrides : {};
  out.slotOverrides = raw.slotOverrides && typeof raw.slotOverrides === 'object' ? raw.slotOverrides : {};
  return out;
}

function ipsActiveCharacter(state) {
  return state.characters.find((c) => c.id === state.activeChar) || state.characters[0];
}

function ipsPiece(state, slot) {
  const id = state.wardrobe[slot];
  if (!id) return null;
  const piece = IPS.libById[id];
  if (!piece) return null;
  const override = state.pieceOverrides[slot];
  if (override && typeof override === 'object') {
    return Object.assign({}, piece, {
      prose: typeof override.prose === 'string' ? override.prose : piece.prose,
      tags: typeof override.tags === 'string' ? override.tags : piece.tags,
    });
  }
  return piece;
}

function ipsVisibleZones(state) {
  const focus = IPS.focus[state.scene.focus] || IPS.focus.full;
  const set = new Set(focus.zones || []);
  for (const [zone, val] of Object.entries(state.zoneOverrides || {})) {
    if (val === true) set.add(zone);
    if (val === false) set.delete(zone);
  }
  return set;
}

function ipsSlotVisible(state, slot) {
  const forced = state.slotOverrides[slot];
  if (forced === true) return true;
  if (forced === false) return false;
  const piece = ipsPiece(state, slot);
  if (!piece) return false;
  if (!piece.zones || !piece.zones.length) return true;
  const zones = ipsVisibleZones(state);
  return piece.zones.some((z) => zones.has(z));
}

function ipsFootwearHidesToes(piece) {
  if (!piece) return false;
  return IPS_CLOSED_FOOTWEAR.includes(piece.footwearType);
}

function ipsLegwearHidesToes(state) {
  const leg = ipsPiece(state, 'legwear');
  return Boolean(leg && leg.coversFeet && leg.opacity === 'opaque');
}

function ipsPieceText(state, slot, zones) {
  const piece = ipsPiece(state, slot);
  if (!piece) return '';
  if (piece.regions) {
    const parts = [];
    for (const zone of IPS_ZONE_ORDER) {
      if (zones.has(zone) && piece.regions[zone]) parts.push(piece.regions[zone]);
    }
    return parts.join(' ');
  }
  return String(piece.prose || '').trim();
}

function ipsPieceTags(state, slot, zones) {
  const piece = ipsPiece(state, slot);
  if (!piece) return '';
  if (piece.regions) {
    // Tags are stored on the piece as a whole; region prose is the crop-safe part.
    const visible = piece.zones.some((z) => zones.has(z));
    return visible ? (piece.tags || '') : '';
  }
  return piece.tags || '';
}

function ipsAttireLines(state) {
  const zones = ipsVisibleZones(state);
  const lines = [];
  for (const [slot] of IPS_SLOTS) {
    if (['makeup', 'manicure', 'pedicure'].includes(slot)) continue;
    if (!ipsSlotVisible(state, slot)) continue;
    const text = ipsPieceText(state, slot, zones);
    if (text) lines.push(text);
  }
  return lines;
}

function ipsJoin(list, sep) {
  return list.map((x) => String(x || '').trim()).filter(Boolean).join(sep);
}

function ipsCompile(state) {
  const char = ipsActiveCharacter(state);
  const zones = ipsVisibleZones(state);
  const warnings = [];
  const prose = [];
  const tags = [];
  const scene = state.scene;

  const focus = IPS.focus[scene.focus] || IPS.focus.full;
  const angle = IPS.angle[scene.angle] || IPS.angle.auto;
  const lens = IPS.lens[scene.lens] || IPS.lens.none;
  const comp = IPS.composition[scene.composition] || IPS.composition.center;
  const pose = IPS.pose[scene.pose] || IPS.pose.stand;
  const duo = IPS.duo[scene.duo] || IPS.duo.solo;
  const expr = IPS.expression[scene.expression] || IPS.expression.neutral;
  const style = IPS.style[scene.style] || IPS.style.anime;
  const bg = IPS.background[scene.background] || IPS.background.bedroom;
  const light = IPS.lighting[scene.lighting] || IPS.lighting.auto;
  const weather = IPS.weather[scene.weather] || IPS.weather.none;
  const quality = IPS_PRESETS.qualityPresets.find((q) => q.id === state.output.quality);
  const tech = IPS_PRESETS.techPresets.find((t) => t.id === state.output.tech);

  // Style + subject
  prose.push(ipsJoin([char.styleRule && char.styleRule.prose, style.prose, char.alwaysProse], ' '));
  for (const zone of IPS_ZONE_ORDER) {
    const data = char.zones && char.zones[zone];
    if (!data) continue;
    if (zones.has(zone)) {
      if (data.prose) prose.push(data.prose);
    }
  }

  // Outfit
  const outfitParts = [];
  for (const [slot] of IPS_SLOTS) {
    if (['makeup', 'manicure', 'pedicure'].includes(slot)) continue;
    const piece = ipsPiece(state, slot);
    if (!piece) continue;
    if (!ipsSlotVisible(state, slot)) {
      if (piece.prose) warnings.push(`${slot} is selected but is outside the current crop.`);
      continue;
    }
    if (slot === 'legwear' && !zones.has('legs') && !zones.has('feet')) {
      warnings.push('Legwear is selected but legs and feet are outside the crop.');
      continue;
    }
    const text = ipsPieceText(state, slot, zones);
    if (text) outfitParts.push(text);
  }
  if (outfitParts.length) prose.push(outfitParts.join(' '));

  // Grooming
  const make = ipsPiece(state, 'makeup');
  if (make && zones.has('headFace')) {
    const text = ipsPieceText(state, 'makeup', zones) || make.prose;
    if (text) prose.push(text);
  } else if (make && make.prose) {
    warnings.push('Makeup is set but the face is outside the crop.');
  }
  const mani = ipsPiece(state, 'manicure');
  if (mani) {
    if (zones.has('hands') && mani.prose) prose.push(mani.prose);
    else if (mani.prose) warnings.push('Manicure is set but the hands are outside the crop.');
  }
  const pedi = ipsPiece(state, 'pedicure');
  const shoes = ipsPiece(state, 'footwear');
  if (pedi && pedi.prose) {
    if (!zones.has('feet')) warnings.push('Pedicure is set but the feet are outside the crop.');
    else if (ipsFootwearHidesToes(shoes)) warnings.push('Pedicure is hidden by closed footwear.');
    else if (ipsLegwearHidesToes(state)) warnings.push('Pedicure is hidden by opaque legwear.');
    else prose.push(pedi.prose);
  }

  // Pose and camera
  prose.push(ipsJoin([pose.qwen, duo.qwen, expr.qwen], ' '));
  prose.push(ipsJoin([focus.qwen, angle.qwen, lens.qwen, comp.qwen], ' '));
  prose.push(ipsJoin([bg.qwen, light.qwen, weather.qwen], ' '));
  const modText = (state.modifiers || [])
    .map((id) => IPS.modifier[id])
    .filter(Boolean)
    .map((m) => m.prose);
  if (modText.length) prose.push(modText.join(' '));
  if (scene.extra && scene.extra.trim()) prose.push(scene.extra.trim());

  // Tags
  const positive = (state.output.custom && state.output.custom.positive) || (quality && quality.positive) || '';
  if (positive) tags.push(positive);
  tags.push(char.subjectTag);
  if (duo.tags) tags.push(duo.tags);
  if (style.tags) tags.push(style.tags);
  tags.push(char.alwaysTags);
  for (const zone of IPS_ZONE_ORDER) {
    const data = char.zones && char.zones[zone];
    if (data && zones.has(zone) && data.tags) tags.push(data.tags);
  }
  for (const [slot] of IPS_SLOTS) {
    if (['makeup', 'manicure', 'pedicure'].includes(slot)) continue;
    if (!ipsSlotVisible(state, slot)) continue;
    tags.push(ipsPieceTags(state, slot, zones));
  }
  if (make && zones.has('headFace')) tags.push(ipsPieceText(state, 'makeup', zones) ? (make.tags || '') : '');
  if (mani && zones.has('hands')) tags.push(mani.tags);
  if (pedi && zones.has('feet') && !ipsFootwearHidesToes(shoes) && !ipsLegwearHidesToes(state)) tags.push(pedi.tags);
  tags.push(expr.tags, pose.tags, duo.tags, focus.tags, angle.tags, lens.tags, comp.tags, bg.tags, light.tags, weather.tags);
  for (const id of state.modifiers || []) if (IPS.modifier[id]) tags.push(IPS.modifier[id].tags);

  const proseText = ipsJoin(prose, '\n\n');
  const tagText = ipsJoin(tags, ', ');
  let prompt = proseText;
  if (state.output.mode === 'tags') prompt = tagText;
  if (state.output.mode === 'hybrid') prompt = [tagText, proseText].filter(Boolean).join('\n\n');

  const negative = ipsJoin([quality && quality.negative, state.output.negative], ', ');
  const custom = state.output.custom || {};
  const meta = state.output.includeTech
    ? `${custom.width || (tech && tech.width) || 832}x${custom.height || (tech && tech.height) || 1216}, cfg ${custom.cfg != null ? custom.cfg : (tech && tech.cfg)}, steps ${custom.steps != null ? custom.steps : (tech && tech.steps)}, ${custom.sampler || (tech && tech.sampler) || ''}, ${custom.scheduler || (tech && tech.scheduler) || ''}`
    : '';

  return {
    prompt: prompt || '',
    negative,
    meta,
    warnings,
    charCount: prompt.length,
    tokenEstimate: Math.ceil(prompt.length / 4),
    sections: { prose: proseText, tags: tagText },
  };
}
