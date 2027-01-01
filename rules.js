// Mensch ärgere dich nicht – pure rules, no I/O.
// A piece's position: -1 = home (B), 0..39 = steps walked from its own start (A), 40..43 = goal (a-d).
const abs = (seat, p) => (seat * 10 + p) % 40;

function newGame(seats, first) {
  return { phase: 'roll', seats, turn: first, die: 0, tries: 0, moves: [], places: [], last: null,
    pos: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]) };
}

function legal(s, seat, d) {
  const mine = s.pos[seat], hasHome = mine.includes(-1);
  // A 6 must bring a new piece out, unless one of your own still stands on the start field.
  if (d === 6 && hasHome && !mine.includes(0)) return mine.flatMap((p, i) => p < 0 ? [{ i, to: 0 }] : []);
  const out = [];
  mine.forEach((p, i) => {
    if (p < 0) return;
    const to = p + d;
    if (to > 43 || mine.includes(to)) return;                         // exact count; never onto your own
    for (let q = Math.max(p + 1, 40); q < to; q++) if (mine.includes(q)) return; // no jumping in the goal
    out.push({ i, to });
  });
  // The start field must be cleared first while pieces are still waiting at home.
  const clear = hasHome && out.find(m => mine[m.i] === 0);
  return clear ? [clear] : out;
}

// Three tries: nobody on the track and goal pieces (if any) already as far in as they go.
function stuck(s, seat) {
  const goal = s.pos[seat].filter(p => p >= 40).sort();
  return !s.pos[seat].some(p => p >= 0 && p < 40) && goal.every((p, k) => p === 44 - goal.length + k);
}

function next(s) {
  s.die = 0; s.tries = 0; s.moves = []; s.phase = 'roll';
  do s.turn = (s.turn + 1) % 4; while (!s.seats.includes(s.turn) || s.places.includes(s.turn));
}

function roll(s, d) {
  const seat = s.turn, threeTries = stuck(s, seat), moves = legal(s, seat, d);
  s.last = { type: 'roll', seat, val: d };
  if (moves.length) { s.phase = 'move'; s.die = d; s.moves = moves; s.last.out = 'move'; }
  else if (d === 6) { s.tries = 0; s.last.out = 'again'; }
  else if (threeTries && s.tries < 2) { s.tries++; s.last.out = 'retry'; s.last.left = 3 - s.tries; }
  else { s.last.out = 'none'; next(s); }
}

function move(s, i) {
  const m = s.moves.find(m => m.i === i);
  if (!m) return false;
  const seat = s.turn, from = s.pos[seat][i];
  let hit = null;
  if (m.to < 40) for (const o of s.seats) if (o !== seat) s.pos[o].forEach((p, j) => {
    if (p >= 0 && p < 40 && abs(o, p) === abs(seat, m.to)) { s.pos[o][j] = -1; hit = { seat: o, i: j }; }
  });
  s.pos[seat][i] = m.to;
  s.last = { type: 'move', seat, i, from, to: m.to, hit };
  s.moves = [];
  const six = s.die === 6;
  if (s.pos[seat].every(p => p >= 40)) {
    s.places.push(seat); s.last.place = s.places.length;
    const left = s.seats.filter(x => !s.places.includes(x));
    if (left.length <= 1) { s.places.push(...left); s.phase = 'over'; s.die = 0; } else next(s);
  } else if (six) { s.phase = 'roll'; s.die = 0; s.tries = 0; }
  else next(s);
  return true;
}
module.exports = { newGame, legal, stuck, next, roll, move, abs };
