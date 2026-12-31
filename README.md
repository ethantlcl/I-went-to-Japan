# I went to Japan

A browser game about telling everyone you went to Japan.

**Play it: https://ethantlcl.github.io/I-went-to-Japan/**

![I went to Japan](assets/cover.jpg)

Interrupt open-heart surgery, a live news broadcast, a bank robbery and a wedding. Sneak into a military base at night. Make sure nobody leaves without hearing about your trip. Then go back to Japan and tell them, too.

It runs in any modern browser on phones, tablets, laptops and desktops. There is nothing to install, though you can add it to your home screen.

## Controls

| | Walk | Look | Say it | Say it louder | Sneak |
|---|---|---|---|---|---|
| Keyboard and mouse | WASD or arrows, Shift to run | Mouse | E, Space or click | Hold | C |
| Touch | Circle on the left, Run button | Drag on the right | Tap the button | Hold | Tap Sneak |
| Gamepad | Left stick | Right stick | A | Hold | B |

Sleeping people only hear you at full volume. Each scene has a par: say it that many times or fewer to be stamped *Insufferable*.

## The military base

Guards shoot on sight and won't listen while they do. Stay out of the light on the ground, come at them from behind or the side, and tell them you went to Japan: they put the gun down for good. If you are spotted, run, break their line of sight, and catch them as they come round the corner. Running and shouting both make noise.

## Settings

Invert the horizontal or vertical look, or turn the sound off, from **Settings** on the title or pause screen. On phones, landscape works best.

## Voice and card

**Choose your voice** on the title or pause screen: Um, Actually; The Voice Crack; The Know-It-All; The Squeaker; or The Deadpan.

**Share with friends** makes an "I went to Japan" card with your name, stamps and totals, to share or download as an image. It is drawn in the browser and nothing is uploaded.

## Run it locally

There is no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy it

It is a static site with relative paths, so any static host works. For GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / `(root)`**.

## How it is put together

| File | What it does |
|---|---|
| `js/main.js` | Game loop, camera, scoring, screens |
| `js/levels.js` | The scenes. Add `off: true` to hide one (the funeral is hidden for now) |
| `js/stealth.js` | Guards: sight, hearing, searching, shooting |
| `js/card.js` | The shareable card |
| `js/character.js` | Procedural people: bodies, hair, outfits, faces, poses |
| `js/world.js` | Props, crowds, colliders, weather |
| `js/geo.js` | Cel shading, ink outlines, geometry batching |
| `js/audio.js` | Synthesised music and effects, and voice playback |
| `js/input.js` | Keyboard, mouse, touch and gamepad |

All models, textures, music and effects are generated in code. The voices in `assets/voice` are synthetic: made with Kokoro and sped up slightly.

## Credits

- The idea comes from [a reel by Maksym (@maksym.comedy)](https://www.instagram.com/reel/Dhlv4KWBYZ8/), "Day 1 of making unpublishable games". This is an unofficial fan remake. It uses none of the original's code or assets.
- [Three.js](https://threejs.org) (MIT), bundled in `vendor/`.
- [Barlow Condensed](https://github.com/jpt/barlow) and [Dela Gothic One](https://github.com/syakuzen/DelaGothic) (SIL Open Font License).
- Voices made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0).
