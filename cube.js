// Cube Coach engine: 3x3 sticker model, notation, CFOP planner, GoCube frame parser.
// Shared by index.html (browser) and test.mjs (node).
//
// Cube frame = the GoCube's own frame. Centres never move; faces are named by centre colour:
//   U white, R red, F green, D yellow, L orange, B blue. The cube reports face turns in this frame.
// A "frame" says how you hold it: the cube face under each of your faces, in URFDLB order.
//   'URFDLB' = white top, green front.   'DLFURB' = yellow top, green front (CFOP).
import { F2L, OLL, PLL } from './algs.js';

export const FACES = 'URFDLB';
export const COLOR = { U: 'white', R: 'red', F: 'green', D: 'yellow', L: 'orange', B: 'blue' };
export const AXIS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const ix = f => FACES.indexOf(f);
const home = i => FACES[i / 9 | 0];
const neg = a => (4 - a) % 4;
const pick = a => a[Math.random() * a.length | 0];

// sticker i = face*9 + row*3 + col (Kociemba order); cubies sit at -2/0/2, stickers at ±3
export const POS = [];
for (const f of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const a = 2 * c - 2, b = 2 - 2 * r;
  POS.push({ U: [a, 3, -b], R: [3, b, -a], F: [a, b, 3], D: [a, -3, b], L: [-3, b, a], B: [-a, b, -3] }[f]);
}
export const SOLVED = POS.map((_, i) => home(i));
const INDEX = new Map(POS.map((p, i) => [p.join(), i]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// clockwise quarter turn seen from the tip of n:  v' = n(n·v) − n×v
const turn = (v, n) => [0, 1, 2].map(i => n[i] * dot(n, v) - (n[(i + 1) % 3] * v[(i + 2) % 3] - n[(i + 2) % 3] * v[(i + 1) % 3]));
const permute = (s, p) => p.map(i => s[i]);
export const same = (a, b) => a.every((c, i) => c === b[i]);

function powers(n, inLayer) {
  const q = POS.map((_, i) => i);
  POS.forEach((p, i) => { if (inLayer(dot(n, p))) q[INDEX.get(turn(p, n).join())] = i; });
  const q2 = permute(q, q);
  return [POS.map((_, i) => i), q, q2, permute(q2, q)];
}
// PERM[letter][amount]: face turns, wide turns (lowercase), slices, rotations
const PERM = {
  M: powers(AXIS.L, d => d === 0), E: powers(AXIS.D, d => d === 0), S: powers(AXIS.F, d => d === 0),
  x: powers(AXIS.R, () => true), y: powers(AXIS.U, () => true), z: powers(AXIS.F, () => true),
};
for (const f of FACES) { PERM[f] = powers(AXIS[f], d => d >= 2); PERM[f.toLowerCase()] = powers(AXIS[f], d => d >= 0); }

// "R U2' (r' F)" -> [{ letter, amt, t }]; lowercase urfdlb and Rw are wide turns
export function parse(alg) {
  return alg.replace(/[’′]/g, "'").replace(/[()[\]]/g, ' ').split(/\s+/).filter(Boolean).map(t => {
    const m = /^([URFDLBurfdlbMESxyz])(w?)(\d*)('?)$/.exec(t);
    if (!m) throw new Error(`Unknown move "${t}"`);
    const n = (m[3] ? +m[3] : 1) % 4;
    return { letter: m[2] ? m[1].toLowerCase() : m[1], amt: m[4] ? neg(n) : n, t };
  });
}
export const fmt = ({ letter, amt }) => letter + ['', '', '2', "'"][amt];
export const apply = (s, alg) => (typeof alg === 'string' ? parse(alg) : alg).reduce((s, m) => permute(s, PERM[m.letter][m.amt]), s);
export const invert = alg => parse(alg).reverse().map(m => fmt({ letter: m.letter, amt: neg(m.amt) })).join(' ');
// merge neighbours on the same layer: "U U R R'" -> "U2"
const simplify = ms => ms.reduce((out, m) => {
  const last = out.at(-1);
  if (last?.letter !== m.letter) return [...out, m];
  const amt = (last.amt + m.amt) % 4;
  return amt ? [...out.slice(0, -1), { letter: m.letter, amt }] : out.slice(0, -1);
}, []);
export const tidy = alg => simplify(parse(alg)).map(fmt).join(' ');
export const htm = alg => parse(alg).filter(m => !'xyz'.includes(m.letter)).length;

// ---- frames -------------------------------------------------------------------------
export const rotateFrame = (frame, letter, amt) => [...FACES].map((_, k) => frame[PERM[letter][amt][k * 9 + 4] / 9 | 0]).join('');
export const FRAMES = ['URFDLB'];
for (const f of FRAMES) for (const r of 'xyz') { const g = rotateFrame(f, r, 1); if (!FRAMES.includes(g)) FRAMES.push(g); }
export const frameFor = (top, front) => FRAMES.find(f => f[0] === top && f[2] === front);
export const HOME = 'URFDLB', YELLOW_TOP = frameFor('D', 'F');

// user-notation alg, starting held in `frame` -> one step per move, with the cube-frame face turns it
// produces and the frame afterwards. r = L x, l = R x', u = D y, d = U y', f = B z, b = F z'
// M = R L' x', E = U D' y', S = B F' z   (the GoCube only ever sees the outer faces move)
const WIDE = { r: 'Lx+', l: 'Rx-', u: 'Dy+', d: 'Uy-', f: 'Bz+', b: 'Fz-' };
const SLICE = { M: 'RLx-', E: 'UDy-', S: 'BFz+' };
export function compile(alg, frame) {
  return parse(alg).map(m => {
    const { letter, amt } = m, sign = s => (s === '+' ? amt : neg(amt));
    let turns = [], rot;
    if (FACES.includes(letter)) turns = [{ letter: frame[ix(letter)], amt }];
    else if (WIDE[letter]) { const [f, r, s] = WIDE[letter]; turns = [{ letter: frame[ix(f)], amt }]; rot = [r, sign(s)]; }
    else if (SLICE[letter]) { const [a, b, r, s] = SLICE[letter]; turns = [{ letter: frame[ix(a)], amt }, { letter: frame[ix(b)], amt: neg(amt) }]; rot = [r, sign(s)]; }
    else rot = [letter, amt];
    if (rot) frame = rotateFrame(frame, ...rot);
    return { ...m, turns, frame };
  });
}
const TURNS = new Map();
export const turnsOf = (alg, frame) => {
  const k = frame + alg;
  if (!TURNS.has(k)) TURNS.set(k, compile(alg, frame).flatMap(s => s.turns));
  return TURNS.get(k);
};

// what you see holding the cube in `frame`: result[i] is the sticker at your position i
const VIEWS = {};
export function view(s, frame) {
  VIEWS[frame] ??= (() => {
    const [ax, ay, az] = [1, 0, 2].map(k => AXIS[frame[k]]);
    return POS.map(([x, y, z]) => INDEX.get([0, 1, 2].map(i => x * ax[i] + y * ay[i] + z * az[i]).join()));
  })();
  return permute(s, VIEWS[frame]);
}

// ---- pieces -------------------------------------------------------------------------
export const cubieOf = p => p.map(v => Math.sign(v) * (Math.abs(v) >= 2)); // sticker position -> cubie -1/0/1
export const PIECES = [...Map.groupBy(POS.keys(), i => cubieOf(POS[i]).join()).values()];
export const key = cs => [...cs].sort().join('');
const HOMES = new Map(PIECES.map(p => [key(p.map(home)), p]));
const pieceHome = (...faces) => HOMES.get(key(faces));
export const colorsAt = (s, p) => key(p.map(i => s[i]));
export const where = (s, k) => PIECES.find(p => p.length === k.length && colorsAt(s, p) === k);
const ok = (s, p) => p.every(i => s[i] === home(i));

// cube frame: white cross on U, last layer on D (you hold it yellow on top)
const CROSS = [...'FRBL'].map(f => pieceHome('U', f));
const SLOTS = {};
const slotPieces = xy => (SLOTS[xy] ??= [pieceHome('U', xy[0], xy[1]), pieceHome(xy[0], xy[1])]);
const LL = PIECES.filter(p => p.length > 1 && p.some(i => home(i) === 'D'));
export const PAIRS = ['FR', 'RB', 'BL', 'LF'];
export const crossOk = s => CROSS.every(p => ok(s, p));
export const pairOk = (s, xy) => slotPieces(xy).every(p => ok(s, p));
export const f2lOk = s => crossOk(s) && PAIRS.every(xy => pairOk(s, xy));
export const eoOk = s => [28, 30, 32, 34].every(i => s[i] === 'D');
export const ollOk = s => s.slice(27, 36).every(c => c === 'D');
export const cornersOk = s => [0, 1, 2, 3].some(amt => {
  const t = apply(s, [{ letter: 'D', amt }]);
  return LL.every(p => p.length === 2 || ok(t, p));
});
export const solved = s => same(s, SOLVED);
export function valid(s) {
  if (s?.length !== 54 || [...FACES].some((f, k) => s[k * 9 + 4] !== f)) return false;
  return PIECES.map(p => colorsAt(s, p)).sort().join() === PIECES.map(p => key(p.map(home))).sort().join();
}

// ---- planner ------------------------------------------------------------------------
const AUF = ['', 'U', "U'", 'U2'];
const EO = [
  { name: 'Line', alg: "F R U R' U' F'" },
  { name: 'L-shape', alg: "f R U R' U' f'" },
  { name: 'Dot', alg: "F R U R' U' F' f R U R' U' f'" },
];
const OCLL = OLL.filter(c => c.n >= 21 && c.n <= 27);
const byName = (...ns) => ns.map(n => PLL.find(c => c.name === n));
// taking a stuck piece out of another slot, in the frame where the target slot is front-right
const EXTRACT = { FL: ["L' U L", "L' U' L", "L' U2 L"], BR: ["R' U R", "R' U' R", "R' U2 R"], BL: ["L U L'", "L U' L'", "L U2 L'"] };

// some algs end with the cube rotated (J Perm's A-perm starts with x and never undoes it):
// append the rotation back to the starting grip, so a final U turn really turns the yellow face
const ROTS = ['', 'x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2'];
const CLOSED = new Map();
export function close(alg) {
  if (!CLOSED.has(alg)) {
    const end = compile(alg, HOME).at(-1)?.frame ?? HOME;
    const back = ROTS.flatMap(a => ROTS.map(b => `${a} ${b}`.trim())).find(r => (r ? compile(r, end).at(-1).frame : end) === HOME);
    CLOSED.set(alg, tidy(`${alg} ${back}`));
  }
  return CLOSED.get(alg);
}

// shortest pre + case + post that reaches goal
export function search(s, frame, cases, goal, pre = AUF, post = ['']) {
  let top = null;
  for (const c of cases) for (const p of pre) for (const q of post) {
    const alg = tidy(`${p} ${close(c.alg)} ${q}`), len = htm(alg);
    if ((!top || len < top.len) && goal(apply(s, turnsOf(alg, frame)))) top = { ...c, alg, len };
  }
  return top;
}

// the four white edges, tracked as where each one's white sticker is (one of 24 edge-sticker codes)
let EM;
function edgeMoves() {
  if (EM) return EM;
  const E = PIECES.filter(p => p.length === 2).flat(), code = new Map(E.map((i, k) => [i, k]));
  const move = {};
  for (const f of FACES) for (const amt of [1, 2, 3]) {
    const dest = [];
    PERM[f][amt].forEach((src, j) => { dest[src] = j; });
    move[f + amt] = E.map(i => code.get(dest[i]));
  }
  const locate = s => [...'FRBL'].map(f => code.get(where(s, key('U' + f)).find(i => s[i] === 'U')));
  return (EM = { code, move, locate });
}

let CT;
function crossTable() {
  const { move, locate } = edgeMoves();
  const enc = l => ((l[0] * 24 + l[1]) * 24 + l[2]) * 24 + l[3];
  const dist = new Uint8Array(24 ** 4).fill(255);
  let frontier = [locate(SOLVED)];
  dist[enc(frontier[0])] = 0;
  for (let d = 1; frontier.length; d++) {
    const next = [];
    for (const l of frontier) for (const m of Object.values(move)) {
      const n = l.map(k => m[k]);
      if (dist[enc(n)] === 255) { dist[enc(n)] = d; next.push(n); }
    }
    frontier = next;
  }
  return { move, enc, locate, dist };
}

function crossTask(s) {
  CT ??= crossTable();
  const frame = YELLOW_TOP, out = [];
  let l = CT.locate(s);
  for (let d = CT.dist[CT.enc(l)]; d > 0; d--) {
    const [m, n] = [...'UFRLDB'].flatMap(f => [1, 3, 2].map(amt => [{ letter: f, amt }, l.map(k => CT.move[frame[ix(f)] + amt][k])]))
      .find(([, n]) => CT.dist[CT.enc(n)] === d - 1);
    out.push(fmt(m)); l = n;
  }
  return {
    stage: 'cross', title: 'Cross', name: `White cross · ${out.length} moves`, frame, alg: out.join(' '),
    note: 'The white cross goes on the bottom.', focus: CROSS.map(p => key(p.map(home))), goal: crossOk,
  };
}

// the pair for the slot that is front-right when held yellow top, cube face X in front (null if solved).
// n = the F2L case it is in, pre = moves that first take a stuck piece out of another slot
export function pairPlan(s, X) {
  const done = PAIRS.filter(xy => pairOk(s, xy));
  const keep = t => crossOk(t) && done.every(xy => pairOk(t, xy));
  const frame = frameFor('D', X), xy = frame[2] + frame[1]; // cube faces at your front and right
  if (pairOk(s, xy)) return null;
  const [corner, edge] = slotPieces(xy), keys = [corner, edge].map(p => key(p.map(home)));
  const inZone = t => keys.every((k, j) => { const p = where(t, k); return p === [corner, edge][j] || p.some(i => home(i) === 'D'); });
  const open = Object.keys(EXTRACT).filter(k => !pairOk(s, frame[ix(k[0])] + frame[ix(k[1])]));
  let pres = [''];
  for (let depth = 0; depth < 3 && pres.length; depth++) {
    let found = null;
    for (const pre of pres) {
      const t = apply(s, turnsOf(pre, frame));
      if (!inZone(t)) continue;
      const r = search(t, frame, F2L, u => keep(u) && pairOk(u, xy));
      const alg = r && tidy(`${pre} ${r.alg}`);
      if (r && (!found || htm(alg) < found.len)) found = { ...r, pre, alg, len: htm(alg) };
    }
    if (found) return { ...found, frame, xy, keys, goal: t => keep(t) && pairOk(t, xy) };
    pres = pres.flatMap(p => open.flatMap(k => EXTRACT[k].map(t => `${p} ${t}`.trim())));
  }
  return null;
}

// prefer = cube face in front for a pair you're already working on: stick with it till it's in
function f2lTask(s, prefer) {
  const top = (prefer && pairPlan(s, prefer)) || [...'FRBL'].map(X => pairPlan(s, X)).reduce((a, b) => (b && (!a || b.len < a.len) ? b : a), null);
  if (!top) return null;
  return {
    stage: 'f2l', title: `F2L · pair ${PAIRS.filter(xy => pairOk(s, xy)).length + 1} of 4`, name: `F2L #${top.n}`, n: top.n, pre: top.pre,
    frame: top.frame, alg: top.alg, xy: top.xy, focus: top.keys, goal: top.goal,
    note: top.pre ? 'A piece is stuck in another slot, so the first moves take it out.' : '',
  };
}

function llTask(s, opts) {
  const frame = YELLOW_TOP, focus = LL.map(p => key(p.map(home)));
  const make = (stage, title, r, goal) => r && { stage, title, name: r.name ? (r.n ? `OLL ${r.n} · ${r.name}` : r.name) : `OLL ${r.n}`, frame, alg: r.alg, focus, goal };
  if (!ollOk(s)) {
    if (opts.oll2 && !eoOk(s)) return make('oll', 'OLL · look 1 of 2: yellow cross', search(s, frame, EO, t => f2lOk(t) && eoOk(t)), eoOk);
    return make('oll', opts.oll2 ? 'OLL · look 2 of 2: yellow face' : 'OLL', search(s, frame, opts.oll2 ? OCLL : OLL, t => f2lOk(t) && ollOk(t)), ollOk);
  }
  if (opts.pll2 && !cornersOk(s)) {
    const r = search(s, frame, byName('T', 'Y'), t => ollOk(t) && f2lOk(t) && cornersOk(t));
    return make('pll', 'PLL · look 1 of 2: corners', r && { ...r, name: `${r.name}-perm` }, cornersOk);
  }
  const cases = [{ name: 'AUF', alg: '' }, ...(opts.pll2 ? byName('Ua', 'Ub', 'H', 'Z') : PLL)];
  const r = search(s, frame, cases, solved, AUF, AUF);
  return make('pll', opts.pll2 ? 'PLL · look 2 of 2: edges' : 'PLL', r && { ...r, name: r.name === 'AUF' ? 'Just turn the top' : `${r.name}-perm` }, solved);
}

// what to do next from state s. opts: { oll2, pll2 } = use 2-look OLL / PLL
export function nextTask(s, opts = {}) {
  const t = !crossOk(s) ? crossTask(s) : !f2lOk(s) ? f2lTask(s) : !solved(s) ? llTask(s, opts)
    : { stage: 'solved', title: 'Solved', name: 'Solved!', frame: YELLOW_TOP, alg: '', focus: [] };
  return t ?? { stage: 'stuck', title: 'No plan', name: "Can't find a plan from here", frame: YELLOW_TOP, alg: '', focus: [],
    note: "The cube's state looks impossible. Press Sync, or solve it and press “My cube is solved”." };
}

// ---- lessons: the beginner path, always held yellow on top --------------------------------------
// Daisy -> white cross -> F2L -> yellow cross -> yellow face -> corners -> edges. The last four repeat
// one alg, turning the top first so the shape is held the right way.
const PETAL = [28, 30, 32, 34];                        // the edge stickers around the yellow centre
const WHITE_EDGES = CROSS.map(p => key(p.map(home)));
const LL_KEYS = LL.map(p => key(p.map(home)));
export const petals = s => PETAL.filter(i => s[i] === 'U').length;
export const crossCount = s => CROSS.filter(p => ok(s, p)).length;
export const yellowEdges = s => PETAL.filter(i => s[i] === 'D').length;
export const eoShape = s => { const n = yellowEdges(s); return n === 4 ? 'cross' : n === 0 ? 'dot' : (s[28] === 'D') === (s[34] === 'D') ? 'line' : 'L'; };
export const yellowCorners = s => [27, 29, 33, 35].filter(i => s[i] === 'D').length;
// LL pieces of one kind (3 corners, 2 edges) in place, after the best turn of the top
export const llPlaced = (s, len) => Math.max(...[0, 1, 2, 3].map(amt => {
  const t = apply(s, [{ letter: 'D', amt }]);
  return LL.filter(p => p.length === len && ok(t, p)).length;
}));

const MOVES = [...'UFRLDB'].flatMap(f => [1, 3, 2].map(amt => ({ letter: f, amt })));
// one more white edge up next to the yellow centre, keeping the petals you have (they may circle round)
function daisyStep(s) {
  const { code, move, locate } = edgeMoves(), frame = YELLOW_TOP, P = PETAL.map(i => code.get(i));
  const up = l => l.map(k => P.includes(k)), had = up(locate(s)), n = had.filter(Boolean).length;
  const good = l => { const u = up(l); return u.filter(Boolean).length > n && had.every((h, j) => !h || u[j]); };
  const path = [];
  const dfs = (l, d) => {
    if (!d) return good(l) && l;
    for (const m of MOVES) {
      const last = path.at(-1)?.letter;
      if (last === m.letter || (last && last === OPP[m.letter] && 'DLB'.includes(m.letter))) continue; // U D == D U: try one order
      path.push(m);
      const r = dfs(l.map(k => move[frame[ix(m.letter)] + m.amt][k]), d - 1);
      if (r) return r;
      path.pop();
    }
    return null;
  };
  for (let d = 1; d <= 7; d++) {
    const l = dfs(locate(s), d);
    if (!l) continue;
    const edge = WHITE_EDGES[up(l).findIndex((u, j) => u && !had[j])];
    return { kind: 'daisy', alg: path.map(fmt).join(' '), frame, edge, n: n + 1, focus: WHITE_EDGES, goal: t => petals(t) > n };
  }
  return null;
}
const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

// from a daisy: turn the top till a petal's side colour sits over its centre, then turn that side twice
const TWICE = ['F2', 'R2', 'B2', 'L2'].map(alg => ({ alg }));
function crossStep(s) {
  const n = crossCount(s), r = search(s, YELLOW_TOP, TWICE, t => crossCount(t) > n && petals(t) + crossCount(t) === 4);
  if (!r) return null;
  const t = apply(s, turnsOf(r.alg, YELLOW_TOP)), edge = WHITE_EDGES.find((k, j) => ok(t, CROSS[j]) && !ok(s, CROSS[j]));
  return { kind: 'cross', alg: r.alg, frame: YELLOW_TOP, edge, n: n + 1, focus: WHITE_EDGES, goal: t => crossCount(t) > n };
}

function f2lStep(s, prefer) {
  const t = f2lTask(s, prefer);
  return t && { ...t, kind: 'f2l' };
}

// the fewest goes of alg (each after turning the top) that reach goal; this step = the first go
function repeatStep(s, alg, goal, max = 4) {
  for (let k = 0; k <= max; k++) {
    const pres = Array.from({ length: k }).reduce(acc => acc.flatMap(c => AUF.map(a => [...c, a])), [[]]);
    let best = null;
    for (const p of pres) for (const q of AUF) {
      const full = tidy(`${p.map(a => `${a} ${alg}`).join(' ')} ${q}`);
      if ((!best || htm(full) < best.len) && goal(apply(s, turnsOf(full, YELLOW_TOP)))) best = { len: htm(full), first: k ? tidy(`${p[0]} ${alg}`) : q };
    }
    if (best) return { kind: 'repeat', alg: best.first, frame: YELLOW_TOP, times: k, focus: LL_KEYS, goal };
  }
  return null;
}

export const LESSONS = [
  { id: 'daisy', goal: s => petals(s) + crossCount(s) === 4, step: daisyStep },
  { id: 'cross', goal: crossOk, step: crossStep },
  { id: 'f2l', goal: f2lOk, step: f2lStep },
  { id: 'ycross', alg: "F R U R' U' F'", goal: s => f2lOk(s) && eoOk(s) },
  { id: 'yface', alg: "R U R' U R U2 R'", goal: s => f2lOk(s) && ollOk(s) },
  { id: 'corners', alg: "R' F R' B2 R F' R' B2 R2", goal: s => f2lOk(s) && ollOk(s) && cornersOk(s) },
  { id: 'edges', alg: "R U' R U R U R U' R' U' R2", goal: solved },
];
for (const L of LESSONS) L.step ??= s => repeatStep(s, L.alg, L.goal);
// the next step for lesson k: the first lesson up to k whose goal isn't met yet does its step
export function lessonStep(k, s, prefer) {
  const j = LESSONS.findIndex((L, j) => j <= k && !L.goal(s));
  return j < 0 ? null : { ...LESSONS[j].step(s, prefer), lesson: j };
}

// a sample cube for lesson k's demo: earlier lessons done, this one not, then its steps to the goal
export function demo(k, n) {
  if (LESSONS[k].id === 'f2l') { // case n (default 1), front-right slot, everything else solved
    const c = F2L.find(c => c.n === (n ?? 1)), alg = close(c.alg);
    return { start: apply(SOLVED, turnsOf(invert(alg), YELLOW_TOP)), steps: [{ kind: 'f2l', n: c.n, alg, frame: YELLOW_TOP, xy: 'FL', focus: WHITE_EDGES.concat(...slotKeys('FL')) }] };
  }
  for (;;) {
    let s = apply(SOLVED, k < 3 ? scramble() : llDrill());
    for (let g = 0; g < 30 && k && !LESSONS[k - 1].goal(s); g++) s = apply(s, turnsOf(...stepArgs(lessonStep(k - 1, s))));
    if (LESSONS[k].goal(s) || (LESSONS[k].id === 'ycross' && eoShape(s) !== 'dot')) continue; // dot shows the whole story
    const start = s, steps = [];
    for (let st; (st = lessonStep(k, s)) && steps.length < 12;) { steps.push(st); s = apply(s, turnsOf(...stepArgs(st))); }
    return { start, steps };
  }
}
const stepArgs = st => [st.alg, st.frame];
// one F2L pair in three steps you can see, like the daisy's petals (slot = front-right holding cube face X in front):
// free = corner and edge both in the top layer, paired = side by side with colours matching (or a 3-4 move
// insert from here), done = in the slot
const normal = i => POS[i].map(v => (Math.abs(v) === 3 ? Math.sign(v) : 0)).join();
const BASIC = F2L.filter(c => c.n <= 4);
export function pairSteps(s, X) {
  const frame = frameFor('D', X), xy = frame[2] + frame[1];
  if (pairOk(s, xy)) return { free: true, paired: true, done: true };
  const [c, e] = slotPieces(xy).map(p => where(s, key(p.map(home))));
  const done = PAIRS.filter(p => pairOk(s, p)), keep = t => crossOk(t) && done.every(p => pairOk(t, p));
  const ready = !!search(s, frame, BASIC, t => keep(t) && pairOk(t, xy));
  const top = p => cubieOf(POS[p[0]])[1] === -1;  // yellow-top layer = cube D layer
  const [pc, pe] = [c, e].map(p => cubieOf(POS[p[0]]));
  const touching = top(c) && top(e) && pc.reduce((a, v, k) => a + Math.abs(v - pe[k]), 0) === 1;
  const joined = touching && c.every(i => e.every(j => normal(i) !== normal(j) || s[i] === s[j]));
  // both pieces down in the slot but not solved: twisted or flipped, so the first step is to take them out
  const stuck = !top(c) && !top(e), wrong = stuck && same([c, e].map(p => p.join()), slotPieces(xy).map(p => p.join()));
  return { free: ready || (top(c) && top(e)), paired: ready || joined, done: false, ready, joined, stuck, wrong };
}
const slotKeys = xy => slotPieces(xy).map(p => key(p.map(home)));

// moves that set up F2L case n on your cube: keeps the cross and finished pairs, uses a free slot
export function caseSetup(s, n) {
  if (!crossOk(s)) return null;
  const X = [...'FRBL'].find(X => { const f = frameFor('D', X); return !pairOk(s, f[2] + f[1]); }) ?? 'F';
  const frame = frameFor('D', X), xy = frame[2] + frame[1];
  const c = F2L.find(c => c.n === n);
  return { alg: tidy(`${pairPlan(s, X)?.alg ?? ''} ${invert(close(c.alg))} ${pick(AUF)}`), frame, xy };
}

// a scramble that practises lesson k and keeps what's before it, as far as it's already solved
export function practice(k, s) {
  const L = LESSONS[k];
  if (k < 2) return scramble();
  if (L.id === 'f2l') return f2lDrill();
  for (;;) {
    const alg = tidy(invert([0, 1, 2].map(() => `${pick(AUF)} ${L.alg}`).join(' ') + ` ${pick(AUF)}`));
    if (!L.goal(apply(s, turnsOf(alg, YELLOW_TOP))) || !L.goal(s)) return alg;
  }
}

// ---- following an alg on the real cube --------------------------------------------------
// start/after each step we know the exact state, so progress = which checkpoint the cube is at
const halfway = (s, turns) => {
  const [a, b = [null]] = turns.map(t => (t.amt === 2 ? [0, 1, 2, 3] : [0, t.amt]).map(amt => ({ letter: t.letter, amt })));
  return a.flatMap(x => b.map(y => apply(s, y ? [x, y] : [x])));
};
export class Tracker {
  constructor(alg, frame, s) {
    this.steps = compile(alg, frame);
    this.frame0 = frame; this.start = s; this.pos = -1; this.off = [];
    for (const st of this.steps) st.state = s = apply(s, st.turns);
    this.skipRotations();
  }
  at(k) { return k < 0 ? this.start : this.steps[k].state; }
  get frame() { return this.pos < 0 ? this.frame0 : this.steps[this.pos].frame; }
  get next() { return this.steps[this.pos + 1]; }
  get done() { return this.pos === this.steps.length - 1; }
  skipRotations() { while (this.next && !this.next.turns.length) this.pos++; } // can't see rotations, so just take them as done
  // s = cube state after quarter turn m. 'ok' = at a checkpoint, 'part' = half-way through a double or slice, 'off' = wrong move
  update(s, m) {
    for (let k = this.steps.length - 1; k >= -1; k--) {
      if (same(s, this.at(k))) { this.pos = k; this.off = []; this.skipRotations(); return 'ok'; }
    }
    if (this.next && halfway(this.at(this.pos), this.next.turns).some(t => same(t, s))) { this.off = []; return 'part'; }
    this.off = simplify([...this.off, m]);
    return 'off';
  }
  undo() { return this.off.slice().reverse().map(m => fmt({ letter: FACES[this.frame.indexOf(m.letter)], amt: neg(m.amt) })).join(' '); }
}

// ---- scrambles --------------------------------------------------------------------------
export function scramble(n = 20) {
  const out = [];
  while (out.length < n) {
    const f = Math.random() * 6 | 0, last = ix(out.at(-1)?.[0]), prev = ix(out.at(-2)?.[0]);
    if (f === last || (f % 3 === last % 3 && f % 3 === prev % 3)) continue;
    out.push(FACES[f] + pick(['', '2', "'"]));
  }
  return out.join(' ');
}
const TRIGGERS = ["R U R'", "R U' R'", "R U2 R'", "R' U R", "R' U' R", "L' U L", "L' U' L", "L U L'", "L U' L'", "F' U F", "F' U' F", "B U B'", "B U' B'"];
export const f2lDrill = () => tidy(Array.from({ length: 8 }, () => `${pick(AUF)} ${pick(TRIGGERS)}`).join(' '));
const plain = c => !/[xyz]/.test(c.alg);
export const llDrill = () => tidy(`${pick(AUF)} ${invert(pick(PLL.filter(plain)).alg)} ${pick(AUF)} ${invert(pick(OLL.filter(plain)).alg)} ${pick(AUF)}`);

// ---- GoCube over BLE (Nordic UART) -----------------------------------------------------------
// frame: 0x2A len type payload… checksum 0x0D 0x0A, where len counts every byte after itself and checksum is
// the sum of the bytes before it (confirmed on a real GoCube). Faces/colours: blue green white yellow red orange.
export const GOCUBE = {
  service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e', write: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  notify: '6e400003-b5a3-f393-e0a9-e50e24dcca9e', getBattery: 0x32, getState: 0x33, resetSolved: 0x35,
  enableOrientation: 0x38, resetGyro: 0x57, // 0x57 = the GoCube app's "Reset IMU": cube still on a table, orange centre up
};
const GC = 'BFUDRL';
const GC_RING = [0, 1, 2, 5, 8, 7, 6, 3];   // clockwise ring of facelets around a centre
const GC_START = [0, 0, 6, 2, 0, 0];        // where each face's ring starts (same as cstimer's GoCube driver)
export function parseFrame(b) {
  if (b.length < 6 || b[0] !== 0x2a || b[1] !== b.length - 2 || b.at(-2) !== 0x0d || b.at(-1) !== 0x0a) return null;
  if ((b.slice(0, -3).reduce((a, x) => a + x, 0) & 255) !== b.at(-3)) return null;
  const type = b[2], p = b.slice(3, -3);
  if (type === 1) return { type: 'moves', moves: Array.from({ length: p.length >> 1 }, (_, k) => ({ letter: GC[p[2 * k] >> 1], amt: p[2 * k] & 1 ? 3 : 1 })) };
  if (type === 2) {
    const s = [];
    for (let a = 0; a < 6; a++) {
      const base = ix(GC[a]) * 9;
      s[base + 4] = GC[p[9 * a]];
      for (let k = 0; k < 8; k++) s[base + GC_RING[(k + GC_START[a]) % 8]] = GC[p[9 * a + 1 + k]];
    }
    return { type: 'state', state: s };
  }
  if (type === 3) return { type: 'orientation', q: String.fromCharCode(...p).split('#').map(Number) }; // "x#y#z#w" in ASCII
  if (type === 5) return { type: 'battery', level: p[0] };
  return { type: 'other', code: type };
}

// ---- orientation (the cube's gyro) -------------------------------------------------------------
// 3x3 rotation matrices as row-major arrays. "You" coords: x right, y up, z towards you.
// Model: cube->you = V · Q · Mᵀ, where Q is the sensor quaternion as a matrix (or its transpose, if the
// cube reports the inverse), M maps sensor axes onto cube axes (fixed by the hardware), V is the room.
const mul = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]));
const tr = a => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[3 * c + r]));
export function quatMat(q) {
  const n = Math.hypot(...q), [x, y, z, w] = q.map(v => v / n);
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
export const frameMat = f => [1, 0, 2].flatMap(k => AXIS[f[k]]); // how a frame holds the cube: cube -> you
const sensor = (q, axes) => (axes.inv ? tr(quatMat(q)) : quatMat(q));
const SIGNED = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].flatMap(p => [0, 1, 2, 3, 4, 5, 6, 7].map(sg => {
  const m = Array(9).fill(0);
  p.forEach((c, r) => { m[3 * r + c] = sg >> r & 1 ? -1 : 1; });
  return m;
}));
export const calibrate = (q, frame, axes) => ({ V: mul(mul(frameMat(frame), axes.M), tr(sensor(q, axes))) });
export const orient = (q, cal, axes) => mul(mul(cal.V, sensor(q, axes)), tr(axes.M));
// one-time setup: hold these four ways (quarter turns about all three axes from white top / green front;
// fewer poses can't tell a sensor that reports its inverse from one mounted differently)
export const SETUP_POSES = ['UF', 'UR', 'FD', 'LF'].map(([top, front]) => frameFor(top, front));
// poses held in known frames -> which way the sensor sits in the cube (err ≈ 0 when the poses were good)
export function fitAxes(poses) {
  let best = null;
  for (const inv of [false, true]) for (const M of SIGNED) {
    const axes = { M, inv }, cal = calibrate(poses[0].q, poses[0].frame, axes);
    const err = poses.reduce((e, p) => e + orient(p.q, cal, axes).reduce((s, v, k) => s + (v - frameMat(p.frame)[k]) ** 2, 0), 0);
    if (!best || err < best.err) best = { ...axes, err };
  }
  return best;
}
// the frame you are actually holding (nearest of the 24), from cube->you
export function nearestFrame(G) {
  const pick = row => [...FACES].reduce((a, f) => (dot(G.slice(3 * row, 3 * row + 3), AXIS[f]) > dot(G.slice(3 * row, 3 * row + 3), AXIS[a]) ? f : a));
  return frameFor(pick(1), pick(2));
}
