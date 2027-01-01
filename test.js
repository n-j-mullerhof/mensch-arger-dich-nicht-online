const R = require('./rules'), A = require('assert');
const g = (pos, turn = 0) => Object.assign(R.newGame([0, 1, 2, 3], turn), pos && { pos: [pos, [-1,-1,-1,-1], [-1,-1,-1,-1], [-1,-1,-1,-1]] });
let s = g(); R.roll(s, 3); A.equal(s.turn, 0); R.roll(s, 2); A.equal(s.turn, 0); R.roll(s, 5); A.equal(s.turn, 1); // three tries
s = g(); R.roll(s, 2); R.roll(s, 6); A.equal(s.moves.length, 4); R.move(s, 2); A.equal(s.pos[0][2], 0); A.equal(s.turn, 0); A.equal(s.phase, 'roll');
R.roll(s, 4); A.deepEqual(s.moves, [{ i: 2, to: 4 }]); R.move(s, 2); A.equal(s.turn, 1);
A.deepEqual(R.legal(g([0, 10, -1, -1]), 0, 3), [{ i: 0, to: 3 }]);                 // must clear start
A.deepEqual(R.legal(g([0, 6, -1, -1]), 0, 6), [{ i: 1, to: 12 }]);                 // start blocked by own piece
A.deepEqual(R.legal(g([5, 10, -1, -1]), 0, 6).map(m => m.to), [0, 0]);             // 6 must bring out
A.equal(R.legal(g([0, 10, 20, 30]), 0, 3).length, 4);                              // nobody home: free choice
A.deepEqual(R.legal(g([39, 41, 5, 6]), 0, 3).map(m => m.i), [2, 3]);               // no jumping in goal
A.deepEqual(R.legal(g([38, 43, 42, 41]), 0, 3), []);                               // exact count, blocked
A.equal(R.stuck(g([43, -1, -1, -1]), 0), true); A.equal(R.stuck(g([41, -1, -1, -1]), 0), false); A.equal(R.stuck(g([43, 42, -1, -1]), 0), true);
s = g([5, -1, -1, -1]); s.pos[1][0] = 38; R.roll(s, 3); R.move(s, 0); A.equal(s.pos[1][0], -1); A.deepEqual(s.last.hit, { seat: 1, i: 0 }); // 10+38=48→8
s = g([40, -1, -1, -1]); s.pos[1][0] = 31; R.roll(s, 1); R.move(s, 0); A.equal(s.pos[1][0], 31);   // goal is safe
let turns = 0;
for (let n = 0; n < 3000; n++) {
  const k = [[0,1,2,3],[0,2],[1,2,3]][n % 3]; s = R.newGame(k, k[0]); let c = 0;
  while (s.phase !== 'over') {
    A(++c < 20000);
    if (s.phase === 'roll') R.roll(s, 1 + Math.floor(Math.random() * 6)); else A(R.move(s, s.moves[Math.floor(Math.random() * s.moves.length)].i));
    const seen = new Set();
    for (const o of k) { const own = s.pos[o].filter(p => p >= 0); A.equal(new Set(own).size, own.length);
      for (const p of own) if (p < 40) { const a = R.abs(o, p); A(!seen.has(a)); seen.add(a); } }
  }
  A.deepEqual([...s.places].sort(), k); turns += c;
}
console.log('rules ok, 3000 games, avg actions', Math.round(turns / 3000));
