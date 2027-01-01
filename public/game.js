'use strict';
const NAMES = ['Yellow', 'Green', 'Red', 'Black'];
let key = store.get('key');
if (!key) { key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); store.set('key', key); }

// ---------- board ----------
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
  h += '<g id="hints"></g><g id="path"></g><g id="pcs">';
  for (const s of seats) for (let i = 0; i < 4; i++) h += `<g class="pc" id="p${s}${i}" data-s="${s}" data-i="${i}"><circle r=".6" fill="transparent"/><g class="bob"><g transform="scale(.92)">${pawn(s, Object.keys(MOODS).map(m => `<g class="m ${m}">${mood(s, m)}</g>`).join(''))}</g></g></g>`;
  $('board').innerHTML = h + '</g>';
}
const spot = (s, i, p) => { const b = $('board').getBoundingClientRect(), u = b.width / 11.5, [x, y] = at(s, i, p); return [b.left + (x + .25) * u, b.top + (y + .25) * u]; };
const bob = (s, i) => $('p' + s + i).querySelector('.bob');
const squash = (y, a, b) => `translate(0px,${y}px) translate(0px,.3px) scale(${a},${b}) translate(0px,-.3px)`;
const hop = (s, i, high, ms) => anim(bob(s, i), [{ transform: squash(0, 1.25, .7), easing: 'ease-out' }, { transform: squash(-high, .8, 1.3), offset: .5, easing: 'ease-in' }, { transform: squash(0, 1.35, .6), offset: .9 }, { transform: squash(0, 1, 1) }], ms);
const mad = new Set();                             // pieces that were kicked out and still sulk at home
function moods(g) {
  for (const s of g.seats) g.pos[s].forEach((p, i) => {
    const id = '' + s + i, here = (s * 10 + p) % 40;
    if (p >= 0) mad.delete(id);
    const danger = p >= 0 && p < 40 && g.seats.some(o => o !== s && (here === o * 10 && g.pos[o].includes(-1) || g.pos[o].some(q => { const d = (here - (o * 10 + q) % 40 + 40) % 40; return q >= 0 && q < 40 && d > 0 && d < 7 && q + d < 40; })));
    $('p' + id).dataset.m = mad.has(id) ? 'angry' : p >= 40 ? 'happy' : danger ? 'scared' : 'ok';
  });
}
function put(s, i, p) { const [x, y] = at(s, i, p); $('p' + s + i).style.transform = `translate(${x}px,${y - .08}px)`; }
function place(g) {
  for (const s of g.seats) for (let i = 0; i < 4; i++) put(s, i, g.pos[s][i]);
  shownPos = g.pos; moods(g);
  const box = $('pcs');                            // pieces lower on the screen overlap those above
  const want = [...box.children].sort((a, b) => at(+a.dataset.s, +a.dataset.i, g.pos[a.dataset.s][a.dataset.i])[1] - at(+b.dataset.s, +b.dataset.i, g.pos[b.dataset.s][b.dataset.i])[1]);
  if (want.some((n, k) => n !== box.children[k])) want.forEach(n => box.append(n));
}

let lock; addEventListener('pointerdown', () => stayAwake());
async function stayAwake() { if (lock || !st?.game || document.hidden) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch {} }

// ---------- connection ----------
const chip = s => document.querySelector(`.chip[data-s="${s}"]`);
let build, ws, code = (location.pathname.match(/^\/g\/([A-Za-z]{5})$/) || [])[1]?.toUpperCase(), creating = false, heard = 0, retry = 0, timer;
function connect() {
  clearTimeout(timer);
  const w = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  heard = Date.now();
  w.onopen = () => { pending = false; w.send(JSON.stringify(creating ? { t: 'hello', key, create: true } : { t: 'hello', key, code })); };
  w.onmessage = e => {
    if (w !== ws) return;
    heard = Date.now(); retry = 0; $('offline').hidden = true;
    const m = JSON.parse(e.data);
    if (m.t === 'gone') { code = null; show('gone'); w.onclose = null; w.close(); }
    if (m.t === 'note') toast(m.text);
    if (m.t === 'react' && chip(m.seat) && !document.hidden) emote(chip(m.seat), m.n);
    if (m.t === 'throw' && chip(m.seat) && chip(m.to) && !document.hidden) tomato(chip(m.seat), chip(m.to), st && m.to === st.me);
    if (m.t === 'state') {
      if (build && build !== m.build) return location.reload();   // the game was updated
      build = m.build;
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
    const fresh = o && n.game && !n.game.last && n.v !== o.v && !document.hidden;
    st = n; paint();
    if (fresh) await intro(n);
    if (!wasMine && mine()) { beep(660, .12); beep(880, .18, 'triangle', .16, 880, .12); buzz(80); shout('Your turn!', COL[st.me][st.me === 3 ? 2 : 0]); if (chip(st.me)) ring(...mid(chip(st.me)), '#fff', 120); }
  }
  busy = false; paint();
}
const mine = () => !!st?.game && st.game.phase !== 'over' && st.me >= 0 && st.me === st.game.turn;
const nm = (s, x = st) => s === x.me ? 'You' : x.seats[s]?.name || NAMES[s];

async function intro(n) {                           // all pieces drop from the sky
  mad.clear(); $('status').textContent = 'A new game begins'; shout("Los geht's!", '#ffc81e');
  n.game.seats.forEach((s, k) => { for (let i = 0; i < 4; i++) { const d = calm ? 0 : k * 130 + i * 70;
    anim(bob(s, i), [{ transform: squash(-13, .7, 1.5), easing: 'ease-in' }, { transform: squash(0, 1.6, .4), offset: .6 }, { transform: squash(-.5, .9, 1.15), offset: .8 }, { transform: squash(0, 1, 1) }], 620, { delay: d, fill: 'backwards' });
    setTimeout(() => { const [x, y] = spot(s, i, -1); puff(x, y + 6, 3); beep(200 + k * 60 + i * 30, .08, 'triangle', .14, 90); }, d + 370); } });
  await wait(calm ? 300 : 1500);
  if (!store.get('tip')) { store.set('tip', '1'); toast('Tip: tap a player to throw a tomato at them.'); }
}
async function animate(o, n) {
  const e = n.game.last; if (!e || !shownPos) return;
  $('hints').innerHTML = ''; document.querySelectorAll('.can').forEach(x => x.classList.remove('can')); document.querySelectorAll('.hop').forEach(x => x.classList.remove('hop'));
  $('roll').disabled = true;
  const you = e.seat === n.me, who = nm(e.seat, n), c = COL[e.seat][0];
  if (e.type === 'skip') { $('status').textContent = who + (you ? ' were skipped' : ' was skipped'); shout('Schnarch…'); return wait(1000); }
  if (e.type === 'roll') {
    $('status').textContent = who + (you ? ' roll…' : ' rolls…');
    await throwDie(e.val, chip(e.seat));
    const [x, y] = mid($('wrap'));
    const tail = e.out === 'none' ? ': no move possible' : e.out === 'retry' ? `: ${e.left} ${e.left === 1 ? 'try' : 'tries'} left` : e.out === 'again' ? ': roll again' : '';
    $('status').textContent = `${who} rolled a ${e.val}${tail}`;
    if (e.val === 6) { shout('SECHS!', '#ffc81e'); burst(x, y, 40, ['#ffc81e', '#fff', '#ff9a1e'], { kind: 'star', speed: 13, size: 12 }); ring(x, y, '#ffc81e', 210); quake('small'); beep(520, .3, 'square', .1, 1300); buzz([30, 30, 60]); }
    else if (e.out === 'none') { shout(any(['Pech gehabt!', 'Och nö!', 'Nix da!'])); if (o.game.tries === 2) womp(); else beep(260, .3, 'sawtooth', .08, 150); }
    await wait(e.out === 'move' ? 420 : 950);
    return dropDie();
  }
  const g = $('p' + e.seat + e.i); g.parentNode.append(g); g.dataset.m = 'happy';
  for (let p = e.from < 0 ? 0 : e.from + 1; p <= e.to; p++) {
    const slam = e.hit && p === e.to, ms = calm ? 120 : slam ? 620 : e.from < 0 ? 520 : 195;
    g.style.transitionDuration = ms * .8 + 'ms'; put(e.seat, e.i, p);
    hop(e.seat, e.i, slam ? 3.4 : e.from < 0 ? 2.4 : .75, ms);
    if (slam || e.from < 0) beep(260, ms / 1000, 'sine', .14, 900); else beep(300 + (p - e.from) * 45, .07);
    await wait(ms * .9);
    puff(...spot(e.seat, e.i, p), slam ? 14 : e.from < 0 ? 8 : 2);
    await wait(ms * .1);
  }
  g.style.transitionDuration = '';
  if (e.from < 0) { ring(...spot(e.seat, e.i, 0), c, 90); noise(.12, 400, .25); }
  if (e.hit) await kick(e, n);
  else if (e.to >= 40) { const [x, y] = spot(e.seat, e.i, e.to); burst(x, y, 26, [c, '#fff', '#ffc81e'], { kind: 'star', speed: 10, size: 10 }); ring(x, y, c, 120); shout('Zu Hause!', e.seat === 3 ? '#fff' : c); [660, 880, 1100].forEach((f, i) => beep(f, .16, 'triangle', .16, f, i * .09)); await wait(650); }
  if (e.place) {
    shout(e.place === 1 ? `${who} ${you ? 'win' : 'wins'}!` : `${who}: place ${e.place}`, '#ffc81e'); fanfare(); buzz([80, 40, 80, 40, 200]);
    if (!calm) for (let i = 0; i < 7; i++) setTimeout(() => firework(any(PARTY)), i * 260);
    if (n.game.phase === 'over') rain(5000);
    await wait(1900);
  }
}
async function kick(e, n) {                        // the whole point of the game
  const s = e.hit.seat, i = e.hit.i, v = $('p' + s + i), me = s === n.me, [x, y] = spot(e.seat, e.i, e.to), [u, w] = spot(s, i, -1);
  v.style.visibility = 'hidden'; v.style.transition = 'none'; put(s, i, -1); mad.add('' + s + i); v.dataset.m = 'angry';
  pow(x, y - 30); ring(x, y, '#fff', 190); burst(x, y, 30, [COL[s][0], '#fff', '#ffc81e'], { kind: 'star', speed: 13, size: 11 });
  noise(.5, 700, .4); beep(160, .45, 'square', .16, 45); quake(); flash(me ? '#ff2a1a' : '#fff'); buzz(me ? [200, 60, 120, 60, 300] : 70);
  const d = fly(icon(s, 'scared'), 34, 1300), far = x < innerWidth / 2 ? innerWidth * .72 : innerWidth * .28;
  anim(d, [{ transform: at2(x, y, 1, 0), easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: at2(far, innerHeight * .28, 7, 560), offset: .45 }, { transform: at2((far + u) / 2, innerHeight * .3, 4.5, 900), offset: .68, easing: 'ease-in' }, { transform: at2(u, w - 6, 1, 1440) }], 1250, { fill: 'both' });
  beep(1100, 1.2, 'sine', .11, 180);
  await wait(calm ? 200 : 1240);
  v.style.visibility = ''; v.style.transition = ''; hop(s, i, .5, 320);
  puff(u, w, 10, '#ddd'); noise(.14, 300, .3); quake('small');
  const name = me ? 'Mensch' : n.seats[s]?.name || NAMES[s];
  shout(`${name}, ärgere dich nicht!`);
  if (!calm) for (let k = 0; k < 4; k++) setTimeout(() => { puff(u - 9, w - 14, 2); puff(u + 9, w - 14, 2); }, k * 220);
  await wait(900);
}
setInterval(() => {                                // idle life: somebody hops now and then
  if (!st?.game || busy || document.hidden || calm || st.game.phase === 'over') return;
  const all = [...document.querySelectorAll('.pc:not(.can)')], p = any(all); if (p) hop(p.dataset.s, p.dataset.i, rnd(.2, .6), 420);
}, 1700);
let tt; function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('show'), 3200); }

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
  $('room').classList.toggle('pre', !g); $('wrap').style.setProperty('--glow', g && g.phase !== 'over' ? COL[g.turn][g.turn === 3 ? 2 : 0] : '#a86a3c'); podium(g);
  $('lobby').hidden = !!g; $('tray').hidden = !g;
  g ? tray(g) : lobby();
}
function chips() {                                 // names sit next to their corner of the board
  const corner = k => (k - turnBy + 4) % 4, g = st.game;   // k: 0 top left, 1 top right, 2 bottom right, 3 bottom left
  const fill = (el, seats) => {
    seats.forEach((s, i) => {
      const p = st.seats[s]; let c = el.children[i];
      if (!c) { c = document.createElement('div'); el.append(c); c.innerHTML = '<span></span><b></b><small></small>'; c.tabIndex = 0; c.setAttribute('role', 'button'); }
      if (c.dataset.s !== String(s)) { c.dataset.s = s; c.firstChild.innerHTML = icon(s); c.style.setProperty('--c', COL[s][0]); }
      c.className = 'chip' + (p ? '' : ' empty') + (p && !p.on ? ' off' : '') + (g && g.phase !== 'over' && g.turn === s ? ' on' : '');
      c.children[1].textContent = p ? p.name : 'Free';
      c.setAttribute('aria-label', p ? s === st.me ? p.name + ', you' : 'Throw a tomato at ' + p.name : 'Free seat');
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
let podiumFor = '';
function podium(g) {
  const over = g?.phase === 'over', id = over ? st.v + g.places.join() : '';
  if (id === podiumFor) return; podiumFor = id; $('podium').hidden = !over;
  if (!over) return;
  $('podium').innerHTML = [1, 0, 2, 3].filter(k => k < g.places.length).map(k => `<div class="w${k}"><span>${icon(g.places[k], k === 0 ? 'happy' : k === g.places.length - 1 ? 'angry' : 'ok')}</span><b></b><i>${k + 1}</i></div>`).join('');
  for (const d of $('podium').children) d.querySelector('b').textContent = st.seats[g.places[+d.className.slice(1)]]?.name || '';
}
const sole = g => g.phase === 'move' && new Set(g.moves.map(m => m.to)).size === 1;   // only one real choice
function tray(g) {
  const me = mine(), ok = !busy && !pending && live(), t = nm(g.turn);
  let text;
  if (g.phase === 'over') text = `${nm(g.places[0])} ${g.places[0] === st.me ? 'win' : 'wins'} the game!`;
  else if (me) text = g.phase === 'move' ? `You rolled a ${g.die}: ${sole(g) ? 'off you go' : 'tap a piece'}` : g.last?.seat === st.me && g.last.type !== 'skip' ? (g.last.out === 'retry' ? `Your turn: ${g.last.left} ${g.last.left === 1 ? 'try' : 'tries'} left` : 'A 6! Roll again') : 'Your turn';
  else text = g.phase === 'move' ? `${t} rolled a ${g.die}` : `${t} ${st.seats[g.turn]?.on ? 'is up' : 'is offline'}`;
  if (!busy) $('status').textContent = text;
  $('controls').hidden = g.phase === 'over';
  const one = me && sole(g);
  $('roll').disabled = !(ok && me && (g.phase === 'roll' || one)); $('roll').classList.toggle('go', !$('roll').disabled);
  $('roll').textContent = me ? (one ? g.moves[0].to === 0 ? 'Bring one out!' : 'Move!' : g.phase === 'move' ? 'Tap a piece' : 'Roll the dice') : 'Please wait';
  // movable pieces and where they would land
  const moves = ok && me && g.phase === 'move' ? g.moves : [];
  document.querySelectorAll('.pc').forEach(p => {
    const m = +p.dataset.s === st.me && moves.find(m => m.i === +p.dataset.i);
    p.classList.toggle('can', !!m); p.querySelector('.bob').classList.toggle('hop', !!m);
    if (m) { p.setAttribute('tabindex', 0); p.setAttribute('role', 'button'); p.setAttribute('aria-label', `Move piece ${m.i + 1}`); } else { p.removeAttribute('tabindex'); p.removeAttribute('role'); }
  });
  $('hints').innerHTML = [...new Map(moves.map(m => [m.to, m])).values()].map(m => { const [x, y] = at(st.me, m.i, m.to); return `<g class="can" data-i="${m.i}"><circle cx="${x}" cy="${y}" r=".55" fill="${COL[st.me][0]}55"/><circle class="ring" cx="${x}" cy="${y}" r=".5"/></g>`; }).join('');
  $('board').classList.toggle('pickable', moves.length > 0);
  extra(g);
  $('emo').hidden = st.me < 0;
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
$('roll').onclick = () => {
  if ($('roll').disabled || busy || pending || !mine()) return;
  const g = st.game; buzz(15);
  if (g.phase === 'move') return sole(g) && play(g.moves[0].i);
  pending = true; tx({ t: 'roll', v: st.v }); tray(g);
};
$('scene').onclick = () => $('roll').click();
function play(i) { if (pending || !mine()) return; pending = true; buzz(15); tx({ t: 'move', i, v: st.v }); tray(st.game); }
// Tapping is forgiving: the piece or landing spot nearest to the finger wins. Hold to see the path, slide to change, slide away to cancel.
let held = null;
function nearest(e) {
  const g = st?.game; if (!g || busy || pending || !mine() || g.phase !== 'move') return null;
  let best = null, dist = Infinity; const u = $('board').getBoundingClientRect().width / 11.5;
  for (const m of g.moves) for (const [p, up] of [[g.pos[st.me][m.i], .25], [m.to, 0]]) {
    const [x, y] = spot(st.me, m.i, p), d = Math.hypot(e.clientX - x, e.clientY - y + up * u) / u;
    if (d < dist) { dist = d; best = m; }
  }
  return dist < (sole(g) ? 20 : 2.2) ? best : null;
}
function hold(m) {
  if (held?.i === m?.i) return; held = m;
  document.querySelectorAll('.held').forEach(x => x.classList.remove('held')); $('path').innerHTML = '';
  if (!m) return;
  $('p' + st.me + m.i).classList.add('held'); buzz(8); beep(500, .04, 'triangle', .08);
  const from = st.game.pos[st.me][m.i]; let h = '';
  for (let p = Math.max(from + 1, 0); p <= m.to; p++) { const [x, y] = at(st.me, m.i, p); h += `<circle cx="${x}" cy="${y}" r="${p === m.to ? .5 : .2}" fill="${COL[st.me][0]}" stroke="${INK}" stroke-width=".06"/>`; }
  $('path').innerHTML = h;
}
$('board').addEventListener('pointerdown', e => { const m = nearest(e); if (m) { try { $('board').setPointerCapture(e.pointerId); } catch {} hold(m); } });
$('board').addEventListener('pointermove', e => { if (held) { const m = nearest(e); if (m) hold(m); } });
$('board').addEventListener('pointerup', e => { const m = held && nearest(e); hold(null); if (m) play(m.i); });
$('board').addEventListener('pointercancel', () => hold(null));
$('board').addEventListener('keydown', e => { const p = e.target.closest?.('.pc.can'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); play(+p.dataset.i); } });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
let lastThrow = 0;
const throwAt = e => { const c = e.target.closest('.chip'); if (!c || !st?.game || st.me < 0 || +c.dataset.s === st.me || !st.seats[c.dataset.s] || Date.now() - lastThrow < 450) return; lastThrow = Date.now(); tx({ t: 'throw', to: +c.dataset.s }); };
for (const id of ['top', 'bottom']) { $(id).onclick = throwAt; $(id).onkeydown = e => { if (e.key === 'Enter') throwAt(e); }; }
$('extra').onclick = e => { const b = e.target.closest('button'); if (b) tx({ t: b.dataset.a, seat: +b.dataset.s, v: st.v }); };
$('react').innerHTML = EMOTES.map((e, i) => `<button data-n="${i}" aria-label="${e.name}">${e.svg}</button>`).join('');
$('emo').innerHTML = EMOTES[1].svg;
const openEmotes = on => { $('react').hidden = !on; $('emo').setAttribute('aria-expanded', on); };
$('emo').onclick = () => openEmotes($('react').hidden);
document.addEventListener('pointerdown', e => { if (!$('react').hidden && !e.target.closest('#react,#emo')) openEmotes(false); });
let lastEmote = 0;
$('react').onclick = e => { const b = e.target.closest('button'); if (!b || Date.now() - lastEmote < 300) return; lastEmote = Date.now(); buzz(10); tx({ t: 'react', n: +b.dataset.n }); };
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
$('create').onclick = create;
$('again').onclick = () => { location.href = '/'; };
$('resume').onclick = () => { location.href = '/g/' + store.get('last'); };

$('art').innerHTML = `<svg viewBox="-2.1 -1.5 4.2 2.5" aria-hidden="true"><ellipse cy=".62" rx="2" ry=".36" fill="#0003"/>${[[3, -1.25, .1, 1.5], [1, 1.25, .1, 1.5], [0, -.55, .3, 1.9], [2, .55, .3, 1.9]].map(([c, x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="dance" style="animation-delay:${-c * .23}s">${pawn(c, mood(c, ['ok', 'happy', 'angry', 'scared'][c]))}</g></g>`).join('')}</svg>`;
if (code) { $('offline').hidden = false; connect(); }
else { show('home'); const l = store.get('last'); if (/^[A-Z]{5}$/.test(l || '')) { $('resume').hidden = false; $('resume').textContent = 'Back to game ' + l; } }
