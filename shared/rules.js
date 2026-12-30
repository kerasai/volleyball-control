// Match rules. Pure functions with no timers, network or screen code, used by the server and by every page.
export const EARNED = ['Ace', 'Kill', 'Block'];
export const ERRORS = ['Net', 'Out', 'Double', 'Lift', 'Service error', 'Serving fault', 'Out of rotation'];
export const EFFECTS = { glow: 'Screen edge glow', rings: 'Rings from the ball', streaks: 'Stripes shooting outward', panel: 'Emphasized score lights up' };
export const PALETTE = [['White', '#ffffff'], ['Silver', '#b9bec5'], ['Gray', '#5b626b'], ['Black', '#141414'], ['Navy', '#12264f'], ['Royal blue', '#1d4fd1'], ['Light blue', '#6fb7ec'], ['Teal', '#00808a'], ['Green', '#14713d'], ['Lime', '#8fd12f'], ['Yellow', '#ffe02e'], ['Gold', '#ffb81c'], ['Orange', '#f26a1b'], ['Red', '#d1202f'], ['Maroon', '#6d1328'], ['Purple', '#582c9b'], ['Pink', '#f25c9c']];
export const ART_IDS = ['', 'ball']; // '' is the generic stripes; drawings live in art.js
export const ART_FILE = /^file:[a-z0-9][a-z0-9-]*\.(svg|png)$/; // an uploaded graphic, kept in art/ on the Mac

// How long each graphic stays up, in milliseconds. The overlay's CSS animations are timed to match.
export const SHOW = { banner: 5000, big: 3200, win: 5500, hype: 9400, timeoutLinger: 3000 };
const UNDO_LIMIT = 200;

const TEAMS = ['a', 'b'];
export const other = k => (k === 'a' ? 'b' : 'a');

export const newGame = () => ({
  setup: {
    teams: {
      a: { full: 'Home team', short: 'HOME', p: '#141414', s: '#d1202f', art: 'ball' },
      b: { full: 'Visitors', short: 'VIS', p: '#ffffff', s: '#1d4fd1', art: '' },
    },
    left: 'a', emph: 'a', nbar: 'full',
    best: 3, target: 25, deciding: 15, cap: 0, timeouts: 2, timeoutSecs: 60, breakSecs: 180, finalNote: 'Thanks for watching',
    startAt: 0, pregameNote: 'Match starts soon', // startAt is a moment in ms, or 0 for no start time
    fx: { glow: true, rings: true, streaks: true, panel: true },
  },
  match: freshMatch(2),
  timer: null,  // running timeout: { k, at, end }
  offer: '',    // team whose timeout can still get the big graphic
  pop: null,    // graphic on screen: { id, at, ms, kind, k, text, sub }
  event: { id: 0, k: '' }, // last scored point, so the overlay can bump that score
  seq: 0,
  past: [],     // undo history: [{ label, match, timer }]
});

export const freshMatch = timeouts => ({
  a: { pts: 0, sets: 0, to: timeouts }, b: { pts: 0, sets: 0, to: timeouts },
  serve: 'a', first: 'a', no: 1, last: null, why: '', done: '',
  warm: '',     // what viewers see before the first point: '' clean picture, 'strip' names and countdown, 'bug' score bug
  scores: [],   // final score of each finished set: [{ a, b }]
  breakAt: 0,   // when the last set was confirmed, so the break countdown runs from there
});

// ---- questions about the current match ----
export const order = g => (g.setup.left === 'a' ? ['a', 'b'] : ['b', 'a']);
export const name = (g, k, which = 'full') => { const t = g.setup.teams[k]; return t[which] || t.full || t.short || 'Team'; };
export const setsNeeded = g => Math.ceil(g.setup.best / 2);
export const target = g => (g.match.no >= g.setup.best ? g.setup.deciding : g.setup.target);
const beats = (g, k, pts) => {
  const opp = g.match[other(k)].pts, { cap } = g.setup;
  return pts >= target(g) && (pts - opp >= 2 || (cap >= target(g) && pts >= cap && pts > opp));
};
export const setWinner = g => (g.match.done ? '' : TEAMS.find(k => beats(g, k, g.match[k].pts)) || '');
export const winsMatch = (g, k) => g.match[k].sets + 1 >= setsNeeded(g);
export const goal = g => (Math.min(g.match.a.pts, g.match.b.pts) >= target(g) - 1 ? 'Win by 2' : `First to ${target(g)}`);
// Match length for the score bug. A single-set match needs no line.
export const matchLength = g => (g.setup.best > 1 ? `Best of ${g.setup.best}` : '');
export const canHype = g => !!g.setup.emph && !g.match.done && g.offer === other(g.setup.emph);
// Before the match: nothing has been scored yet
export const beforeMatch = g => !g.match.done && g.match.no === 1 && !g.match.a.pts && !g.match.b.pts;
export const bugOn = g => !beforeMatch(g) || g.match.warm === 'bug';
// A start time more than an hour old belongs to an earlier match, so it no longer counts.
const STALE = 3_600_000;
// Seconds until the start time (0 once it has passed), or null without one
export const startLeft = (g, now) => { const t = g.setup.startAt; return !t || now - t > STALE ? null : Math.max(0, Math.ceil((t - now) / 1000)); };
// Turns "18:30" into that moment today, or tomorrow if it is already long past
export const startMoment = (text, now) => {
  const [, h, min] = /^(\d\d):(\d\d)/.exec(text) || [];
  if (!h) return 0;
  const d = new Date(now); d.setHours(+h, +min, 0, 0);
  if (now - d > STALE) d.setDate(d.getDate() + 1);
  return d.getTime();
};
// Between sets: a set has been confirmed and the next one has no points yet
export const betweenSets = g => !g.match.done && g.match.no > 1 && !g.match.a.pts && !g.match.b.pts;
// "Set point", "Match point", "Set win", "Match win" or '' for one team
export const tag = (g, k) => {
  if (g.match.done) return g.match.done === k ? 'Match win' : '';
  const w = setWinner(g), m = winsMatch(g, k);
  if (w) return w === k ? (m ? 'Match win' : 'Set win') : '';
  return beats(g, k, g.match[k].pts + 1) ? (m ? 'Match point' : 'Set point') : '';
};

// ---- changes ----
const remember = (g, label) => {
  g.past.push(structuredClone({ label, match: g.match, timer: g.timer }));
  if (g.past.length > UNDO_LIMIT) g.past.shift();
};
const show = (g, now, pop) => { g.pop = pop && { id: ++g.seq, at: now, ...pop }; };
const endTimeout = g => { g.timer = null; g.offer = ''; };

const ACTIONS = {
  point(g, { k }, now) {
    if (setWinner(g) || g.match.done) return false;
    g.match.warm = 'bug'; // set before remembering, so undoing the first point keeps the score bug up
    remember(g, `point, ${name(g, k, 'short')}`);
    const m = g.match, o = other(k);
    m[k].pts++; m.serve = k; m.last = k; m.why = '';
    g.event = { id: ++g.seq, k };
    endTimeout(g);
    if (!setWinner(g)) return show(g, now, null);
    const match = winsMatch(g, k), text = match ? 'Match win' : 'Set win';
    const sub = match ? `Sets ${m[k].sets + 1}–${m[o].sets}` : `${m[k].pts}–${m[o].pts}`;
    show(g, now, g.setup.emph === k
      ? { kind: 'win', k, text, sub, ms: SHOW.win }
      : { kind: 'banner', k, text: `${text}, ${match ? sub.toLowerCase() : sub}`, ms: SHOW.banner });
  },
  // `k` is the team a custom reason is shown above. Without it, a success goes to the scorer and an error to the team that made it.
  reason(g, { text, earned, k: chosen }, now) {
    const scorer = g.match.last;
    if (!scorer || !text) return false;
    const k = TEAMS.includes(chosen) ? chosen : earned ? scorer : other(scorer);
    g.match.why = text;
    const big = !!earned && k === scorer && g.setup.emph === k; // only the emphasized team's own successes go big
    show(g, now, { kind: big ? 'big' : 'banner', k, text, ms: big ? SHOW.big : SHOW.banner });
  },
  timeout(g, { k }, now) {
    if (!g.match[k].to || g.match.done || setWinner(g)) return false;
    g.match.warm = 'bug'; // the countdown sits on the score bug
    remember(g, `timeout, ${name(g, k, 'short')}`);
    g.match[k].to--;
    g.timer = { k, at: now, end: now + g.setup.timeoutSecs * 1000 };
    g.offer = k;
    show(g, now, null);
  },
  clearTimeout(g) { if (!g.timer) return false; endTimeout(g); },
  // Big timeout graphic: only by choice, only after the emphasized team's opponent calls a timeout
  hype(g, _, now) {
    if (!canHype(g)) return false;
    g.offer = '';
    show(g, now, { kind: 'hype', k: g.setup.emph, text: 'Timeout', ms: SHOW.hype });
  },
  skipHype(g) { g.offer = ''; },
  dead(g, { text }, now) { if (!text) return false; show(g, now, { kind: 'dead', text, ms: 0 }); },
  // The panel before the match. It stays until it is hidden or the first point is scored.
  pregame(g, _, now) { if (!beforeMatch(g)) return false; show(g, now, { kind: 'pregame', k: '', text: 'Pregame', ms: 0 }); },
  // Chooses the view during warmups, and takes the pregame panel down to show it.
  warm(g, { v }, now) {
    if (!beforeMatch(g) || !['', 'strip', 'bug'].includes(v)) return false;
    g.match.warm = v;
    if (g.pop?.kind === 'pregame') show(g, now, null);
  },
  // The panel between sets. It stays until it is hidden or the next point is scored.
  setBreak(g, _, now) { if (!betweenSets(g)) return false; show(g, now, { kind: 'break', k: '', text: 'Set break', ms: 0 }); },
  // The result after the match. It stays until it is hidden or a new match starts.
  final(g, _, now) { if (!g.match.done) return false; show(g, now, { kind: 'final', k: '', text: 'Final result', ms: 0 }); },
  clear(g, _, now) { show(g, now, null); },
  endSet(g, _, now) {
    const k = setWinner(g), m = g.match;
    if (!k) return false;
    remember(g, 'end of set');
    m[k].sets++;
    m.scores = [...(m.scores || []), { a: m.a.pts, b: m.b.pts }]; // a match saved by an older version has no list
    m.breakAt = now;
    if (m[k].sets >= setsNeeded(g)) { m.done = k; if (g.setup.startAt <= now) g.setup.startAt = 0; } // that start time has been used
    else {
      m.no++;
      for (const t of TEAMS) Object.assign(m[t], { pts: 0, to: g.setup.timeouts });
      m.first = m.serve = other(m.first); // first serve alternates; correct it with "Give serve"
    }
    m.last = null; m.why = '';
    endTimeout(g);
    show(g, now, null);
  },
  undo(g, _, now) {
    const p = g.past.pop();
    if (!p) return false;
    g.match = p.match; g.timer = p.timer && p.timer.end > now ? p.timer : null; g.offer = '';
    show(g, now, null);
  },
  fix(g, { k, field, by }, now) {
    if (!['pts', 'sets', 'to'].includes(field) || ![1, -1].includes(by)) return false;
    const v = g.match[k][field] + by, max = { pts: 99, sets: setsNeeded(g), to: g.setup.timeouts }[field];
    if (v < 0 || v > max) return false;
    if (field !== 'to') g.match.warm = 'bug';
    remember(g, 'correction');
    g.match[k][field] = v; g.match.last = null; g.match.why = '';
    show(g, now, null);
  },
  serve(g, { k }) {
    remember(g, 'server change');
    g.match.serve = k;
    if (!g.match.a.pts && !g.match.b.pts) g.match.first = k;
  },
  swap(g) { g.setup.left = other(g.setup.left); },
  newMatch(g, _, now) { remember(g, 'new match'); g.match = freshMatch(g.setup.timeouts); endTimeout(g); show(g, now, null); },
  preview(g, { k }, now) { show(g, now, { kind: 'big', k, text: 'Ace', ms: SHOW.big }); },
  setup(g, { patch }) {
    const s = g.setup, before = s.timeouts;
    if (!patch || typeof patch !== 'object') return false;
    for (const k of TEAMS) {
      const t = patch.teams?.[k];
      if (!t) continue;
      if (typeof t.full === 'string') s.teams[k].full = t.full.slice(0, 40);
      if (typeof t.short === 'string') s.teams[k].short = t.short.slice(0, 12);
      for (const c of ['p', 's']) if (PALETTE.some(x => x[1] === t[c])) s.teams[k][c] = t[c];
      if (ART_IDS.includes(t.art) || (typeof t.art === 'string' && ART_FILE.test(t.art))) s.teams[k].art = t.art;
    }
    if (['a', 'b', ''].includes(patch.emph)) s.emph = patch.emph;
    if (['full', 'short'].includes(patch.nbar)) s.nbar = patch.nbar;
    if ([1, 3, 5].includes(patch.best)) s.best = patch.best;
    for (const f of ['finalNote', 'pregameNote']) if (typeof patch[f] === 'string') s[f] = patch[f].trim().slice(0, 60);
    const num = (f, lo, hi) => { if (Number.isFinite(patch[f])) s[f] = Math.min(hi, Math.max(lo, Math.round(patch[f]))); };
    num('target', 5, 50); num('deciding', 5, 50); num('cap', 0, 99); num('timeouts', 0, 4); num('timeoutSecs', 5, 600); num('breakSecs', 0, 900); num('startAt', 0, 8e15);
    for (const f of Object.keys(EFFECTS)) if (typeof patch.fx?.[f] === 'boolean') s.fx[f] = patch.fx[f];
    if (s.timeouts !== before) for (const k of TEAMS) g.match[k].to = Math.max(0, s.timeouts - (before - g.match[k].to));
  },
};
const NEEDS_TEAM = ['point', 'timeout', 'fix', 'serve', 'preview'];

// Applies one action to the game in place. Returns true if something changed.
export function apply(g, action, now = Date.now()) {
  if (!action || !Object.hasOwn(ACTIONS, action.do)) return false;
  if (NEEDS_TEAM.includes(action.do) && !TEAMS.includes(action.k)) return false;
  const a = { ...action };
  if ('text' in a) a.text = typeof a.text === 'string' ? a.text.trim().slice(0, 60) : '';
  return ACTIONS[a.do](g, a, now) !== false;
}

// Takes down graphics whose time is up. The server calls this several times a second.
export function expire(g, now = Date.now()) {
  let changed = false;
  if (g.pop?.ms && now >= g.pop.at + g.pop.ms) { g.pop = null; changed = true; }
  if (g.timer && now >= g.timer.end + SHOW.timeoutLinger) { endTimeout(g); changed = true; }
  return changed;
}
