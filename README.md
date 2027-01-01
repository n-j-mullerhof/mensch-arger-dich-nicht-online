# Mensch ärgere dich nicht

Online board game for 2 to 4 players, each on their own phone. One player starts a game and sends the link; no accounts needed.

- `server.js`: serves the page, runs the games over WebSocket and rolls the dice
- `rules.js`: the game rules
- `public/game.js`: board, input and connection; `public/fx.js`: pieces, emotes, effects and sound
- `public/`: the page (fonts: Lilita One and Nunito, SIL Open Font License)
- `test.js`: rule checks and 3,000 simulated games

## Run

Needs Node.js 18 or newer.

```
npm ci
npm test
npm start
```

Then open http://localhost:3000.

## Host on Render

`render.yaml` holds the settings. In Render choose **New > Blueprint** and pick this repository. Running games are kept in `games.json`, which is lost when a free Render server restarts.
