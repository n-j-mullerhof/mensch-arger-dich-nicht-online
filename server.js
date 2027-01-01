// Game server: serves the page and runs every game. The dice are rolled here, never on a phone.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const R = require('./rules');

const PUB = path.join(__dirname, 'public'), SAVE = process.env.SAVE || path.join(__dirname, 'games.json');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const BUILD = crypto.createHash('sha1').update(fs.readdirSync(PUB).sort().map(f => fs.readFileSync(path.join(PUB, f), 'base64')).join()).digest('hex').slice(0, 10);
const rooms = new Map();   // code -> {code, seen, v, seats:[{name,key}|null x4], game|null}
const socks = new Map();   // code -> Set(ws)

try { for (const r of JSON.parse(fs.readFileSync(SAVE, 'utf8'))) rooms.set(r.code, r); } catch {}
let dirty = false;
function save() {
  if (!dirty) return; dirty = false;
  const old = Date.now() - 7 * 864e5;
  for (const [c, r] of rooms) if (r.seen < old && !socks.get(c)?.size) rooms.delete(c);
  try { fs.writeFileSync(SAVE + '.tmp', JSON.stringify([...rooms.values()])); fs.renameSync(SAVE + '.tmp', SAVE); }
  catch (e) { console.error('Could not save games:', e.message); }
}
setInterval(save, 2000).unref();

const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  const f = /^\/(g\/[A-Za-z]{5})?$/.test(p) ? 'index.html' : path.basename(p);
  fs.readFile(path.join(PUB, f), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream',
      'cache-control': f.endsWith('.woff2') ? 'max-age=604800' : 'no-cache' });
    res.end(data);
  });
});

const AZ = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const newCode = () => { let c; do c = Array.from({ length: 5 }, () => AZ[crypto.randomInt(AZ.length)]).join(''); while (rooms.has(c)); return c; };
const online = (r, k) => [...(socks.get(r.code) || [])].some(w => w.key === k);
const seatOf = (r, k) => r.seats.findIndex(s => s && s.key === k);
const host = r => { const on = r.seats.filter(s => s && online(r, s.key)).sort((a, b) => a.at - b.at)[0]; return on ? r.seats.indexOf(on) : -1; };

function view(r, k) {
  return { t: 'state', build: BUILD, code: r.code, v: r.v, me: seatOf(r, k), host: host(r), game: r.game,
    idle: Date.now() - (r.acted || 0), seats: r.seats.map(s => s && { name: s.name, on: online(r, s.key) }) };
}
function send(w, o) { if (w.readyState === 1) w.send(JSON.stringify(o)); }
function cast(r) { r.seen = Date.now(); dirty = true; for (const w of socks.get(r.code) || []) send(w, view(r, w.key)); }

const act = {
  sit(r, w, m) {                                   // lobby: take or change a colour
    const s = m.seat, name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if (r.game || !Number.isInteger(s) || s < 0 || s > 3 || !name) return;
    if (r.seats[s] && r.seats[s].key !== w.key) return send(w, { t: 'note', text: 'That colour is already taken.' });
    const was = seatOf(r, w.key), at = was >= 0 ? r.seats[was].at : Date.now();
    if (was >= 0) r.seats[was] = null;
    r.seats[s] = { name, key: w.key, at };
  },
  leave(r, w) { const s = seatOf(r, w.key); if (!r.game && s >= 0) r.seats[s] = null; },
  start(r, w) {
    if ((r.game && r.game.phase !== 'over') || seatOf(r, w.key) < 0 || (!r.game && seatOf(r, w.key) !== host(r))) return;
    if (!r.game) r.seats = r.seats.map(s => s && online(r, s.key) ? s : null);
    const seats = [0, 1, 2, 3].filter(i => r.seats[i]);
    if (seats.length < 2) return send(w, { t: 'note', text: 'You need at least 2 players.' });
    r.game = R.newGame(seats, seats[crypto.randomInt(seats.length)]); r.v++; r.acted = Date.now();
  },
  lobby(r, w) { if (r.game?.phase === 'over' && seatOf(r, w.key) >= 0) { r.game = null; r.v++; } },
  roll(r, w, m) {
    const g = r.game;
    if (!g || g.phase !== 'roll' || seatOf(r, w.key) !== g.turn || m.v !== r.v) return;
    R.roll(g, crypto.randomInt(1, 7)); r.v++; r.acted = Date.now();
  },
  move(r, w, m) {
    const g = r.game;
    if (!g || g.phase !== 'move' || seatOf(r, w.key) !== g.turn || m.v !== r.v) return;
    if (R.move(g, m.i)) { r.v++; r.acted = Date.now(); }
  },
  skip(r, w, m) {                                  // someone else's turn, and they are gone or asleep
    const g = r.game;
    if (!g || g.phase === 'over' || m.v !== r.v || seatOf(r, w.key) < 0 || seatOf(r, w.key) === g.turn) return;
    if (online(r, r.seats[g.turn].key) && Date.now() - r.acted < 45000) return;
    const seat = g.turn; R.next(g); g.last = { type: 'skip', seat }; r.v++; r.acted = Date.now();
  },
  take(r, w, m) {                                  // a spectator takes over an offline player's seat
    const s = r.seats[m.seat];
    if (!r.game || !s || seatOf(r, w.key) >= 0 || online(r, s.key)) return;
    s.key = w.key;
  },
};

const wss = new WebSocketServer({ server, maxPayload: 2048 });
wss.on('connection', w => {
  w.alive = true; w.count = 0;
  w.on('pong', () => w.alive = true);
  w.on('error', () => {});
  w.on('message', raw => {
    if (++w.count > 60) return;                    // simple flood guard, reset by the timer below
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (w.room || typeof m.key !== 'string' || m.key.length < 16 || m.key.length > 64) return;
      const code = m.create ? newCode() : String(m.code || '').toUpperCase();
      if (m.create) {
        if (rooms.size >= 500) return send(w, { t: 'gone' });
        rooms.set(code, { code, v: 1, seen: Date.now(), seats: [null, null, null, null], game: null });
      }
      const r = rooms.get(code);
      if (!r) return send(w, { t: 'gone' });
      w.key = m.key; w.room = r;
      if (!socks.has(code)) socks.set(code, new Set());
      socks.get(code).add(w);
      return cast(r);
    }
    const r = w.room; if (!r) return;
    if (m.t === 'react' || m.t === 'throw') {
      const s = seatOf(r, w.key), now = Date.now();
      if (s < 0 || now - (w.fun || 0) < 250) return;
      const ok = m.t === 'react' ? Number.isInteger(m.n) && m.n >= 0 && m.n < 8 : Number.isInteger(m.to) && m.to !== s && r.seats[m.to];
      if (!ok) return;
      w.fun = now;
      for (const o of socks.get(r.code)) send(o, m.t === 'react' ? { t: 'react', seat: s, n: m.n } : { t: 'throw', seat: s, to: m.to });
      return;
    }
    if (Object.hasOwn(act, m.t)) { act[m.t](r, w, m); cast(r); }
  });
  w.on('close', () => { const r = w.room; if (r) { socks.get(r.code)?.delete(w); cast(r); } });
});
setInterval(() => {
  for (const w of wss.clients) {
    if (!w.alive) { w.terminate(); continue; }
    w.alive = false; w.count = 0; w.ping(); send(w, { t: 'hb' });
  }
}, 8000).unref();

process.on('exit', save);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit());

function listen(port) { return new Promise((ok, no) => { server.once('error', no); server.listen(port, () => ok(server.address().port)); }); }
module.exports = { listen };
if (require.main === module) listen(process.env.PORT || 3000).then(p => console.log('Game server on port ' + p));
