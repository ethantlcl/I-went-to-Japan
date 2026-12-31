# I went to Japan

A browser game about telling everyone you went to Japan.

**Play it: https://ethantlcl.github.io/I-went-to-Japan/**

![I went to Japan](assets/cover.jpg)

Walk into a funeral, a live news broadcast, a bank robbery, a wedding and open-heart surgery, and make sure nobody leaves without hearing about your trip. Then go back to Japan and tell them, too.

It runs in any modern browser on phones, tablets, laptops and desktops. There is nothing to install, though you can add it to your home screen.

## Controls

| | Walk | Look | Say it | Say it louder |
|---|---|---|---|---|
| Keyboard and mouse | WASD or arrows, Shift to run | Mouse | E, Space or click | Hold |
| Touch | Drag on the left | Drag on the right | Tap the button | Hold |
| Gamepad | Left stick | Right stick | A | Hold |

Sleeping people only hear you at full volume. Each scene has a par: say it that many times or fewer to be stamped *Insufferable*.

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
| `js/levels.js` | The six scenes |
| `js/character.js` | Procedural people: bodies, hair, outfits, faces, poses |
| `js/world.js` | Props, crowds, colliders, weather |
| `js/geo.js` | Cel shading, ink outlines, geometry batching |
| `js/audio.js` | Synthesised music and effects, plus the browser's own voice |
| `js/input.js` | Keyboard, mouse, touch and gamepad |

All models, textures and sounds are generated in code.

## Credits

- The idea comes from [a reel by Maksym (@maksym.comedy)](https://www.instagram.com/reel/Dhlv4KWBYZ8/), "Day 1 of making unpublishable games". This is an unofficial fan remake. It uses none of the original's code or assets.
- [Three.js](https://threejs.org) (MIT), bundled in `vendor/`.
- [Barlow Condensed](https://github.com/jpt/barlow) and [Dela Gothic One](https://github.com/syakuzen/DelaGothic) (SIL Open Font License).
