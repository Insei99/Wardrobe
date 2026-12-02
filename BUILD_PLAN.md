# Image Prompt Studio implementation

Use the old wardrobe port's verified Spindle entry points and build pattern, in a separate repo. Keep the old project intact.

UI: ink-blue workbench, soft orchid accent, readable system font (no remote font), desktop split-pane, mobile one-column editor with output height slider, draggable resize handle, fullscreen editor and compact dock. No tiny fixed preview. Tabs: Scene, Wardrobe, Characters, AI, Models, Saved. Every preset is editable; empty / custom choices are valid.

Compiler: structured anatomy zones and per-garment cropped views, positive/negative/metadata separated; natural prose, tag and hybrid modes; exact custom text retained. Unknown cropped views produce a visible warning, not fabricated pruning. Manual visibility overrides are authoritative. Persistent details are separate from anatomy. No claim that strings are all canonical Danbooru tags or universal weighting syntax.

Data: editable curated pieces and assembled outfits, color/material variants explicitly labeled. Existing source vocabulary enhanced, not blindly pasted. No dedicated canon/lore packs. DIY dropdown plus free text everywhere. Multi-character stages with independent wardrobe, visibility and position.

Backend: user storage with revision conflict detection; explicit chat context reads; quiet side LLM with preview request and apply-result step; native image generation optional and never automatic; wardrobe injection opt-in and chat-scoped. JSON backups, import validation, source export. No API keys in repo or saved exports.

Delivery: compiled spindle.json + dist/backend.js + dist/frontend.js, source, local standalone demo, regression and frontend/backend tests, README + ready-to-upload zip. Tests use actual published Spindle 0.6.82 type contracts with feature detection; installation on user's live Lumiverse cannot be verified from this sandbox.
