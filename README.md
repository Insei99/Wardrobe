# Image Prompt Studio

A Lumiverse **Spindle** extension for building image-generation prompts from a character profile, a wardrobe, a camera framing and a scene.

It is deliberately model-agnostic: natural-prose output for instruction-following models, comma-separated tag output for Danbooru-trained models, or a hybrid. Technical settings are copied as text; the extension does not change your Lumiverse generation settings.

## Install

1. Create a new GitHub repository.
2. Upload the contents of this folder so that **`spindle.json` and `dist/` are at the repository root**.
3. Edit `spindle.json` and replace `YOUR_USERNAME` in `github` / `homepage` with your repository URL.
4. In Lumiverse: **Extensions → Install from URL**, paste the repository URL.
5. Grant the permissions you want:
   - `chats`, `characters`, `chat_mutation` — read the active chat for AI scene generation
   - `generation` — quiet side-model calls
   - `interceptor` — optional wardrobe sync into roleplay generations
   - `image_gen` — optional image generation through your own Lumiverse image connection
6. Enable the extension. It appears as a **Studio** drawer tab and as **Open Prompt Studio** in the chat input actions. A small floating launcher is created when the host supports float widgets.

`dist/frontend.js` and `dist/backend.js` are committed and ready. No build step is needed on GitHub.

## What is in it

Six tabs:

- **Scene** — camera framing, angle, lens, composition, pose, expression, second-subject interaction, background, lighting, weather, art style and free-text extras. Clothing-state modifiers are optional.
- **Wardrobe** — 14 slots (top, bottom, one-piece, outerwear, legwear, footwear, head, neck, wrist, waist, feet accessory, makeup, manicure, pedicure), 117 starter pieces, per-slot randomiser, free-text and tag overrides, and auto/always/hide visibility.
- **Character** — multiple editable profiles with body zones (face, hair, ears, upper body, hips, legs, hands, feet, tail), always-on description, style rule, per-zone visibility overrides and default grooming.
- **AI scene** — editable instruction presets, read-last-N-messages or paste an excerpt, quiet generation, result copy / move to output / append to extras.
- **Models** — prose / tags / hybrid mode, quality presets, positive override, extra negative, width, height, CFG, steps, sampler, scheduler, and optional direct image generation.
- **Saved** — named setups, full JSON backup and import, and opt-in wardrobe sync into roleplay generations.

The output dock is editable, resizable, expandable to full screen, and has separate copy buttons for prompt, negative and settings.

## Prompt compiling and cropping

The selected framing decides which body zones and wardrobe slots are compiled. A feet close-up drops the face, upper body and legwear that is not in frame; closed boots suppress the pedicure line; opaque tights suppress it too. Any slot or zone can be forced visible or forced hidden, and text can be overridden per slot.

Warnings are shown when a selected item will not appear in the current crop. Nothing is silently invented: only the selected pieces and the text in the profile are compiled.

## Local development

```bash
node tools/build.mjs      # rebuild dist/ from src/
node test/run.mjs         # frontend smoke test (linkedom mock host)
node test/run-backend.mjs # backend test (mock Spindle worker)
```

`test/run.mjs` needs `linkedom` installed locally (`npm install --no-save linkedom`). It is not required at runtime.

`demo/index.html` is a standalone preview of the UI using a fake host. Serve the repository folder with any static server and open `/demo/`.

## Files

```
spindle.json            manifest
dist/frontend.js        compiled UI bundle
dist/backend.js         worker script
src/frontend/*.js       UI source parts, concatenated in filename order
src/styles.css          styles
src/data/*.json         starter library, vocabulary, presets, characters
src/backend.js          worker source
tools/build.mjs         build script (injects JSON into the bundle)
test/                   smoke tests
demo/index.html         local preview
```

## Limits

- The side-model call uses Lumiverse's quiet generation and your selected chat connection. It is not a separate model picker.
- Image generation is optional and is passed through to your configured Lumiverse image connection. Settings names are provider-dependent; the preset values are examples, not recommendations.
- Wardrobe sync is opt-in and injects a short attire sheet into roleplay generations only. It is not the image prompt.
- There is no cloud service, no bundled API key and no external network call from the extension itself.
