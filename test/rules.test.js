import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, bugOn, canHype, expire, goal, matchLength, newGame, setWinner, startLeft, startMoment, tag } from '../shared/rules.js';

const T = 1_000_000;
const at = (a, b, change = {}) => { const g = newGame(); Object.assign(g.setup, change); g.match.a.pts = a; g.match.b.pts = b; return g; };
const point = (g, k, now = T) => apply(g, { do: 'point', k }, now);

test('a point scores, moves the serve and can be undone', () => {
  const g = at(3, 4);
  g.match.serve = 'b';
  assert.ok(point(g, 'a'));
  assert.equal(g.match.a.pts, 4); assert.equal(g.match.serve, 'a');
  apply(g, { do: 'undo' }, T);
  assert.equal(g.match.a.pts, 3); assert.equal(g.match.serve, 'b');
});
test('sets are won by two, and the target line says so from 24-24', () => {
  const g = at(24, 23);
  assert.equal(goal(g), 'First to 25'); assert.equal(tag(g, 'a'), 'Set point');
  point(g, 'b'); assert.equal(goal(g), 'Win by 2'); assert.equal(tag(g, 'a'), '');
  point(g, 'a'); assert.equal(setWinner(g), ''); assert.equal(tag(g, 'a'), 'Set point');
  point(g, 'a'); assert.equal(setWinner(g), 'a'); assert.equal(g.pop.kind, 'win'); assert.equal(g.pop.sub, '26–24');
  assert.equal(point(g, 'a'), false, 'no more points until the set is confirmed');
});
test('the match length line follows the setup, and is empty for a single set', () => {
  assert.deepEqual([3, 5, 1].map(best => matchLength(at(0, 0, { best }))), ['Best of 3', 'Best of 5', '']);
});
test('a team can use a built-in or uploaded graphic, and nothing else', () => {
  const g = at(0, 0), pick = art => { apply(g, { do: 'setup', patch: { teams: { a: { art } } } }, T); return g.setup.teams.a.art; };
  assert.equal(pick('file:my-club.svg'), 'file:my-club.svg');
  for (const bad of ['file:../config.json', 'file:a/b.svg', 'file:x.html', 'file:"x.svg', 'nope', 7]) assert.equal(pick(bad), 'file:my-club.svg');
  assert.equal(pick('ball'), 'ball'); assert.equal(pick(''), '');
});
test('a point cap ends the set with a one point lead', () => {
  const g = at(26, 26, { cap: 27 });
  assert.equal(tag(g, 'b'), 'Set point');
  point(g, 'b'); assert.equal(setWinner(g), 'b');
});
test('confirming a set resets points and timeouts, and the deciding set goes to 15', () => {
  const g = at(24, 10);
  apply(g, { do: 'timeout', k: 'a' }, T); point(g, 'a'); apply(g, { do: 'endSet' }, T);
  assert.deepEqual([g.match.no, g.match.a, g.match.serve], [2, { pts: 0, sets: 1, to: 2 }, 'b']);
  g.match.b.pts = 24; assert.equal(tag(g, 'b'), 'Set point'); point(g, 'b'); apply(g, { do: 'endSet' }, T);
  assert.equal(goal(g), 'First to 15');
  g.match.a.pts = 14; assert.equal(tag(g, 'a'), 'Match point'); point(g, 'a');
  assert.equal(g.pop.text, 'Match win'); assert.equal(g.pop.sub, 'Sets 2–1');
  apply(g, { do: 'endSet' }, T); assert.equal(g.match.done, 'a'); assert.equal(point(g, 'b'), false);
});
test('the pregame panel shows only before the first point', () => {
  const g = at(0, 0);
  assert.ok(apply(g, { do: 'pregame' }, T)); assert.equal(g.pop.kind, 'pregame'); assert.equal(expire(g, T + 9e6), false);
  point(g, 'a'); assert.equal(g.pop, null); assert.equal(apply(g, { do: 'pregame' }, T), false);
});
test('the score bug waits out the warmups, then stays for good', () => {
  const g = at(0, 0), act = (o, x) => apply(g, { do: o, ...x }, T);
  assert.equal(bugOn(g), false); assert.equal(act('warm', { v: 'nope' }), false);
  act('pregame'); act('warm', { v: 'strip' }); assert.equal(g.pop, null); assert.equal(g.match.warm, 'strip'); assert.equal(bugOn(g), false);
  point(g, 'a'); assert.equal(bugOn(g), true); assert.equal(act('warm', { v: '' }), false, 'not once play has started');
  act('undo'); assert.equal(g.match.a.pts, 0); assert.equal(bugOn(g), true, 'undoing the first point keeps it up');
  act('newMatch'); assert.equal(bugOn(g), false);
  act('warm', { v: 'bug' }); assert.equal(bugOn(g), true);
  act('newMatch'); act('timeout', { k: 'b' }); assert.equal(bugOn(g), true, 'a timeout needs its countdown');
});
test('a start time is optional, counts down, and is not carried into a later match', () => {
  const now = new Date(2026, 5, 6, 18, 0).getTime(), g = at(0, 0), set = startAt => apply(g, { do: 'setup', patch: { startAt } }, now);
  assert.equal(startLeft(g, now), null);
  set(startMoment('18:30', now)); assert.equal(startLeft(g, now), 1800);
  assert.equal(startLeft(g, now + 40 * 60_000), 0); assert.equal(startLeft(g, now + 100 * 60_000), null, 'an old time is ignored');
  assert.equal(startMoment('09:00', now), new Date(2026, 5, 7, 9, 0).getTime(), 'long past means tomorrow');
  set(startMoment('', now)); assert.equal(startLeft(g, now), null);
  const played = at(24, 0, { best: 1, deciding: 25, startAt: T - 5 }); point(played, 'a'); apply(played, { do: 'endSet' }, T); assert.equal(played.setup.startAt, 0);
});
test('the set break panel shows between sets only, and set scores are kept', () => {
  const g = at(24, 20), act = (o, now = T) => apply(g, { do: o }, now);
  assert.equal(act('setBreak'), false);
  point(g, 'a'); act('endSet', T + 5);
  assert.deepEqual(g.match.scores, [{ a: 25, b: 20 }]); assert.equal(g.match.breakAt, T + 5);
  assert.ok(act('setBreak')); assert.equal(g.pop.kind, 'break');
  assert.equal(expire(g, T + 9e6), false, 'it stays up'); point(g, 'b'); assert.equal(g.pop, null);
  assert.equal(act('setBreak'), false, 'not once the set has started');
  act('undo'); act('undo'); assert.deepEqual(g.match.scores, []); assert.equal(g.match.a.pts, 25);
  delete g.match.scores; act('endSet'); assert.equal(g.match.scores.length, 1, 'a match saved by an older version');
});
test('the final panel needs a finished match and stays until a new one', () => {
  const g = at(24, 20, { best: 1, target: 25, deciding: 25 }), act = o => apply(g, { do: o }, T);
  point(g, 'a'); assert.equal(act('final'), false, 'not before the score is confirmed');
  act('endSet'); assert.equal(g.match.done, 'a'); assert.equal(act('setBreak'), false);
  assert.ok(act('final')); assert.equal(g.pop.kind, 'final'); assert.deepEqual(g.match.scores, [{ a: 25, b: 20 }]);
  assert.equal(expire(g, T + 9e6), false); act('newMatch'); assert.equal(g.pop, null); assert.deepEqual(g.match.scores, []);
});
test('only the emphasized team\'s own successes go big', () => {
  const g = at(1, 1);
  assert.equal(apply(g, { do: 'reason', text: 'Ace', earned: true }, T), false, 'needs a point first');
  point(g, 'a');
  apply(g, { do: 'reason', text: 'Ace', earned: true }, T); assert.equal(g.pop.kind, 'big');
  apply(g, { do: 'reason', text: 'Net', earned: false }, T); assert.equal(g.pop.kind, 'banner');
  point(g, 'b'); apply(g, { do: 'reason', text: 'Kill', earned: true }, T); assert.equal(g.pop.kind, 'banner');
});
test('an error shows above the team that made it, and a custom reason goes where it is put', () => {
  const g = at(1, 1), shown = o => { apply(g, { do: 'reason', ...o }, T); return [g.pop.kind, g.pop.k]; };
  point(g, 'a');
  assert.deepEqual(shown({ text: 'Net' }), ['banner', 'b']);
  assert.deepEqual(shown({ text: 'Custom', k: 'a' }), ['banner', 'a']); assert.deepEqual(shown({ text: 'Custom', k: 'b' }), ['banner', 'b']);
  assert.deepEqual(shown({ text: 'Custom', earned: true }), ['big', 'a']); assert.deepEqual(shown({ text: 'Custom', k: 'nope' }), ['banner', 'b']);
  point(g, 'b');
  assert.deepEqual(shown({ text: 'Out' }), ['banner', 'a']); assert.deepEqual(shown({ text: 'Kill', earned: true }), ['banner', 'b']);
});
test('a timeout counts down, lingers three seconds, then clears itself', () => {
  const g = at(1, 1, { timeoutSecs: 30 });
  apply(g, { do: 'timeout', k: 'a' }, T);
  assert.equal(g.match.a.to, 1); assert.equal(g.timer.end, T + 30_000); assert.equal(canHype(g), false);
  assert.equal(expire(g, T + 32_900), false); assert.equal(expire(g, T + 33_000), true); assert.equal(g.timer, null);
});
test('the big timeout graphic is offered only for the opponent, and leaves the countdown up', () => {
  const g = at(1, 1);
  apply(g, { do: 'timeout', k: 'b' }, T); assert.ok(canHype(g));
  apply(g, { do: 'hype' }, T); assert.equal(g.pop.kind, 'hype'); assert.equal(g.pop.k, 'a'); assert.equal(canHype(g), false);
  expire(g, T + 9_400); assert.equal(g.pop, null); assert.equal(g.timer.k, 'b');
  point(g, 'a', T + 20_000); assert.equal(g.timer, null, 'the next point clears it');
  apply(g, { do: 'undo' }, T + 21_000); assert.equal(g.timer.k, 'b', 'undoing a mis-tap brings it back');
});
test('timeouts run out', () => {
  const g = at(1, 1);
  assert.ok(apply(g, { do: 'timeout', k: 'a' }, T)); assert.ok(apply(g, { do: 'timeout', k: 'a' }, T)); assert.equal(apply(g, { do: 'timeout', k: 'a' }, T), false);
});
test('a dead ball banner stays until cleared', () => {
  const g = at(1, 1);
  apply(g, { do: 'dead', text: ' Injury timeout ' }, T); assert.equal(g.pop.text, 'Injury timeout');
  assert.equal(expire(g, T + 9e6), false); apply(g, { do: 'clear' }, T); assert.equal(g.pop, null);
});
test('a new match can be undone', () => {
  const g = at(20, 18); apply(g, { do: 'newMatch' }, T); assert.equal(g.match.a.pts, 0);
  apply(g, { do: 'undo' }, T); assert.equal(g.match.a.pts, 20);
});
test('bad input changes nothing', () => {
  const g = at(1, 1), before = JSON.stringify(g);
  for (const a of [null, {}, { do: 'constructor' }, { do: 'point', k: 'c' }, { do: 'fix', k: 'a', field: 'x', by: 1 }, { do: 'fix', k: 'a', field: 'pts', by: 9 }, { do: 'dead', text: {} }]) assert.equal(apply(g, a, T), false);
  assert.equal(JSON.stringify(g), before);
  apply(g, { do: 'setup', patch: { teams: { a: { p: 'red;}', s: '#d1202f' } }, target: 'x', best: 4 } }, T);
  assert.equal(g.setup.teams.a.p, '#141414'); assert.equal(g.setup.target, 25); assert.equal(g.setup.best, 3);
});
