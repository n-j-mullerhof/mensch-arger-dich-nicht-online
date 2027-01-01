'use strict';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['Yellow', 'Green', 'Red', 'Black'];
const COL = [['#ffc400', '#b57a00', '#ffe894'], ['#1e9e4a', '#0c6029', '#7ddc9b'], ['#e0262f', '#8a0e16', '#ff9a96'], ['#3a3a40', '#121215', '#9a9aa6']];
const TINT = ['#fff0a8', '#bdebc9', '#ffc9c4', '#cfcfd6'];
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let key = store.get('key');
if (!key) { key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); store.set('key', key); }

// ---------- drawing ----------
const pawn = c => `<ellipse cx="0" cy=".3" rx=".37" ry=".13" fill="#0004"/><path d="M-.33.25C-.33.1-.13 0-.1-.3H.1C.13 0 .33.1.33.25A.33.12 0 0 1-.33.25Z" fill="${COL[c][0]}" stroke="${COL[c][1]}" stroke-width=".05"/><path d="M.04-.25C.06 0 .22.12.25.27.2.35.1.36.04.36Z" fill="${COL[c][1]}" opacity=".45"/><circle cy="-.43" r=".22" fill="${COL[c][0]}" stroke="${COL[c][1]}" stroke-width=".05"/><circle cx="-.07" cy="-.5" r=".07" fill="${COL[c][2]}"/>`;
const icon = c => `<svg viewBox="-.42 -.7 .84 1.16" aria-hidden="true">${pawn(c)}</svg>`;
const face = (bg, inner) => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="${bg}"/><g fill="none" stroke="#1f1512" stroke-width="3" stroke-linecap="round">${inner}</g></svg>`;
const FACES = [
  ['Angry', face('#ff6a4d', '<path d="M9 13l7 4M31 13l-7 4M13 29q7-7 14 0"/><path d="M14 20v.5M26 20v.5"/>')],
  ['Laughing', face('#ffc81e', '<path d="M10 17q3-4 6 0M24 17q3-4 6 0"/><path d="M11 23h18q-2 9-9 9t-9-9z" fill="#1f1512"/>')],
  ['Crying', face('#8fc7ff', '<path d="M13 17v1M27 17v1M14 30q6-6 12 0"/><path d="M11 23v6M29 23v6" stroke="#1663c7"/>')],
  ['Cheeky', face('#9fdc6a', '<path d="M12 16h4M27 15v2M12 24h16"/><path d="M20 24v5q4 4 7 0v-5z" fill="#e0262f"/>')]];

// The 40 track fields; each seat's own walk starts 10 further on. Seat 0 begins at the left arm.
const TRACK = (() => {
  const t = [], go = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) t.push([x + dx * i, y + dy * i]); };
  go(0, 4, 1, 0, 4); go(4, 4, 0, -1, 4); go(4, 0, 1, 0, 2); go(6, 0, 0, 1, 4); go(6, 4, 1, 0, 4); go(10, 4, 0, 1, 2);
  go(10, 6, -1, 0, 4); go(6, 6, 0, 1, 4); go(6, 10, -1, 0, 2); go(4, 10, 0, -1, 4); go(4, 6, -1, 0, 4); go(0, 6, 0, -1, 2);
  return t;
})();
const HOME = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[9, 0], [10, 0], [9, 1], [10, 1]], [[9, 9], [10, 9], [9, 10], [10, 10]], [[0, 9], [1, 9], [0, 10], [1, 10]]];
const GOAL = [[1, 5, 1, 0], [5, 1, 0, 1], [9, 5, -1, 0], [5, 9, 0, -1]];
let turnBy = 0;                                    // board rotated so my own corner is at the bottom left
const rot = ([x, y]) => { for (let i = 0; i < turnBy; i++) [x, y] = [10 - y, x]; return [x + .5, y + .5]; };
const at = (s, i, p) => rot(p < 0 ? HOME[s][i] : p < 40 ? TRACK[(s * 10 + p) % 40] : [GOAL[s][0] + GOAL[s][2] * (p - 40), GOAL[s][1] + GOAL[s][3] * (p - 40)]);

let drawn = '', shownPos = null;
function drawBoard(seats) {
  const id = turnBy + ':' + seats.join();
  if (drawn === id) return;
  drawn = id; shownPos = null;
  const dot = (p, fill, r, ring) => { const [x, y] = rot(p); return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ring || '#1f1512'}" stroke-width="${ring ? .13 : .065}"/>`; };
  let h = `<polygon points="${TRACK.map(rot).join(' ')}" fill="none" stroke="#1f1512" stroke-width=".09"/>`;
  TRACK.forEach((p, i) => { const s = i / 10; h += i % 10 ? dot(p, '#fff', .4) : dot(p, COL[s][0], .44); });
  // arrows into the start fields
  for (let s = 0; s < 4; s++) { const [x, y] = rot(TRACK[s * 10]), [u, v] = rot(TRACK[s * 10 + 1]), a = Math.atan2(v - y, u - x) * 180 / Math.PI;
    h += `<path d="M-.2 0H.16M.02-.14L.18 0 .02.14" transform="translate(${x} ${y}) rotate(${a})" fill="none" stroke="${s === 3 ? '#fff' : '#1f1512'}" stroke-width=".07"/>`; }
  for (let s = 0; s < 4; s++) {
    HOME[s].forEach(p => h += dot(p, TINT[s], .42, COL[s][0]));
    for (let k = 0; k < 4; k++) h += dot([GOAL[s][0] + GOAL[s][2] * k, GOAL[s][1] + GOAL[s][3] * k], TINT[s], .38, COL[s][0]);
  }
  h += '<g id="hints"></g><g id="pcs">';
  for (const s of seats) for (let i = 0; i < 4; i++) h += `<g class="pc" id="p${s}${i}" data-s="${s}" data-i="${i}"><circle r=".6" fill="transparent"/><g><g transform="scale(.88)">${pawn(s)}</g></g></g>`;
  $('board').innerHTML = h + '</g>';
}
function put(s, i, p) { const [x, y] = at(s, i, p); $('p' + s + i).style.transform = `translate(${x}px,${y - .08}px)`; }
function place(g) {
  for (const s of g.seats) for (let i = 0; i < 4; i++) put(s, i, g.pos[s][i]);
  shownPos = g.pos;
  const box = $('pcs');                            // pieces lower on the screen overlap those above
  const want = [...box.children].sort((a, b) => at(+a.dataset.s, +a.dataset.i, g.pos[a.dataset.s][a.dataset.i])[1] - at(+b.dataset.s, +b.dataset.i, g.pos[b.dataset.s][b.dataset.i])[1]);
  if (want.some((n, k) => n !== box.children[k])) want.forEach(n => box.append(n));
}

// ---------- dice ----------
const PIPS = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
const SIDE = ['', '', 'rotateY(90deg)', 'rotateX(90deg)', 'rotateX(-90deg)', 'rotateY(-90deg)', 'rotateY(180deg)'];
const SHOW = [0, [0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]];
$('die').innerHTML = [1, 2, 3, 4, 5, 6].map(n => `<i style="transform:${SIDE[n]} translateZ(32px)">${PIPS[n].map(c => `<u style="grid-area:${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}"></u>`).join('')}</i>`).join('');
let spins = 0;
function showDie(n, spin) { if (spin) spins++; $('die').style.transform = `rotateX(${SHOW[n][0] + spins * 720}deg) rotateY(${SHOW[n][1] + spins * 360}deg)`; }
showDie(6);

// ---------- sound ----------
let ac, muted = store.get('muted') === '1';
addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} stayAwake(); });
function beep(f, d = .09, type = 'triangle', v = .16, to = f, when = 0) {
  if (muted || !ac || ac.state !== 'running') return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
const buzz = p => { if (!muted) try { navigator.vibrate?.(p); } catch {} };
function soundIcon() { $('sound').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#fff"/>${muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9q2 3 0 6M20 6q4 6 0 12"/>'}</svg>`; }
$('sound').onclick = () => { muted = !muted; store.set('muted', muted ? '1' : '0'); soundIcon(); };
soundIcon();
let lock; async function stayAwake() { if (lock || !st?.game || document.hidden) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch {} }

// ---------- connection ----------
let ws, code = (location.pathname.match(/^\/g\/([A-Za-z]{5})$/) || [])[1]?.toUpperCase(), creating = false, heard = 0, retry = 0, timer;
function connect() {
  clearTimeout(timer);
  const w = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  heard = Date.now();
  w.onopen = () => w.send(JSON.stringify(creating ? { t: 'hello', key, create: true } : { t: 'hello', key, code }));
  w.onmessage = e => {
    if (w !== ws) return;
    heard = Date.now(); retry = 0; $('offline').hidden = true;
    const m = JSON.parse(e.data);
    if (m.t === 'gone') { code = null; show('gone'); w.onclose = null; w.close(); }
    if (m.t === 'note') toast(m.text);
    if (m.t === 'react') say(m.seat, m.n);
    if (m.t === 'state') {
      if (creating) { creating = false; code = m.code; history.replaceState(null, '', '/g/' + code); }
      store.set('last', code);
      m.skipAt = Date.now() + 45000 - m.idle;
      queue.push(m); pump();
    }
  };
  w.onclose = () => { if (w !== ws) return; $('offline').hidden = false; paint(); timer = setTimeout(connect, Math.min(500 * 2 ** retry++, 5000)); };
}
const live = () => ws?.readyState === 1;
function tx(o) { if (live()) ws.send(JSON.stringify(o)); }
setInterval(() => { if (code) tx({ t: 'hb' }); }, 25000);   // keeps free hosts from going to sleep mid-game
setInterval(() => { if (code && ws && Date.now() - heard > 20000) redo(); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && code) { if (!live() || Date.now() - heard > 9000) redo(); stayAwake(); } });
function redo() { const old = ws; ws = null; try { old?.close(); } catch {} retry = 0; connect(); }

// ---------- state ----------
let st = null, queue = [], busy = false, pending = false;
async function pump() {
  if (busy) return; busy = true;
  while (queue.length) {
    const n = queue.shift(), o = st;
    if (n.v !== o?.v) pending = false;
    const wasMine = mine();
    if (n.game && o?.game && n.v === o.v + 1 && n.me === o.me && !document.hidden && queue.length < 4) { try { await animate(o, n); } catch (e) { console.error(e); } }
    else if (n.game?.last?.type === 'roll') showDie(n.game.last.val);
    st = n; paint();
    if (!wasMine && mine()) { beep(660, .12); beep(880, .18, 'triangle', .16, 880, .12); buzz(80); }
  }
  busy = false; paint();
}
const mine = () => !!st?.game && st.game.phase !== 'over' && st.me >= 0 && st.me === st.game.turn;
const nm = (s, x = st) => s === x.me ? 'You' : x.seats[s]?.name || NAMES[s];

async function animate(o, n) {
  const e = n.game.last; if (!e || !shownPos) return;
  $('hints').innerHTML = ''; document.querySelectorAll('.can').forEach(x => x.classList.remove('can'));
  $('roll').disabled = true;
  const you = e.seat === n.me, who = nm(e.seat, n);
  if (e.type === 'skip') { $('status').textContent = who + (you ? ' were skipped' : ' was skipped'); return wait(900); }
  if (e.type === 'roll') {
    $('status').textContent = who + (you ? ' roll…' : ' rolls…');
    showDie(e.val, true); for (let i = 0; i < 6; i++) beep(180 + i % 3 * 60, .04, 'square', .05, 120, i * .11);
    await wait(1000);
    if (e.val === 6) beep(520, .25, 'triangle', .18, 1040);
    const tail = e.out === 'none' ? ': no move possible' : e.out === 'retry' ? `: ${e.left} ${e.left === 1 ? 'try' : 'tries'} left` : e.out === 'again' ? ': roll again' : '';
    $('status').textContent = `${who} rolled a ${e.val}${tail}`;
    return wait(e.out === 'move' ? 350 : 1100);
  }
  const g = $('p' + e.seat + e.i); g.parentNode.append(g);
  for (let p = e.from < 0 ? 0 : e.from + 1; p <= e.to; p++) { put(e.seat, e.i, p); beep(300 + (p - e.from) * 35, .06); await wait(175); }
  if (e.hit) {
    const v = $('p' + e.hit.seat + e.hit.i); v.classList.add('fly'); put(e.hit.seat, e.hit.i, -1);
    beep(420, .5, 'sawtooth', .12, 70); buzz(e.hit.seat === n.me ? [120, 60, 220] : 60);
    $('wrap').classList.add('shake');
    shout(e.hit.seat === n.me ? 'Mensch, ärgere dich nicht!' : `${nm(e.hit.seat, n)}, ärgere dich nicht!`);
    await wait(700); v.classList.remove('fly'); $('wrap').classList.remove('shake');
  } else if (e.to >= 40) { beep(660, .1); beep(990, .2, 'triangle', .16, 990, .1); }
  if (e.place) { shout(e.place === 1 ? `${who} ${you ? 'win' : 'wins'}!` : `${who}: place ${e.place}`); [523, 659, 784, 1047].forEach((f, i) => beep(f, .25, 'triangle', .18, f, i * .13)); await wait(1300); }
}
function shout(t) { const s = document.createElement('span'); s.textContent = t; $('shout').replaceChildren(s); setTimeout(() => s.remove(), 1900); }
let tt; function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('show'), 2600); }
function say(seat, n) { const c = document.querySelector(`.chip[data-s="${seat}"]`); if (!c || !FACES[n]) return; c.querySelector('.say')?.remove(); const d = document.createElement('div'); d.className = 'say'; d.innerHTML = FACES[n][1]; c.append(d); beep(n ? 700 : 200, .12); setTimeout(() => d.remove(), 2200); }

// ---------- screen ----------
function show(id) { for (const m of ['home', 'room', 'gone']) $(m).hidden = m !== id; if (id === 'gone') $('offline').hidden = true; }
function paint() {
  if (!st || !code) return;
  show('room');
  const g = st.game;
  turnBy = st.me >= 0 ? (3 - st.me + 4) % 4 : 0;
  drawBoard(g ? g.seats : [0, 1, 2, 3].filter(s => st.seats[s]));
  place(g || { seats: [0, 1, 2, 3].filter(s => st.seats[s]), pos: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]) });
  chips();
  $('room').classList.toggle('pre', !g); $('lobby').hidden = !!g; $('tray').hidden = !g;
  g ? tray(g) : lobby();
}
function chips() {                                 // names sit next to their corner of the board
  const corner = k => (k - turnBy + 4) % 4, g = st.game;   // k: 0 top left, 1 top right, 2 bottom right, 3 bottom left
  const fill = (el, seats) => {
    seats.forEach((s, i) => {
      const p = st.seats[s]; let c = el.children[i];
      if (!c) { c = document.createElement('div'); el.append(c); c.innerHTML = '<span></span><b></b><small></small>'; }
      if (c.dataset.s !== String(s)) { c.dataset.s = s; c.firstChild.innerHTML = icon(s); c.querySelector('.say')?.remove(); }
      c.className = 'chip' + (p ? '' : ' empty') + (p && !p.on ? ' off' : '') + (g && g.phase !== 'over' && g.turn === s ? ' on' : '');
      c.children[1].textContent = p ? p.name : 'Free';
      const pl = g ? g.places.indexOf(s) : -1;
      c.children[2].textContent = pl >= 0 ? 'Place ' + (pl + 1) : p && !p.on ? 'offline' : s === st.me ? 'you' : '';
    });
  };
  fill($('top'), [corner(0), corner(1)]); fill($('bottom'), [corner(3), corner(2)]);
}
function lobby() {
  const n = st.seats.filter(s => s?.on).length;
  $('pick').innerHTML = NAMES.map((c, s) => `<button data-s="${s}" class="${s === st.me ? 'me' : ''}" ${st.seats[s] && s !== st.me ? 'disabled' : ''}>${icon(s)}<span>${c}</span></button>`)
    .join('');
  [...$('pick').children].forEach((b, s) => { if (st.seats[s]) b.lastChild.textContent = st.seats[s].name; });
  const h = st.me >= 0 && st.me === st.host;
  $('start').hidden = !h || n < 2; $('start').textContent = `Start with ${n} players`;
  $('lobbyNote').textContent = st.me < 0 ? 'Enter your name, then tap a colour to sit down.'
    : n < 2 ? 'Waiting for your friends to join.' : h ? (n < 4 ? `${n} of 4 players are here.` : 'Everyone is here.') : `${nm(st.host)} starts the game.`;
}
function tray(g) {
  const me = mine(), ok = !busy && !pending && live(), t = nm(g.turn);
  let text;
  if (g.phase === 'over') text = `${nm(g.places[0])} ${g.places[0] === st.me ? 'win' : 'wins'} the game!`;
  else if (me) text = g.phase === 'move' ? `You rolled a ${g.die}: tap a piece` : g.last?.seat === st.me && g.last.type !== 'skip' ? (g.last.out === 'retry' ? `Your turn: ${g.last.left} ${g.last.left === 1 ? 'try' : 'tries'} left` : 'A 6! Roll again') : 'Your turn';
  else text = g.phase === 'move' ? `${t} rolled a ${g.die}` : `${t} ${st.seats[g.turn]?.on ? 'is up' : 'is offline'}`;
  if (!busy) $('status').textContent = text;
  $('controls').hidden = g.phase === 'over';
  $('roll').disabled = !(ok && me && g.phase === 'roll');
  $('roll').textContent = me ? (g.phase === 'move' ? 'Tap a piece' : 'Roll the dice') : 'Wait for your turn';
  // movable pieces and where they would land
  const moves = ok && me && g.phase === 'move' ? g.moves : [];
  document.querySelectorAll('.pc').forEach(p => {
    const m = +p.dataset.s === st.me && moves.find(m => m.i === +p.dataset.i);
    p.classList.toggle('can', !!m); p.lastChild.classList.toggle('hop', !!m);
    if (m) { p.setAttribute('tabindex', 0); p.setAttribute('role', 'button'); p.setAttribute('aria-label', `Move piece ${m.i + 1}`); } else { p.removeAttribute('tabindex'); p.removeAttribute('role'); }
  });
  $('hints').innerHTML = [...new Map(moves.map(m => [m.to, m])).values()].map(m => { const [x, y] = at(st.me, m.i, m.to); return `<g class="can" data-i="${m.i}"><circle cx="${x}" cy="${y}" r=".55" fill="${COL[st.me][0]}55"/><circle class="ring" cx="${x}" cy="${y}" r=".5"/></g>`; }).join('');
  extra(g);
  $('react').hidden = st.me < 0;
}
let extraHtml = '';
function extra(g) {
  let h = '';
  if (g.phase === 'over') { if (st.me >= 0) h = '<button data-a="start">Play again</button><button data-a="lobby">Change players</button>'; }
  else if (st.me < 0) h = st.seats.map((s, i) => s && !s.on ? `<button data-a="take" data-s="${i}">Take over ${NAMES[i].toLowerCase()}</button>` : '').join('') || '<span>You are watching this game.</span>';
  else if (!mine() && (!st.seats[g.turn]?.on || Date.now() > st.skipAt)) h = '<button data-a="skip">Skip this turn</button>';
  if (h !== extraHtml) $('extra').innerHTML = extraHtml = h;
}
setInterval(() => { if (st?.game && !busy) extra(st.game); }, 1000);

// ---------- input ----------
$('roll').onclick = () => { if ($('roll').disabled) return; pending = true; tx({ t: 'roll', v: st.v }); tray(st.game); };
function tapPiece(e) {
  const c = e.target.closest?.('.can'); if (!c || busy || pending || !mine()) return;
  pending = true; tx({ t: 'move', i: +c.dataset.i, v: st.v }); tray(st.game);
}
$('board').addEventListener('click', tapPiece);
$('board').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapPiece(e); } });
$('extra').onclick = e => { const b = e.target.closest('button'); if (b) tx({ t: b.dataset.a, seat: +b.dataset.s, v: st.v }); };
$('react').innerHTML = FACES.map(([n, s], i) => `<button data-n="${i}" aria-label="${n}">${s}</button>`).join('');
$('react').onclick = e => { const b = e.target.closest('button'); if (b) tx({ t: 'react', n: +b.dataset.n }); };
$('name').value = store.get('name') || '';
function sit(s) {
  const name = $('name').value.trim();
  if (!name) { toast('Enter your name first.'); return $('name').focus(); }
  store.set('name', name); tx({ t: 'sit', seat: s, name });
}
$('pick').onclick = e => { const b = e.target.closest('button'); if (b) { $('name').blur(); sit(+b.dataset.s); } };
$('name').onchange = () => { if (st?.me >= 0 && !st.game && $('name').value.trim()) sit(st.me); };
$('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('start').onclick = () => tx({ t: 'start' });
$('share').onclick = async () => {
  const url = location.origin + '/g/' + code;
  if (navigator.share) { try { return await navigator.share({ title: 'Mensch ärgere dich nicht', text: 'Join my game:', url }); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it into your chat.'); } catch { toast(url); }
};
function create() { creating = true; code = null; st = null; drawn = ''; $('offline').hidden = false; redo(); }
$('create').onclick = $('again').onclick = create;
$('resume').onclick = () => { location.href = '/g/' + store.get('last'); };

$('art').innerHTML = `<svg viewBox="-2.1 -1.5 4.2 2.5" aria-hidden="true"><ellipse cy=".62" rx="2" ry=".36" fill="#0003"/>${[[3, -1.25, .1, 1.5], [1, 1.25, .1, 1.5], [0, -.55, .3, 1.9], [2, .55, .3, 1.9]].map(([c, x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${pawn(c)}</g>`).join('')}</svg>`;
if (code) { $('offline').hidden = false; connect(); }
else { show('home'); const l = store.get('last'); if (/^[A-Z]{5}$/.test(l || '')) { $('resume').hidden = false; $('resume').textContent = 'Back to game ' + l; } }
