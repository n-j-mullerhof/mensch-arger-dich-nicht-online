'use strict';
// Looks and noise: pawns, emotes, particles, sounds. Knows nothing about the rules.
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
// Some phones ask for less motion (an accessibility setting, on some Androids also battery saver). Respect it, but let the player decide.
const lessMotion = matchMedia('(prefers-reduced-motion:reduce)').matches, calm = lessMotion && store.get('motion') !== '1';
document.documentElement.classList.toggle('calm', calm);
for (const b of document.querySelectorAll('.motion')) {
  b.hidden = !lessMotion || (!calm && b.parentNode.id !== 'home');
  b.textContent = calm ? 'Animations are off. Turn them on' : 'Turn animations off';
  b.onclick = () => { store.set('motion', calm ? '1' : '0'); location.reload(); };
}
const rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
const INK = '#1f1512';
const COL = [['#ffc400', '#b57a00', '#ffe894'], ['#1e9e4a', '#0c6029', '#7ddc9b'], ['#e0262f', '#8a0e16', '#ff9a96'], ['#3a3a40', '#121215', '#9a9aa6']];
const TINT = ['#fff0a8', '#bdebc9', '#ffc9c4', '#cfcfd6'];

// ---------- pawns with moods ----------
const MOODS = {
  ok: k => eyes(.085, .04) + `<path d="M-.07-.3Q0-.25 .07-.3" fill="none" stroke="${k}" stroke-width=".035" stroke-linecap="round"/>`,
  scared: k => eyes(.11, .03) + `<ellipse cy="-.28" rx=".05" ry=".055" fill="${k}"/><path d="M.27-.68Q.36-.53 .27-.52 .18-.53 .27-.68Z" fill="#5db8ff" stroke="#fff" stroke-width=".02"/>`,
  happy: k => `<path d="M-.16-.43q.06-.09 .12 0M.04-.43q.06-.09 .12 0" fill="none" stroke="${k}" stroke-width=".045" stroke-linecap="round"/><path d="M-.1-.35H.1Q.07-.22 0-.22-.07-.22-.1-.35Z" fill="${k}"/>`,
  angry: k => eyes(.085, .045) + `<path d="M-.21-.58L-.03-.5M.21-.58L.03-.5" stroke="${k}" stroke-width=".06" stroke-linecap="round"/><path d="M-.08-.27Q0-.34 .08-.27" fill="none" stroke="${k}" stroke-width=".04" stroke-linecap="round"/>`,
};
function eyes(r, p) { return [-.1, .1].map(x => `<circle cx="${x}" cy="-.45" r="${r}" fill="#fff" stroke="${INK}" stroke-width=".02"/><circle cx="${x}" cy="-.44" r="${p}" fill="${INK}"/>`).join(''); }
const pawn = (c, face) => `<ellipse cx="0" cy=".3" rx=".37" ry=".13" fill="#0004"/><path d="M-.33.25C-.33.1-.13 0-.1-.3H.1C.13 0 .33.1.33.25A.33.12 0 0 1-.33.25Z" fill="${COL[c][0]}" stroke="${COL[c][1]}" stroke-width=".05"/><path d="M.04-.25C.06 0 .22.12.25.27.2.35.1.36.04.36Z" fill="${COL[c][1]}" opacity=".45"/><circle cy="-.43" r=".26" fill="${COL[c][0]}" stroke="${COL[c][1]}" stroke-width=".05"/><path d="M-.15-.58Q-.08-.66 .02-.65" fill="none" stroke="${COL[c][2]}" stroke-width=".05" stroke-linecap="round"/>${face}`;
const mood = (c, m) => MOODS[m](c === 3 ? '#fff' : INK);
const icon = (c, m = 'ok') => `<svg viewBox="-.45 -.76 .9 1.22" aria-hidden="true">${pawn(c, mood(c, m))}</svg>`;

// ---------- emotes ----------
const face = (bg, inner) => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="${bg}" stroke="${INK}" stroke-width="1.5"/><g fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
const EMOTES = [
  { name: 'Angry', word: 'GRRR!', svg: face('#ff5a3c', '<path d="M8 12l9 5M32 12l-9 5M13 30q7-8 14 0"/><path d="M14 20v1M26 20v1"/>'), fx: (x, y) => { puff(x - 60, y - 30, 7); puff(x + 60, y - 30, 7); quake('small'); }, snd: () => { beep(130, .5, 'sawtooth', .16, 60); noise(.35, 500, .15); } },
  { name: 'Laughing', word: 'HAHAHA!', svg: face('#ffc81e', '<path d="M9 17q4-6 7 0M24 17q4-6 7 0"/><path d="M10 22h20q-1 12-10 12T10 22z" fill="#1f1512"/><path d="M15 31q5-4 10 0" stroke="#ff5a5a"/>'), fx: (x, y) => burst(x, y, 14, ['#5db8ff', '#fff'], { up: 5 }), snd: () => [0, 1, 2, 3, 4].forEach(i => beep(520 - i * 35, .1, 'square', .07, 400 - i * 30, i * .13)) },
  { name: 'Crying', word: 'BUHUU!', svg: face('#8fc7ff', '<path d="M11 16l5 2M29 16l-5 2"/><ellipse cx="20" cy="29" rx="6" ry="5" fill="#1f1512"/><path d="M12 21v11M28 21v11" stroke="#1663c7" stroke-width="4"/>'), fx: (x, y) => { for (let i = 0; i < 5; i++) setTimeout(() => { burst(x - 28, y, 7, ['#5db8ff', '#bfe3ff'], { up: 7, side: -3 }); burst(x + 28, y, 7, ['#5db8ff', '#bfe3ff'], { up: 7, side: 3 }); }, i * 160); }, snd: () => { beep(620, .35, 'sine', .15, 380); beep(560, .5, 'sine', .15, 280, .38); } },
  { name: 'Cheeky', word: 'ÄTSCH!', svg: face('#9fdc6a', '<path d="M10 16h6M28 14v3M10 23h20"/><path d="M18 24v7q5 6 9 0v-7z" fill="#e0262f"/>'), fx: (x, y) => burst(x, y, 12, ['#9fdc6a', '#e0262f']), snd: () => { beep(300, .18, 'sawtooth', .1, 420); beep(420, .35, 'sawtooth', .1, 200, .2); } },
  { name: 'Shocked', word: 'WAS?!', svg: face('#ffd9a0', '<circle cx="13" cy="16" r="5" fill="#fff"/><circle cx="27" cy="16" r="5" fill="#fff"/><path d="M13 16v.1M27 16v.1"/><ellipse cx="20" cy="29" rx="4" ry="6" fill="#1f1512"/>'), fx: (x, y) => ring(x, y, '#fff', 130), snd: () => beep(300, .35, 'triangle', .2, 1300) },
  { name: 'Hurry up', word: 'SCHNARCH…', svg: face('#c9b6ff', '<path d="M9 18q4 4 7 0M24 18q4 4 7 0"/><circle cx="20" cy="28" r="3.5" fill="#1f1512"/>'), fx: (x, y) => { for (let i = 0; i < 5; i++) setTimeout(() => letter(x + 40, y - 40, 'Z'), i * 220); }, snd: () => { noise(.6, 260, .2); noise(.5, 700, .1, .7); } },
  { name: 'Party', word: 'JUHU!', svg: face('#ff8fd0', '<path d="M9 18q4-6 7 0M24 18q4-6 7 0M12 25q8 10 16 0"/><path d="M13 5L20-3l7 8z" fill="#ffc81e" stroke-width="1.5"/>').replace('0 0 40 40', '-2 -5 44 45'), fx: (x, y) => confetti(x, y, 50), snd: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .16, 'square', .07, f, i * .08)) },
  { name: 'Revenge', word: 'RACHE!', svg: face('#a74be0', '<path d="M9 13l8 4M31 13l-8 4"/><path d="M14 20v1M26 20v1"/><path d="M10 25q10 10 20 0z" fill="#fff" stroke-width="2"/><path d="M7 8L4-2l9 5zM33 8l3-10-9 5z" fill="#e0262f" stroke-width="1.5"/>').replace('0 0 40 40', '-2 -5 44 45'), fx: (x, y) => burst(x, y + 40, 34, ['#ff5a1e', '#ffc81e', '#e0262f'], { up: 9, size: 9 }), snd: () => [0, 1, 2].forEach(i => beep(200 - i * 30, .2, 'sawtooth', .13, 120 - i * 15, i * .22)) },
];

// ---------- particles ----------
const cv = $('fx'), cx = cv.getContext('2d');
let bits = [], running = false, last = 0, most = 420, slow = 0;
function size() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', size); size();
function add(b) { if (calm || document.hidden) return; if (bits.length < most) bits.push({ t: 0, rot: rnd(0, 6), spin: rnd(-.25, .25), g: .28, drag: .985, ...b }); if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function tick(now) {
  slow = now - last > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 12) { most = Math.max(120, most * .7); slow = 0; }   // fewer particles on slower phones
  const k = Math.max(0, Math.min((now - last) / 16.7, 3)); last = now;   // the first frame can be stamped before add()
  cx.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter(b => (b.t += k) < b.life && b.y < innerHeight + 40);
  for (const b of bits) {
    b.vx *= b.drag ** k; b.vy = b.vy * b.drag ** k + b.g * k; b.x += b.vx * k; b.y += b.vy * k; b.rot += b.spin * k;
    const left = 1 - b.t / b.life;
    cx.globalAlpha = Math.min(1, left * 2) * (b.a || 1); cx.fillStyle = cx.strokeStyle = b.c;
    if (b.kind === 'ring') { cx.lineWidth = 12 * left; cx.beginPath(); cx.arc(b.x, b.y, b.r * (1 - left ** 3), 0, 7); cx.stroke(); continue; }
    if (b.kind === 'puff') { cx.beginPath(); cx.arc(b.x, b.y, b.r * (1.6 - left), 0, 7); cx.fill(); continue; }
    if (b.kind === 'dot') { cx.beginPath(); cx.arc(b.x, b.y, b.r * (.3 + left * .7), 0, 7); cx.fill(); continue; }
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.kind === 'text' ? Math.sin(b.t / 9) * .3 : b.rot);
    if (b.kind === 'text') { cx.font = `${b.r}px Title,sans-serif`; cx.lineWidth = 6; cx.strokeStyle = INK; cx.strokeText(b.s, 0, 0); cx.fillText(b.s, 0, 0); }
    else if (b.kind === 'star') { cx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? b.r * .45 : b.r, a = i * Math.PI / 5; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cx.closePath(); cx.fill(); }
    else { cx.scale(1, Math.cos(b.t / 5 + b.rot)); cx.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2); }
    cx.restore();
  }
  cx.globalAlpha = 1;
  if (bits.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
}
const PARTY = ['#ffc400', '#1e9e4a', '#e0262f', '#3aa0ff', '#ff8fd0', '#fff'];
function burst(x, y, n, colors, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(2, o.speed || 8); add({ kind: o.kind || 'dot', x, y, vx: Math.cos(a) * v + (o.side || 0), vy: Math.sin(a) * v - (o.up || 2), r: rnd(.5, 1) * (o.size || 7), c: any(colors), life: rnd(30, 60) }); } }
function confetti(x, y, n) { for (let i = 0; i < n; i++) add({ kind: 'paper', x, y, vx: rnd(-9, 9), vy: rnd(-15, -3), r: rnd(4, 8), c: any(PARTY), life: rnd(90, 170), drag: .97, g: .22 }); }
function rain(ms) { const end = Date.now() + ms, go = () => { for (let i = 0; i < 7; i++) add({ kind: 'paper', x: rnd(0, innerWidth), y: -20, vx: rnd(-1, 1), vy: rnd(2, 5), r: rnd(4, 8), c: any(PARTY), life: 260, g: .03 }); if (Date.now() < end && !calm) setTimeout(go, 70); }; go(); }
function firework(c) { const x = rnd(innerWidth * .15, innerWidth * .85), y = rnd(innerHeight * .12, innerHeight * .5); burst(x, y, 34, [c, '#fff', '#ffc81e'], { speed: 11, kind: 'star', size: 9 }); ring(x, y, c, 110); noise(.3, 900, .13); beep(rnd(700, 1100), .25, 'triangle', .08, 200); }
function puff(x, y, n, c = '#fff') { for (let i = 0; i < n; i++) add({ kind: 'puff', x: x + rnd(-8, 8), y, vx: rnd(-1.8, 1.8), vy: rnd(-2, -.3), r: rnd(6, 13), c, a: .55, g: -.02, life: rnd(22, 42) }); }
function ring(x, y, c, r) { add({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, r, c, life: 28 }); }
function letter(x, y, s) { add({ kind: 'text', s, x, y, vx: rnd(.4, 1.6), vy: -2.4, g: 0, r: rnd(26, 46), c: '#fff', life: 75 }); }

// ---------- moving page elements ----------
const anim = (el, frames, duration, o = {}) => el.animate(frames, { duration: calm ? 1 : duration, easing: 'ease-out', fill: 'none', ...o });
function fly(html, w, life) { const d = document.createElement('div'); d.className = 'fly'; d.style.width = w + 'px'; d.innerHTML = html; if ($('air').children.length > 16) $('air').firstChild.remove(); $('air').append(d); setTimeout(() => d.remove(), life); return d; }
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function quake(how = 'big') { if (!calm) { const k = how === 'big' ? 1 : .4; anim($('room'), [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ transform: `translate(${(i % 2 ? 13 : -13) * k * (1 - i / 8)}px,${(i % 3 - 1) * 11 * k * (1 - i / 8)}px) rotate(${(i % 2 ? 1.6 : -1.6) * k * (1 - i / 8)}deg)` })).concat({ transform: 'none' }), 520); } }
function flash(c) { const f = $('flash'); f.style.background = c; anim(f, [{ opacity: .85 }, { opacity: 0 }], 480); }
let shoutTimer;
function shout(t, c = '#fff') { const s = document.createElement('span'); s.textContent = t; s.style.color = c; $('shout').replaceChildren(s); clearTimeout(shoutTimer); shoutTimer = setTimeout(() => s.remove(), 1700); }
function pow(x, y) {
  const pts = Array.from({ length: 28 }, (_, i) => { const a = i * Math.PI / 14, r = i % 2 ? 62 : rnd(84, 99); return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r * .8].map(Math.round).join(); }).join(' ');
  const w = any(['ZACK!', 'BUMM!', 'RUMMS!', 'TSCHÜSS!', 'AUTSCH!', 'RAUS!']);
  const d = fly(`<svg viewBox="0 10 200 180"><polygon points="${pts}" fill="#ffc81e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><text x="100" y="114" text-anchor="middle" font-family="Title" font-size="${w.length > 6 ? 27 : 36}" fill="#e0262f" stroke="${INK}" stroke-width="5" paint-order="stroke">${w}</text></svg>`, 210, 1000);
  const X = Math.max(105, Math.min(innerWidth - 105, x));
  anim(d, [{ transform: at2(X, y, 0, -50) }, { transform: at2(X, y, 1.35, 12), offset: .18 }, { transform: at2(X, y, 1, -6), offset: .3 }, { transform: at2(X, y, 1.05, -4), opacity: 1, offset: .8 }, { transform: at2(X, y, 1.5, 6), opacity: 0 }], 980, { fill: 'both' });
}
const at2 = (x, y, s = 1, r = 0) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s}) rotate(${r}deg)`;
function emote(from, n) {
  const e = EMOTES[n]; if (!e) return;
  const [x, y] = mid(from), b = $('wrap').getBoundingClientRect(), X = b.left + b.width * rnd(.25, .75), Y = b.top + b.height * rnd(.25, .7);
  const d = fly(`<div class="e e${n}">${e.svg}</div><b>${e.word}</b>`, 138, 2100);
  anim(d, [{ transform: at2(x, y, .1, 0), easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: at2(X, Y, 1.45, -14), offset: .2 }, { transform: at2(X, Y, 1, 6), offset: .3 }, { transform: at2(X, Y - 12, 1.1, -4), opacity: 1, offset: .84 }, { transform: at2(X, Y - 70, 1.8, 0), opacity: 0 }], 2080, { fill: 'both' });
  e.snd(); setTimeout(() => e.fx(X, Y), calm ? 0 : 420);
  anim(from, [{ transform: 'none' }, { transform: 'scale(1.18) rotate(-4deg)' }, { transform: 'none' }], 350);
}
const TOMATO = `<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="15" fill="#e8302a" stroke="#8a0e16" stroke-width="2"/><ellipse cx="14" cy="16" rx="4" ry="3" fill="#ff9a8a"/><path d="M20 9l-8 1 5 3-2 5 5-4 5 4-2-5 5-3z" fill="#2c8c3c"/></svg>`;
const SPLAT = `<svg viewBox="0 0 120 130"><g fill="#e8302a"><path d="M60 12c12 0 9 16 21 15s17-7 22 2-9 15-8 25 19 11 16 22-19 2-26 11-2 27-13 27-8-19-19-20-20 15-29 7 5-18 1-28S6 62 9 50s20-1 26-10 12-28 25-28z"/><rect x="36" y="80" width="9" height="42" rx="4.5"/><rect x="72" y="84" width="7" height="34" rx="3.5"/><circle cx="14" cy="20" r="6"/><circle cx="108" cy="104" r="7"/></g><g fill="#ffd9a0"><circle cx="48" cy="50" r="3"/><circle cx="68" cy="62" r="3"/><circle cx="58" cy="76" r="3"/><circle cx="76" cy="44" r="3"/></g></svg>`;
function tomato(from, to, me) {
  const [x, y] = mid(from), [u, v] = mid(to), d = fly(TOMATO, 54, 620), up = Math.min(y, v) - 130;
  anim(d, [{ transform: at2(x, y, .4, 0) }, { transform: at2((x + u) / 2, up, 2.3, 420), easing: 'ease-in' }, { transform: at2(u, v, .9, 900) }], 560, { fill: 'both' });
  beep(300, .5, 'sine', .12, 900);
  setTimeout(() => {
    const big = me && !calm, X = big ? innerWidth / 2 : u, Y = big ? innerHeight * .4 : v, s = fly(SPLAT, big ? Math.min(innerWidth * .95, 460) : 92, big ? 1900 : 1500);
    anim(s, [{ transform: at2(X, Y, .1) }, { transform: at2(X, Y, 1.15), offset: .08 }, { transform: at2(X, Y, 1), opacity: 1, offset: .4 }, { transform: at2(X, Y + (big ? 190 : 24), 1), opacity: 0 }], big ? 1880 : 1480, { fill: 'both' });
    burst(u, v, 24, ['#e8302a', '#ff7a5a', '#2c8c3c'], { up: 4 }); noise(.22, 420, .32); beep(190, .2, 'sine', .2, 60);
    if (me) { quake(); buzz([60, 40, 90]); } else quake('small');
  }, calm ? 0 : 560);
}

// ---------- dice ----------
const PIPS = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
const SIDE = ['', '', 'rotateY(90deg)', 'rotateX(90deg)', 'rotateX(-90deg)', 'rotateY(-90deg)', 'rotateY(180deg)'];
const SHOW = [0, [0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]];
for (const d of document.querySelectorAll('.die')) d.innerHTML = [1, 2, 3, 4, 5, 6].map(n => `<i style="transform:${SIDE[n]} translateZ(${d.dataset.half}px)">${PIPS[n].map(c => `<u style="grid-area:${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}"></u>`).join('')}</i>`).join('');
let spins = 0;
const turnTo = n => `rotateX(${SHOW[n][0] + spins * 720}deg) rotateY(${SHOW[n][1] + spins * 1080}deg)`;
function showDie(n, spin) { if (spin) spins++; for (const d of document.querySelectorAll('.die')) d.style.transform = turnTo(n); }
showDie(6);
async function throwDie(n, from) {                 // flies in from the player's corner and bounces across the board
  const box = $('throw'), [x, y] = mid(from), [u, v] = mid($('wrap')), X = x - u, Y = y - v;
  box.hidden = false; void box.offsetWidth; showDie(n, true);
  const f = (a, b, s, offset, easing) => ({ transform: `translate(${a}px,${b}px) scale(${s})`, offset, easing });
  anim(box, [f(X, Y, .3, 0, 'ease-out'), f(X * .45, Y * .45 - 70, 1.7, .26, 'ease-in'), f(X * .2, Y * .2, 1, .46, 'ease-out'), f(X * .1, Y * .1 - 62, 1.25, .61, 'ease-in'), f(0, 0, 1, .76, 'ease-out'), f(0, -18, 1.06, .88, 'ease-in'), f(0, 0, 1, 1)], 1000);
  for (const [t, p] of [[460, .2], [760, 0], [1000, 0]]) setTimeout(() => { puff(u + X * p, v + Y * p + 46, 5); noise(.09, 300, .3); beep(150, .09, 'square', .1, 70); buzz(12); }, calm ? 0 : t);
  await wait(calm ? 300 : 1040);
}
function dropDie() { const b = $('throw'); if (b.hidden) return; anim(b, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], 200); setTimeout(() => b.hidden = true, calm ? 0 : 190); }

// ---------- sound ----------
let ac, muted = store.get('muted') === '1', hiss;
addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} });
const canPlay = () => !muted && ac && ac.state === 'running' && !document.hidden;
function beep(f, d = .09, type = 'triangle', v = .16, to = f, when = 0) {
  if (!canPlay()) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function noise(d, freq, v = .2, when = 0) {
  if (!canPlay()) return;
  if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + when, s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = hiss; l.type = 'lowpass'; l.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(l).connect(g).connect(ac.destination); s.start(t); s.stop(t + d);
}
const fanfare = () => [523, 523, 523, 698, 880, 784, 1047].forEach((f, i) => beep(f, .24, 'square', .08, f, i * .13));
const womp = () => [330, 311, 294, 262].forEach((f, i) => beep(f, i === 3 ? .7 : .22, 'sawtooth', .1, i === 3 ? 215 : f, i * .24));
const buzz = p => { if (!muted) try { navigator.vibrate?.(p); } catch {} };
function soundIcon() { $('sound').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#fff"/>${muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9q2 3 0 6M20 6q4 6 0 12"/>'}</svg>`; }
$('sound').onclick = () => { muted = !muted; store.set('muted', muted ? '1' : '0'); soundIcon(); };
soundIcon();
