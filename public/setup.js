import { link } from './link.js';
import { ART } from '/shared/art.js';
import { esc, tooAlike } from '/shared/look.js';
import { EFFECTS, PALETTE, name, order, startLeft, startMoment } from '/shared/rules.js';

const $ = id => document.getElementById(id);
let S = null, drawn = '', notice = '';
const net = link({
  onState(m) {
    S = m; status();
    const key = JSON.stringify([m.game.setup, m.rig, m.art, m.obs.scenes]);
    if (key !== drawn) { drawn = key; draw(); }
  },
  onStatus(s) { $('ask').hidden = s !== 'pin'; $('page').hidden = s === 'pin' || !S; if (s === 'lost') $('state').textContent = 'Connection to the control app lost. Reconnecting…'; if (s === 'pin') $('state').textContent = ''; },
  onNotice: t => say(t),
});
function say(t) { notice = t; status(); setTimeout(() => { if (notice === t) notice = ''; status(); }, 6000); }
const status = () => { if (S) $('state').textContent = notice || (S.obs.connected ? `OBS connected, showing "${S.obs.scene}"` : `${S.obs.error || 'Connecting to OBS'}. The score bug still works.`); };
const setup = patch => net.send('setup', { patch }), rig = patch => net.send('rig', { patch });
const options = (list, now) => list.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(now) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const field = (f, label, inner) => `<label>${label}${inner.replace('>', ` data-f="${f}">`)}</label>`;
const put = (el, html) => { if (el.contains(document.activeElement) && document.activeElement.matches('input,textarea')) return; el.innerHTML = html; }; // never redraw a box someone is typing in

const designs = now => {
  const list = [['', 'Stripes (generic)'], ...Object.entries(ART).map(([id, a]) => [id, a.name]), ...S.art.map(a => [a.id, a.name])];
  return list.some(([id]) => id === now) ? list : [...list, [now, 'File missing, using the volleyball']];
};
// Sends a graphic to the Mac, then picks it for that team.
async function upload(k, file) {
  if (file.size > 5 * 1024 * 1024) return say('That file is too big. The limit is 5 MB.');
  say(`Uploading ${file.name}…`);
  try {
    const r = await fetch(`/upload?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'x-pin': localStorage.getItem('pin') || '' }, body: file });
    const { id, error } = await r.json();
    if (!id) return say(error);
    if (setup({ teams: { [k]: { art: id } } })) say('Graphic uploaded and selected');
  } catch { say('The upload did not reach the Mac. Try again.'); }
}

function draw() {
  const g = S.game, s = g.setup, r = S.rig;
  $('page').hidden = false;
  $('warn').textContent = tooAlike(s.teams.a.p, s.teams.b.p) ? 'These primary colors look alike on screen. Try making one team’s secondary color its primary.' : '';
  put($('teams'), order(g).map((k, i) => { const t = s.teams[k];
    return `<section data-k="${k}"><h2>${i ? 'Right' : 'Left'} team</h2><label>Full name<input data-t="full" maxlength="40" value="${esc(t.full)}"></label><label>Short name<input data-t="short" maxlength="12" value="${esc(t.short)}"></label><label>Full-screen graphic<select data-t="art">${options(designs(t.art), t.art)}</select></label><label>Upload a graphic (SVG or PNG)<input type="file" accept=".svg,.png" data-up></label><button data-do="preview" data-k="${k}">Preview graphic</button>${[['p', 'Primary color'], ['s', 'Secondary color']].map(([c, label]) => `<h3>${label}</h3><div class="sw" role="group" aria-label="${label}">${PALETTE.map(([n, v]) => `<button title="${n}" aria-label="${n}" aria-pressed="${t[c] === v}" data-c="${c}" data-v="${v}" style="background:${v}"></button>`).join('')}</div>`).join('')}</section>`; }).join(''));
  const num = (f, label, lo, hi) => field(f, label, `<input type="number" min="${lo}" max="${hi}" value="${s[f]}">`);
  put($('match'), field('emph', 'Emphasized team', `<select>${options([['a', name(g, 'a')], ['b', name(g, 'b')], ['', 'None, treat both the same']], s.emph)}</select>`)
    + field('nbar', 'Name in the bar', `<select>${options([['full', 'Full name'], ['short', 'Short name']], s.nbar)}</select>`)
    + field('best', 'Match length', `<select data-num>${options([[1, 'One set'], [3, 'Best of 3'], [5, 'Best of 5']], s.best)}</select>`)
    + num('target', 'Points to win a set', 5, 50) + num('deciding', 'Points in the deciding set', 5, 50) + num('cap', 'Point cap (0 for none)', 0, 99) + num('timeouts', 'Timeouts per set', 0, 4) + num('timeoutSecs', 'Timeout countdown (seconds)', 5, 600) + num('breakSecs', 'Set break countdown (seconds, 0 for none)', 0, 900)
    + field('startAt', 'Start time (optional)', `<input type="time" value="${startLeft(g, net.now()) === null ? '' : new Date(s.startAt).toTimeString().slice(0, 5)}">`)
    + field('pregameNote', 'Line before the match', `<input maxlength="60" value="${esc(s.pregameNote)}">`)
    + field('finalNote', 'Closing line after the match', `<input maxlength="60" value="${esc(s.finalNote)}">`));
  put($('fx'), Object.entries(EFFECTS).map(([id, n]) => `<label class="chk"><input type="checkbox" data-x="${id}" ${s.fx[id] ? 'checked' : ''}>${n}</label>`).join(''));
  const key = (id, label) => `<label>${label}<input data-key="${id}" value="${esc(r.keys[id])}" readonly></label>`;
  put($('cams'), r.cams.map((c, i) => { const known = S.obs.scenes.includes(c.scene) || !c.scene;
    return `<div data-cam="${i}"><b>Camera ${i + 1}</b><label>Name<input data-cl maxlength="16" value="${esc(c.label)}"></label><label>OBS scene<select data-cs>${options([['', 'Not used'], ...(known ? [] : [[c.scene, `${c.scene} (not in OBS now)`]]), ...S.obs.scenes.map(n => [n, n])], c.scene)}</select></label>${key(`cam${i + 1}`, 'Key')}</div>`; }).join(''));
  put($('keys'), ['a', 'b'].map(k => key(`point${k.toUpperCase()}`, `Point, ${esc(name(g, k, 'short'))}`) + key(`timeout${k.toUpperCase()}`, `Timeout, ${esc(name(g, k, 'short'))}`)).join(''));
  if (document.activeElement !== $('msgs')) $('msgs').value = r.messages.join('\n');
}
$('page').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.c) setup({ teams: { [b.closest('section').dataset.k]: { [d.c]: d.v } } });
  else if (d.do === 'newMatch' && !confirm('Start a new match at 0–0? Undo on the phone can bring this one back.')) return;
  else if (d.do) net.send(d.do, { k: d.k });
};
$('page').oninput = e => { const d = e.target.dataset; if (d.t && d.t !== 'art') setup({ teams: { [e.target.closest('section').dataset.k]: { [d.t]: e.target.value } } }); };
$('page').onchange = e => {
  const el = e.target, d = el.dataset;
  if ('up' in d) { const file = el.files[0], k = el.closest('section').dataset.k; el.blur(); if (file) upload(k, file); }
  else if (d.t === 'art') setup({ teams: { [el.closest('section').dataset.k]: { art: el.value } } });
  else if (d.f === 'startAt') setup({ startAt: startMoment(el.value, net.now()) });
  else if (d.f) { if (el.type === 'number' && el.value === '') return; setup({ [d.f]: el.type === 'number' || 'num' in d ? +el.value : el.value }); }
  else if (d.x) setup({ fx: { [d.x]: el.checked } });
  else if ('cl' in d || 'cs' in d) { const cams = S.rig.cams.map(() => ({})); cams[el.closest('[data-cam]').dataset.cam] = 'cl' in d ? { label: el.value } : { scene: el.value }; rig({ cams }); }
  else if (el.id === 'msgs') rig({ messages: el.value.split('\n') });
};
$('page').addEventListener('focusout', () => setTimeout(() => S && draw(), 50)); // catch up on anything skipped while typing
$('page').addEventListener('keydown', e => { const id = e.target.dataset.key; if (!id || e.key === 'Tab') return; e.preventDefault(); if (e.repeat) return; e.target.value = e.key.toLowerCase(); e.target.blur(); rig({ keys: { [id]: e.key } }); });
$('ask').onsubmit = e => { e.preventDefault(); net.setPin($('pin').value); };
