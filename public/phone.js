// The scoring screen. Sends button presses to the Mac and draws whatever state comes back.
import { link } from './link.js';
import { clock, esc, look } from '/shared/look.js';
import { EARNED, ERRORS, beforeMatch, betweenSets, canHype, goal, name, order, setWinner, tag, winsMatch } from '/shared/rules.js';

const $ = id => document.getElementById(id);
let S = null, G = null, was = {}, hit = '', drawn = '', hideNotice = 0;

const net = link({
  onState(m) {
    S = m; G = m.game;
    for (const k of ['a', 'b']) { if (k in was && G.match[k].pts > was[k]) hit = k; was[k] = G.match[k].pts; }
    // Redraw only when something changed, so a button is never replaced under a finger.
    const key = JSON.stringify([m.game, m.rig, m.obs]); if (key !== drawn) { drawn = key; draw(); }
  },
  onStatus(s) {
    $('ask').hidden = s !== 'pin'; $('lost').hidden = s !== 'lost'; document.body.classList.toggle('lost', s !== 'ok');
  },
  onNotice(text) { $('notice').textContent = text; $('notice').hidden = false; clearTimeout(hideNotice); hideNotice = setTimeout(() => { $('notice').hidden = true; }, 4000); },
});
const styleOf = k => look(G.setup.teams[k]), short = k => esc(name(G, k, 'short'));
const liveCam = () => S.rig.cams.findIndex(c => c.scene && c.scene === S.obs.scene);

function team(k, side) {
  const m = G.match, t = m[k], stop = setWinner(G) || m.done, label = tag(G, k);
  return `<div class="team ${side} ${hit === k ? 'hit' : ''}" style="${styleOf(k)}">${label ? `<div class="tag">${label}</div>` : ''}<button class="pt" data-do="point" data-k="${k}" ${stop ? 'disabled' : ''} aria-label="Point for ${esc(name(G, k))}, now ${t.pts}"><span class="nm">${short(k)}${m.serve === k && !m.done ? '<span class="srv"></span>' : ''}</span><span class="sc">${t.pts}</span><span class="inf">Sets ${t.sets}</span></button><button class="to" data-do="timeout" data-k="${k}" ${t.to && !stop ? '' : 'disabled'}>Timeout ${Array.from({ length: G.setup.timeouts }, (_, n) => `<i class="${n < t.to ? 'on' : ''}"></i>`).join('')}</button></div>`;
}
function middle() {
  const m = G.match, w = setWinner(G);
  if (m.done) return `<div class="end" style="${styleOf(m.done)}"><b>${short(m.done)} wins the match</b>${G.pop?.kind === 'final' ? '<button class="go" data-do="clear">Hide final graphic</button>' : '<button class="go" data-do="final">Show final graphic</button>'}<button data-do="newMatch">Start new match</button></div>`;
  if (w) return `<div class="end" style="${styleOf(w)}"><b>${short(w)} wins set ${m.no}, ${m[w].pts}–${m[w === 'a' ? 'b' : 'a'].pts}</b><button class="go" data-do="endSet">${winsMatch(G, w) ? 'Confirm final score' : 'Start next set'}</button><button data-do="swap">Swap left and right</button></div>`;
  if (canHype(G)) return `<div class="end" style="${styleOf(G.offer)}"><b>${short(G.offer)} timeout <span data-left></span></b><button class="go" data-do="hype">Play big timeout graphic</button><button data-do="skipHype">Skip</button></div>`;
  if (beforeMatch(G)) {
    const now = G.pop?.kind === 'pregame' ? 'pregame' : m.warm || '', views = [['pregame', 'Pregame graphic'], ['strip', 'Names and countdown'], ['', 'Clean picture'], ['bug', 'Score bug']];
    return `<div class="end" style="${styleOf(order(G)[0])}"><b>Warmups: viewers see</b><div class="views">${views.map(([v, label]) => `<button class="${v === now ? 'go' : ''}" aria-pressed="${v === now}" ${v === 'pregame' ? 'data-do="pregame"' : `data-do="warm" data-v="${v}"`}>${label}</button>`).join('')}</div><button data-do="swap">Swap left and right</button></div>`;
  }
  if (betweenSets(G)) return `<div class="end" style="${styleOf(order(G)[0])}"><b>Set ${m.no} is next</b>${G.pop?.kind === 'break' ? '<button class="go" data-do="clear">Hide set break graphic</button>' : '<button class="go" data-do="setBreak">Show set break graphic</button>'}<button data-do="swap">Swap left and right</button></div>`;
  const l = m.last, off = l ? '' : 'disabled', reason = (r, earned) => `<button data-reason="${r}" ${earned ? 'data-earned' : ''} class="${m.why === r ? 'sel' : ''}" ${off}>${r}</button>`;
  return `<div class="mid ${l ? '' : 'off'}" style="${styleOf(l || order(G)[0])}"><h3>${l ? `Point ${short(l)}. Add a reason?` : 'Score a point to add a reason'}</h3><div class="gr earn">${EARNED.map(r => reason(r, true)).join('')}</div><div class="gr err">${ERRORS.map(r => reason(r)).join('')}<button data-sheet="own" ${off}>Custom</button></div></div>`;
}
function draw() {
  const m = G.match, cam = liveCam(), [l, r] = order(G);
  const slot = G.pop ? `<button class="show" data-do="clear">Hide graphic<small>${esc(G.pop.text)}</small></button>` : G.timer ? '<button class="show" data-do="clearTimeout">Clear timeout<small data-left></small></button>' : '<button data-sheet="dead">Dead ball<small>show a message</small></button>';
  $('ui').innerHTML = `<div class="top"><span class="dot ok">Mac</span><span class="dot ${S.obs.connected ? 'ok' : 'bad'}">OBS</span>${S.obs.connected ? `<span class="live">${cam < 0 ? esc(S.obs.scene) : `${cam + 1} ${esc(S.rig.cams[cam].label)}`}</span>` : ''}<span class="set">${m.done ? 'Final' : `Set ${m.no}, ${goal(G).toLowerCase()}`}</span></div>${team(l, 'l')}${team(r, 'r')}${middle()}<div class="bot"><button data-do="undo" ${G.undo ? '' : 'disabled'}>Undo<small>${esc(G.undo || 'nothing yet')}</small></button>${slot}<button data-sheet="fix">Fix<small>score, server</small></button></div>`;
  hit = '';
  const line = (k, label, field, v) => `<div class="ln">${label}<span><button data-do="fix" data-k="${k}" data-field="${field}" data-by="-1" aria-label="${label} down">−</button><b>${v}</b><button data-do="fix" data-k="${k}" data-field="${field}" data-by="1" aria-label="${label} up">+</button></span></div>`;
  $('fx').innerHTML = order(G).map(k => `<section style="${styleOf(k)}"><b>${esc(name(G, k))}</b>${line(k, 'Points', 'pts', m[k].pts)}${line(k, 'Sets', 'sets', m[k].sets)}${line(k, 'Timeouts left', 'to', m[k].to)}<button style="margin-top:6px;width:100%" data-do="serve" data-k="${k}">${m.serve === k ? 'Serving now' : 'Give serve'}</button></section>`).join('');
  const last = m.last, off = last ? '' : 'disabled';
  $('ownat').innerHTML = order(G).map(k => `<button data-own="${k}" style="${styleOf(k)};background:var(--g);color:var(--i);border-top:5px solid var(--a)" ${off}>Show above ${short(k)}</button>`).join('')
    + (last && last === G.setup.emph ? `<button class="go" data-own="big">Big graphic for ${short(last)}</button>` : '');
  $('msgs').innerHTML = S.rig.messages.map(t => `<button data-dead="${esc(t)}">${esc(t)}</button>`).join('');
  tick();
}
const tick = () => { if (!G?.timer) return; const t = clock(Math.max(0, Math.ceil((G.timer.end - net.now()) / 1000))); for (const e of document.querySelectorAll('[data-left]')) if (e.textContent !== t) e.textContent = t; };
setInterval(tick, 100);

const sheet = id => { for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== `s-${id}`; };
$('app').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if ('x' in d) sheet('');
  else if (d.sheet) sheet(d.sheet);
  else if (d.own) {
    const text = $('owntxt').value.trim();
    if (!text) return $('owntxt').focus();
    if (net.send('reason', d.own === 'big' ? { text, earned: true } : { text, k: d.own })) { $('owntxt').value = ''; sheet(''); }
  }
  else if (d.reason) net.send('reason', { text: d.reason, earned: 'earned' in d });
  else if (d.dead) { net.send('dead', { text: d.dead }); sheet(''); }
  else if (d.do === 'newMatch' && !G.match.done && !confirm('Start a new match? Undo can bring this one back.')) return;
  else if (d.do) { net.send(d.do, { k: d.k, v: d.v, field: d.field, by: +d.by }); if (d.do === 'newMatch') sheet(''); }
};
$('deadgo').onclick = () => { const text = $('deadtxt').value.trim(); if (text) { net.send('dead', { text }); sheet(''); } };
$('ask').onsubmit = e => { e.preventDefault(); net.setPin($('pin').value); };

// External controller: a keypad paired to this phone types ordinary keys. The setup page chooses which key does what.
const KEYS = { pointA: ['point', { k: 'a' }], pointB: ['point', { k: 'b' }], timeoutA: ['timeout', { k: 'a' }], timeoutB: ['timeout', { k: 'b' }] };
for (let n = 1; n <= 5; n++) KEYS[`cam${n}`] = ['cam', { n }];
addEventListener('keydown', e => {
  if (!S || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input')) return;
  const job = Object.keys(KEYS).find(j => S.rig.keys[j] && S.rig.keys[j] === e.key.toLowerCase());
  if (job) { e.preventDefault(); net.send(...KEYS[job]); }
});
