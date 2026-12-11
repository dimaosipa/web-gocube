// node test.mjs — model, every alg in algs.js, case coverage, planner end-to-end, tracker, GoCube parser
import assert from 'node:assert/strict';
import * as C from './cube.js';
import { F2L, OLL, PLL } from './algs.js';

const { apply, same, SOLVED, YELLOW_TOP: Y } = C;
const AUF = ['', 'U', "U'", 'U2'];
const inverseTurns = ts => ts.slice().reverse().map(m => ({ letter: m.letter, amt: (4 - m.amt) % 4 }));
const setup = alg => apply(SOLVED, inverseTurns(C.turnsOf(alg, Y))); // the case this alg solves
const D = a => [{ letter: 'D', amt: a }];                              // your U when holding yellow on top

// ---- model ---------------------------------------------------------------------------------
assert.equal(C.FRAMES.length, 24);
assert.equal(Y, 'DLFURB');
assert.ok(same(apply(SOLVED, "R U R' U' ".repeat(6)), SOLVED));
assert.ok(!same(apply(SOLVED, "R U R' U'"), SOLVED));
const s0 = apply(SOLVED, C.scramble(25));
for (const frame of C.FRAMES) for (const alg of ["R U' F2 D L' B", "r U R' U' r' F R F'", "M2 U M U2 M' U M2", "x R2 D2 R U R' D2 R U' R x'", "y' d R' u2 E S' f b' l z2 Rw'"]) {
  const steps = C.compile(alg, frame); // doing alg to what you see == doing its cube-frame turns, then looking again
  assert.ok(same(C.view(apply(s0, steps.flatMap(s => s.turns)), steps.at(-1).frame), apply(C.view(s0, frame), alg)), `${frame} ${alg}`);
}

// all states reachable from solved with gens (held yellow on top), one per keyOf
function reach(gens, keyOf) {
  const seen = new Map([[keyOf(SOLVED), SOLVED]]);
  for (const s of seen.values()) for (const g of gens) {
    const t = apply(s, C.turnsOf(g, Y)), k = keyOf(t);
    if (!seen.has(k)) seen.set(k, t);
  }
  return [...seen.values()];
}
const LLS = [24, 25, 26, 15, 16, 17, 51, 52, 53, 42, 43, 44, 27, 28, 29, 30, 31, 32, 33, 34, 35]; // last-layer stickers
const upToAUF = f => s => Math.min(...[0, 1, 2, 3].map(a => f(apply(s, D(a)))));
const code = (s, f) => parseInt(LLS.map(i => f(s[i])).join(''), 36);

// ---- F2L: target = front-right slot when held yellow top, green front = cube pair F/L ----------
const others = C.PAIRS.filter(p => p !== 'LF');
const keepF2L = t => C.crossOk(t) && others.every(p => C.pairOk(t, p));
const f2lKey = s => { const c = C.where(s, 'FLU'), e = C.where(s, 'FL'); return c.find(i => s[i] === 'U') * 64 + e.find(i => s[i] === 'F'); };
for (const c of F2L) {
  const s = setup(c.alg);
  assert.ok(keepF2L(s) && !C.pairOk(s, 'LF'), `F2L ${c.n} disturbs more than its slot: ${c.alg}`);
}
assert.equal(new Set(F2L.map(c => upToAUF(f2lKey)(setup(c.alg)))).size, 41, 'F2L algs should be 41 distinct cases');
const f2lStates = reach(['U', "R U R'", "R U' R'", "F' U F", "F' U' F", "R U R' U'", "R' F R F'"], f2lKey);
assert.equal(f2lStates.length, 150);
for (const s of f2lStates) assert.ok(C.pairOk(s, 'LF') || C.search(s, Y, F2L, t => keepF2L(t) && C.pairOk(t, 'LF')), 'uncovered F2L case');

// ---- OLL --------------------------------------------------------------------------------------
const ollKey = s => code(s, c => +(c === 'D'));
for (const c of OLL) { const s = setup(c.alg); assert.ok(C.f2lOk(s) && !C.ollOk(s), `OLL ${c.n}: ${c.alg}`); }
assert.equal(new Set(OLL.map(c => upToAUF(ollKey)(setup(c.alg)))).size, 57, 'OLL algs should be 57 distinct cases');
const ollStates = reach(['U', "R U R' U R U2 R'", "F R U R' U' F'"], ollKey);
assert.equal(ollStates.length, 216);
const EOS = [{ alg: "F R U R' U' F'" }, { alg: "f R U R' U' f'" }, { alg: "F R U R' U' F' f R U R' U' f'" }];
for (const s of ollStates) {
  if (C.ollOk(s)) continue;
  assert.ok(C.search(s, Y, OLL, t => C.f2lOk(t) && C.ollOk(t)), 'uncovered OLL case');
  const t = C.eoOk(s) ? s : apply(s, C.turnsOf(C.search(s, Y, EOS, u => C.f2lOk(u) && C.eoOk(u)).alg, Y));
  assert.ok(C.ollOk(t) || C.search(t, Y, OLL.filter(c => c.n >= 21 && c.n <= 27), u => C.f2lOk(u) && C.ollOk(u)), '2-look OLL gap');
}

// ---- PLL --------------------------------------------------------------------------------------
const moved = s => new Set([0, 1, 2, 3].map(a => { // [corners, edges] out of place, for each final U turn
  const t = apply(s, D(a));
  return [3, 2].map(len => C.PIECES.filter(p => p.length === len && !p.every(i => t[i] === SOLVED[i])).length).join();
}));
const SHAPE = { A: '3,0', E: '4,0', H: '0,4', Z: '0,4', U: '0,3', G: '3,3' };
for (const c of PLL) {
  const s = setup(c.alg);
  assert.ok(C.ollOk(s) && C.f2lOk(s) && !C.solved(s), `PLL ${c.name}: ${c.alg}`);
  assert.ok(moved(s).has(SHAPE[c.name[0]] ?? '2,2'), `PLL ${c.name} moves the wrong pieces`);
}
const pllKey = s => code(s, c => 'URFDLB'.indexOf(c));
const pllStates = reach(['U', ...['T', 'Ua', 'Aa'].map(n => PLL.find(c => c.name === n).alg)], pllKey);
assert.equal(pllStates.length, 288);
const byName = (...ns) => PLL.filter(c => ns.includes(c.name));
for (const s of pllStates) {
  assert.ok(C.search(s, Y, [{ alg: '' }, ...PLL], C.solved, AUF, AUF), 'uncovered PLL case');
  const t = C.cornersOk(s) ? s : apply(s, C.turnsOf(C.search(s, Y, byName('T', 'Y'), C.cornersOk).alg, Y));
  assert.ok(C.search(t, Y, [{ alg: '' }, ...byName('Ua', 'Ub', 'H', 'Z')], C.solved, AUF, AUF), '2-look PLL gap');
}

// ---- planner: random scrambles solved by following nextTask ------------------------------------
let tasks = 0;
const t0 = performance.now();
for (let n = 0; n < 60; n++) {
  const opts = { oll2: n % 2 === 0, pll2: n % 3 === 0 };
  let s = apply(SOLVED, C.scramble());
  for (let k = 0; !C.solved(s); k++) {
    assert.ok(k < 12, 'planner is going in circles');
    const task = C.nextTask(s, opts);
    assert.ok(task.alg, `no plan (${task.stage})`);
    s = apply(s, C.turnsOf(task.alg, task.frame));
    assert.ok(task.goal(s), `${task.stage} ${task.name}: ${task.alg} misses its goal`);
    tasks++;
  }
}
console.log(`planner: 60 solves, ${tasks} tasks, ${((performance.now() - t0) / tasks).toFixed(1)} ms/task`);

// ---- lessons: every last-layer state is reachable by repeating the lesson's one alg -------------------
const L = id => C.LESSONS.findIndex(l => l.id === id);
for (const [id, states, max] of [['ycross', ollStates, 3], ['yface', ollStates.filter(C.eoOk), 3], ['corners', pllStates, 3], ['edges', pllStates.filter(C.cornersOk), 3]]) {
  for (const s of states) {
    if (C.LESSONS[L(id)].goal(s)) continue;
    let t = s, k = 0;
    for (; !C.LESSONS[L(id)].goal(t); k++) {
      const st = C.lessonStep(L(id), t);
      assert.ok(st.alg !== undefined && st.lesson === L(id) && k < max + 1, `${id}: no step`);
      t = apply(t, C.turnsOf(st.alg, st.frame));
    }
  }
}
assert.equal(C.eoShape(apply(SOLVED, C.turnsOf(C.invert("F R U R' U' F'"), Y))), 'line');
assert.equal(C.eoShape(apply(SOLVED, C.turnsOf(C.invert("F R U R' U' F' U F R U R' U' F'"), Y))), 'L');
// whole beginner path from random scrambles, one step at a time; each step must make progress
{
  const t1 = performance.now();
  let steps = 0, daisyMax = 0;
  for (let n = 0; n < 40; n++) {
    let s = apply(SOLVED, C.scramble());
    for (let k = 0; !C.solved(s); k++) {
      assert.ok(k < 40, 'lesson path is going in circles');
      const st = C.lessonStep(C.LESSONS.length - 1, s);
      assert.ok(st.alg !== undefined, `lesson ${st.lesson}: no step`);
      if (st.kind === 'daisy') daisyMax = Math.max(daisyMax, C.htm(st.alg));
      s = apply(s, C.turnsOf(st.alg, st.frame));
      if (st.kind !== 'repeat') assert.ok(st.goal(s), `${st.kind} step misses its goal: ${st.alg}`);
      steps++;
    }
  }
  console.log(`lessons: 40 solves, ${steps} steps, ${((performance.now() - t1) / steps).toFixed(1)} ms/step, longest daisy step ${daisyMax}`);
}
// demos end at their goal; F2L case setups keep cross + finished pairs and give exactly that case
for (let k = 0; k < C.LESSONS.length; k++) {
  const d = C.demo(k, 17);
  assert.ok(d.steps.length && !C.LESSONS[k].goal(d.start), `demo ${k}`);
  assert.ok(C.LESSONS[k].goal(d.steps.reduce((s, st) => apply(s, C.turnsOf(st.alg, st.frame)), d.start)), `demo ${k} misses its goal`);
}
for (let n = 0; n < 10; n++) {
  const s = apply(SOLVED, C.turnsOf(C.f2lDrill(), Y)), had = C.PAIRS.filter(p => C.pairOk(s, p));
  for (const c of F2L) {
    const set = C.caseSetup(s, c.n), t = apply(s, C.turnsOf(set.alg, set.frame));
    assert.ok(C.crossOk(t) && had.every(p => C.pairOk(t, p)), `setup ${c.n} breaks what was solved`);
    const r = C.pairPlan(t, set.frame[2]);
    assert.ok(r && !r.pre && r.n === c.n, `setup ${c.n} gives case ${r?.n}`);
  }
}
for (const id of ['ycross', 'yface', 'corners', 'edges']) { // practice keeps earlier stages on a solved cube
  const t = apply(SOLVED, C.turnsOf(C.practice(L(id), SOLVED), Y));
  assert.ok(!C.LESSONS[L(id)].goal(t) && (L(id) === 3 || C.LESSONS[L(id) - 1].goal(t)), `practice ${id}`);
}

// F2L pair steps: a joined pair (side by side, colours matching) always goes in with a 3-4 move basic insert
{
  let joined = 0;
  for (const s of f2lStates) {
    const st = C.pairSteps(s, 'F');
    if (st.done) continue;
    if (st.joined) joined++;
    assert.ok(!st.joined || st.ready, 'joined pair that a basic insert misses');
  }
  assert.ok(joined > 4, `only ${joined} paired states`);
  assert.ok(C.pairSteps(SOLVED, 'F').done);
  for (const c of F2L.filter(c => c.n >= 37)) { // in-slot cases: both pieces in the slot, the wrong way round
    const st = C.pairSteps(setup(c.alg), 'F');
    assert.ok(st.wrong && st.stuck && !st.free, `case ${c.n} should read as in the slot the wrong way round`);
  }
}

// ---- tracker: follow an alg quarter turn by quarter turn, like the cube reports it ----------------
const quarters = ts => ts.flatMap(t => (t.amt === 2 ? [1, 1] : [t.amt]).map(amt => ({ letter: t.letter, amt })));
{
  const alg = "R U2 M' y R' r U'", tr = new C.Tracker(alg, Y, SOLVED);
  let s = SOLVED;
  tr.steps.map(st => st.turns).filter(t => t.length).forEach(turns => {
    const qs = quarters(turns);
    qs.forEach((m, j) => { s = apply(s, [m]); assert.equal(tr.update(s, m), j === qs.length - 1 ? 'ok' : 'part'); });
  });
  assert.ok(tr.done && same(s, apply(SOLVED, C.turnsOf(alg, Y))));
  const t2 = new C.Tracker("R U", Y, SOLVED); // wrong first move, then undo it
  const wrong = { letter: 'D', amt: 1 };      // your U, not R
  assert.equal(t2.update(apply(SOLVED, [wrong]), wrong), 'off');
  assert.equal(t2.undo(), "U'");
  assert.equal(t2.update(SOLVED, { letter: 'D', amt: 3 }), 'ok');
  assert.equal(t2.pos, -1);
}

// ---- GoCube frames -------------------------------------------------------------------------------
const frame = (type, payload) => { const b = [0x2a, payload.length + 4, type, ...payload]; return [...b, b.reduce((a, x) => a + x, 0) & 255, 0x0d, 0x0a]; };
// straight from the user's GoCube log: a B turn, then the solved state
assert.deepEqual(C.parseFrame([0x2a, 0x06, 0x01, 0x00, 0x03, 0x34, 0x0d, 0x0a]).moves, [{ letter: 'B', amt: 1 }]);
assert.equal(C.parseFrame([0x2a, 0x06, 0x01, 0x00, 0x03, 0x35, 0x0d, 0x0a]), null, 'bad checksum');
assert.ok(same(C.parseFrame([0x2a, 0x40, 0x02, ...[0, 1, 2, 3, 4, 5].flatMap(f => Array(9).fill(f)), 0, 0, 0, 0, 0, 0, 0xf3, 0x0d, 0x0a]).state, SOLVED));
assert.deepEqual(C.parseFrame(frame(1, [0x08, 0, 0x05, 3])).moves, [{ letter: 'R', amt: 1 }, { letter: 'U', amt: 3 }]);
assert.equal(C.parseFrame(frame(5, [87])).level, 87);
const GC = 'BFUDRL', RING = [0, 1, 2, 5, 8, 7, 6, 3], START = [0, 0, 6, 2, 0, 0];
const encode = s => [...GC].flatMap((f, a) => { const b = 'URFDLB'.indexOf(f) * 9; return [GC.indexOf(s[b + 4]), ...RING.map((_, k) => GC.indexOf(s[b + RING[(k + START[a]) % 8]]))]; });
assert.ok(same(C.parseFrame(frame(2, [...encode(SOLVED), 0, 0, 0, 0, 0, 0])).state, SOLVED));
assert.ok(same(C.parseFrame(frame(2, encode(s0))).state, s0) && C.valid(s0) && !C.valid(s0.map((c, i) => (i === 0 ? (c === 'U' ? 'D' : 'U') : c))));

// ---- orientation: recover a hidden sensor mounting from three noisy poses (M and -M are the same fit) -----
const matQuat = m => { // rotation matrix -> quaternion (x, y, z, w)
  const w = Math.sqrt(Math.max(0, 1 + m[0] + m[4] + m[8])) / 2, x = Math.sqrt(Math.max(0, 1 + m[0] - m[4] - m[8])) / 2;
  const y = Math.sqrt(Math.max(0, 1 - m[0] + m[4] - m[8])) / 2, z = Math.sqrt(Math.max(0, 1 - m[0] - m[4] + m[8])) / 2;
  return [x * Math.sign(m[7] - m[5] || 1), y * Math.sign(m[2] - m[6] || 1), z * Math.sign(m[3] - m[1] || 1), w];
};
const mm = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]));
const T = a => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[3 * c + r]));
const rand = () => C.quatMat([Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5]);
for (let n = 0; n < 20; n++) {
  const M = [...Array(9)].fill(0), perm = [0, 1, 2].sort(() => Math.random() - .5);
  perm.forEach((c, r) => { M[3 * r + c] = Math.random() < .5 ? -1 : 1; });
  const det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
  const V = mm(rand(), [1, 0, 0, 0, 1, 0, 0, 0, det]), inv = n % 2 === 1; // a mirrored sensor needs a mirrored room, so Q stays a rotation
  const wobble = () => { const a = [0, 0, 0].map(() => Math.random() - .5), l = Math.hypot(...a), t = 0.07; return C.quatMat([...a.map(v => v / l * Math.sin(t)), Math.cos(t)]); }; // ~8° hand wobble
  // G = V · Q · Mᵀ  ->  Q = Vᵀ · G · M
  const poses = C.SETUP_POSES.map(frame => {
    const Q = mm(mm(T(V), mm(wobble(), C.frameMat(frame))), M);
    return { frame, q: matQuat(inv ? T(Q) : Q) };
  });
  const fit = C.fitAxes(poses);
  assert.ok(fit.err < 0.5 && fit.inv === inv && [1, -1].some(sg => fit.M.every((v, k) => v === sg * M[k])), `orientation fit ${n}: ${JSON.stringify(fit)} vs ${M} ${inv}`);
  const cal = C.calibrate(poses[3].q, poses[3].frame, fit);
  assert.equal(C.nearestFrame(C.orient(poses[1].q, cal, fit)), poses[1].frame);
}
assert.deepEqual(C.parseFrame(frame(3, [...'4589#-1654#15588#861'].map(c => c.charCodeAt(0)))).q, [4589, -1654, 15588, 861]);
console.log('all good');
