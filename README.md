# Friendly Fire

Play: https://zacharyyaldo.github.io/broziza_fps/

This repo holds two things:

- **The built game** (`index.html` + `audio/`), served by GitHub Pages. The game's source lives elsewhere.
- **The match server** for online play (`server/`, `src/`, `package.json`), deployed on Render: `npm install`, then `npm start`. No dependencies. Its address should answer "Friendly Fire match server: ok".

`src/sim.js` is a copy of the game's rules, so online and solo play the same.
