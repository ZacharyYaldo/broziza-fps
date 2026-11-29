# Friendly Fire match server

Runs online matches for the Friendly Fire game. No dependencies.

    npm start        # listens on $PORT (default 8787)

- `server/server.js` rooms, room codes, the WebSocket connection
- `src/sim.js` the game rules (copied from the game's own source, so online and solo play the same)
- `src/roster.json` fighter names, play styles and unlock rules

Render settings: Node, build `npm install`, start `npm start`, free instance.
Open the service address in a browser; it should say "Friendly Fire match server: ok".
