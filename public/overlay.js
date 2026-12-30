// Draws the score bug and graphics from the match state. It decides nothing: the server says what is on screen.
import { link } from './link.js';
import { ART } from '/shared/art.js';
import { clock, esc, look } from '/shared/look.js';
import { bugOn, goal, matchLength, name, order, startLeft, tag } from '/shared/rules.js';

const $ = id => document.getElementById(id);
const PREVIEW = location.search === '?preview'; // the setup page always wants to see the score bug
const drawn = {}; // last content of each part, so an unrelated update never restarts an animation
const once = (part, key, draw) => { const k = JSON.stringify(key); if (drawn[part] !== k) { drawn[part] = k; draw(); return true; } };
const seenTag = { a: ['', 0], b: ['', 0] };
let G = null, first = true, lastEvent = 0;

// Shrinks long names and messages until they fit their box.
const fit = () => {
  for (const e of document.querySelectorAll('.nm b,.tk b,.reg,.dead,.card .cn,.wt .cn,.cw')) {
    e.style.fontSize = '';
    let f = parseFloat(getComputedStyle(e).fontSize); const min = f * .2;
    const over = () => e.scrollWidth > e.clientWidth + 1 || (e.matches('.tk b') && !e.closest('.art') && e.offsetWidth > e.closest('.tk').clientWidth * .915);
    while (over() && f > min) { f *= .95; e.style.fontSize = `${f}px`; }
  }
};
// Uploaded graphics load ahead of time. Until one is ready, or if its file is gone, the built-in ball stands in.
const pics = {};
const preload = id => {
  if (!id.startsWith('file:') || pics[id]) return;
  const pic = pics[id] = new Image();
  pic.onload = () => { pic.ready = true; };
  pic.onerror = () => { delete pics[id]; }; // the next update tries again
  pic.src = `/art/${encodeURIComponent(id.slice(5))}`;
};
const design = id => {
  if (!id) return null;
  if (pics[id]?.ready) return c => `<img class="${c}" alt="" src="${esc(pics[id].src)}">`;
  const a = ART[id] || ART.ball;
  return c => `<svg class="${c}" viewBox="${a.box}"><path d="${a.d}"/></svg>`;
};
const styleOf = k => look(G.setup.teams[k]);
const secsLeft = () => Math.max(0, Math.ceil((G.timer.end - net.now()) / 1000));

function drawBar(bump) {
  const { match: m, setup: s, pop } = G;
  $('bar').innerHTML = order(G).map(k => {
    const t = m[k], hot = pop && pop.k === k && (pop.kind === 'big' || pop.kind === 'win' || (pop.kind === 'hype' && s.fx.panel));
    return `<div class="t ${hot ? 'hot' : ''} ${bump === k ? 'bump' : ''}" style="${styleOf(k)}"><div class="n"><div class="nm"><b>${esc(name(G, k, s.nbar))}</b>${m.serve === k && !m.done ? '<span class="srv"></span>' : ''}</div><div class="sb"><span>${Array.from({ length: s.timeouts }, (_, n) => `<i class="${n < t.to ? 'on' : ''}"></i>`).join('')}</span><span>Sets ${t.sets}</span></div></div><div class="sc"><span>${t.pts}</span></div></div>`;
  }).join('') + (m.done ? '<div class="st"><b>Final</b></div>' : `<div class="st"><b>Set ${m.no}</b><span>${matchLength(G)}</span><span>${goal(G)}</span></div>`);
}

// The row just above the bar: banners, the running timeout, set and match point tags.
function drawRow() {
  const { pop, timer } = G;
  let h = '';
  if (pop?.kind === 'dead') h = `<div class="dead">${esc(pop.text)}</div>`;
  else if (pop?.kind !== 'big' && pop?.kind !== 'win') h = order(G).map(k => {
    if (pop?.kind === 'banner' && pop.k === k) return `<div class="reg" style="${styleOf(k)}">${esc(pop.text)}</div>`;
    if (timer?.k === k) return `<div class="reg" style="${styleOf(k)};animation-delay:${Math.min(0, timer.at - net.now())}ms">Timeout<b id="tmr">${clock(secsLeft())}</b></div>`;
    const text = tag(G, k), seen = seenTag[k];
    if (text !== seen[0]) seenTag[k] = [text, Date.now()];
    const age = Date.now() - seenTag[k][1]; // pulses for about 3 seconds, then holds still
    return text ? `<div class="reg tag ${age < 3000 ? 'pulse' : ''}" style="${styleOf(k)};--d:${-age}ms">${text}</div>` : '<div class="gap"></div>';
  }).join('');
  $('pop').innerHTML = h + '<div class="gs"></div>';
  $('over').classList.toggle('up', !!$('pop').querySelector('.dead,.reg:first-child')); // something sits on the left team's corner
}

// Panels over the live camera: both teams before the match, then a scoreboard of every finished set.
const breakLeft = () => { const { match: m, setup: s } = G; return m.breakAt && s.breakSecs ? Math.ceil((m.breakAt + s.breakSecs * 1000 - net.now()) / 1000) : null; };
const breakText = () => { const n = breakLeft(); return n === null ? '' : n > 0 ? `Next set in ${clock(n)}` : 'Starting soon'; };
const startText = () => { const n = startLeft(G, net.now()); return n === null ? '' : n > 3600 ? `Starts at ${startClock()}` : n > 0 ? `Starts in ${clock(n)}` : 'About to start'; };
const startClock = () => new Date(G.setup.startAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const liveText = () => (G.pop?.kind === 'pregame' ? startText() : breakText()); // the part of a panel that keeps counting
const isCard = pop => ['pregame', 'break', 'final'].includes(pop?.kind);
function drawPregame() {
  const s = G.setup, timed = startLeft(G, net.now()) !== null;
  const half = k => { const art = design(s.teams[k].art); return `<div class="half" style="${styleOf(k)}"><span class="ca">${art ? art('') : ''}</span><b class="cn">${esc(name(G, k))}</b></div>`; };
  $('take').innerHTML = `<div class="card"><div class="ch"><b>Up next</b><span id="brk">${startText()}</span></div><div class="duo">${order(G).map(half).join('')}<i>vs</i></div><div class="cf">${esc(s.pregameNote)}<span>${[matchLength(G), timed ? startClock() : ''].filter(Boolean).join(' · ')}</span></div></div>`;
}
function drawCard() {
  const { match: m, setup: s, pop } = G, sets = m.scores || [], final = pop.kind === 'final';
  const row = k => {
    const o = k === 'a' ? 'b' : 'a', art = design(s.teams[k].art);
    return `<div class="cr" style="${styleOf(k)}"><span class="ca">${art ? art('') : ''}</span><b class="cn">${esc(name(G, k))}</b>${sets.map(x => `<span class="cs ${x[k] > x[o] ? 'w' : ''}">${x[k]}</span>`).join('')}<span class="ct">${m[k].sets}</span></div>`;
  };
  const w = m.done, head = final
    ? `<b>Final</b><span class="cw">${w ? `${esc(name(G, w))} wins ${m[w].sets}–${m[w === 'a' ? 'b' : 'a'].sets}` : ''}</span>`
    : `<b>End of set ${m.no - 1}</b><span id="brk">${breakText()}</span>`;
  const foot = final ? `${esc(s.finalNote)}<span>${matchLength(G)}</span>` : `Set ${m.no} up next<span>${goal(G)}</span>`;
  $('take').innerHTML = `<div class="card ${sets.length > 3 ? 'wide' : ''}"><div class="ch">${head}</div><div class="cl"><span class="cn"></span>${sets.map((_, i) => `<span class="cs">Set ${i + 1}</span>`).join('')}<span class="ct">Sets</span></div>${order(G).map(row).join('')}<div class="cf">${foot}</div></div>`;
}

// During warmups there is no score: either a clean picture, or a slim strip. A dead ball message uses the strip too.
const stripText = () => startText() || 'Warmups';
function drawStrip() {
  const { pop, match } = G, hidden = PREVIEW || bugOn(G) || isCard(pop);
  $('strip').innerHTML = hidden ? '' : pop?.kind === 'dead' ? `<div class="dead">${esc(pop.text)}</div>`
    : match.warm === 'strip' ? `${order(G).map(k => `<div class="wt" style="${styleOf(k)}"><b class="cn">${esc(name(G, k))}</b></div>`).join('')}<div class="ws" id="stm">${stripText()}</div>` : '';
}

function drawBig() {
  const { pop, setup } = G, big = pop && ['big', 'win', 'hype'].includes(pop.kind);
  $('glow').innerHTML = $('take').innerHTML = '';
  if (isCard(pop)) return pop.kind === 'pregame' ? drawPregame() : drawCard();
  if (!big) return;
  const art = design(setup.teams[pop.k].art);
  if (pop.kind === 'hype') {
    $('take').innerHTML = `<div class="hy" style="${styleOf(pop.k)}">${setup.fx.streaks ? BEATS.map(() => '<u></u><u></u>').join('') : ''}${setup.fx.rings ? BEATS.map(() => '<q></q>').join('') : ''}${art ? art('') : ''}<b>${esc(pop.text)}</b></div>`;
    if (setup.fx.glow) $('glow').innerHTML = `<i style="${styleOf(pop.k)}"></i>`;
    return;
  }
  const win = pop.kind === 'win', confetti = win ? Array.from({ length: 44 }, (_, i) => `<s style="left:${(i * 37) % 101}%;animation-delay:${.4 + (i * .29) % 2}s"></s>`).join('') : '';
  $('take').innerHTML = `<div class="tk ${art ? 'art' : ''} ${win ? 'win' : ''} ${order(G)[1] === pop.k ? 'r' : ''}" style="${styleOf(pop.k)}">${art ? art('ghost') : '<u></u><u></u><u></u><u></u><u></u>'}${confetti}${art ? art('ball') : ''}<div class="txt"><b>${esc(pop.text)}!</b>${pop.sub ? `<em>${esc(pop.sub)}</em>` : ''}</div></div>`;
}

// Big timeout: 17 even quarter notes at 120 beats per minute. Each beat is [number, strength].
const BPM = 120, LEAD = .55, BEATS = Array.from({ length: 17 }, (_, i) => [i, i === 16 ? 1.7 : i % 4 ? .6 : 1]);
const at = beat => (LEAD + beat * 60 / BPM) * 1000;
function pulse() {
  const bump = (q, amount) => { for (const e of document.querySelectorAll(q)) for (const [b, v] of BEATS) e.animate([{ scale: 1 }, { scale: 1 + amount * v, offset: .16, easing: 'ease-out' }, { scale: 1 }], { duration: b === 16 ? 700 : 400, delay: at(b) - 30 }); };
  bump('.hy b', .13); bump('.hy svg,.hy img', .2);
  const burst = (q, perBeat, frames) => { for (const [i, e] of document.querySelectorAll(q).entries()) { const [b, v] = BEATS[Math.floor(i / perBeat)]; e.animate(frames(v, i % perBeat ? 1 : -1), { duration: b === 16 ? 900 : 480, delay: at(b), easing: 'ease-out' }); } };
  burst('.hy q', 1, v => [{ scale: 1.3, opacity: .9 }, { scale: 2.6 + 1.6 * v, opacity: 0 }]);
  burst('.hy u', 2, (v, side) => [{ translate: `${side * 4}cqw 0`, opacity: .85 }, { translate: `${side * (34 + 12 * v)}cqw 0`, opacity: 0 }]);
  for (const e of document.querySelectorAll('#glow i')) for (const [b, v] of BEATS) e.animate([{ opacity: 0 }, { opacity: Math.min(1, .45 + .45 * v), offset: .14 }, { opacity: 0 }], { duration: b === 16 ? 900 : 460, delay: at(b) - 30 });
}
const pulseScore = () => { for (const e of document.querySelectorAll('#bar .hot .sc span')) for (const [b, v] of BEATS) e.animate([{ scale: 1 }, { scale: 1 + .22 * v, offset: .16, easing: 'ease-out' }, { scale: 1 }], { duration: b === 16 ? 700 : 400, delay: at(b) - 30 }); };

const net = link({
  role: 'overlay',
  onState(m) {
    G = m.game;
    for (const t of Object.values(G.setup.teams)) preload(t.art);
    // After a reload, skip a graphic that is already part way through instead of restarting it late.
    if (first && G.pop?.ms && m.now - G.pop.at > 1000) drawn.skip = G.pop.id;
    if (G.pop?.id === drawn.skip) G.pop = null;
    const { match, setup, pop, event } = G, bump = !first && event.id !== lastEvent ? event.k : '';
    first = false; lastEvent = event.id;
    const newBar = once('bar', [match, setup, pop], () => drawBar(bump));
    const newRow = once('row', [setup, G.timer, pop, tag(G, 'a'), tag(G, 'b')], drawRow);
    const newBig = once('big', [pop, setup, isCard(pop) && match], drawBig);
    const newStrip = once('strip', [setup, pop, match.warm, bugOn(G)], drawStrip);
    // A panel shows the same score, so the bar steps aside for it. It also waits out the warmups.
    $('over').classList.toggle('off', isCard(pop) || !(PREVIEW || bugOn(G)));
    if (newBar || newRow || newBig || newStrip) fit();
    if (pop?.kind === 'hype' && newBig) { pulse(); pulseScore(); }
  },
});
setInterval(() => { const e = $('stm'), t = e && stripText(); if (e && e.textContent !== t) e.textContent = t; }, 100);
setInterval(() => { const e = $('brk'), t = e && liveText(); if (e && e.textContent !== t) e.textContent = t; }, 100);
setInterval(() => { const e = $('tmr'); if (e && G?.timer) { const t = clock(secsLeft()); if (e.textContent !== t) e.textContent = t; } }, 100);
new ResizeObserver(fit).observe($('stage'));
document.fonts.ready.then(fit);
document.fonts.addEventListener('loadingdone', fit); // measure again once the real font replaces the stand-in
