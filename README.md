# Baby Cheetah

A game for Anderson: a trail of mini games, an Art Studio, ABC tracing, math, the USA map, Safari Drive (animals and plants), a Science Lab and My Town.

**Play:** https://jedi-jdogg.github.io/baby-cheetah/ — on an iPad or iPhone, open it in Safari and tap **Share → Add to Home Screen**. It works offline and checks for a new version each time it opens.

## How this repository is laid out

- The top level is the playable game that GitHub Pages serves (`index.html`, `sw.js`, `manifest.webmanifest`, icons, `voice.json`, `voice-learn.json`, `states.json`).
- `source/little-fox-trail.html` is the whole game in one file. After changing it, run `node source/build-app.js` to rebuild the top level.
- `source/server/` is the family save server (Fly.io, https://baby-cheetah-save.fly.dev), which keeps progress and pictures in sync across devices.
