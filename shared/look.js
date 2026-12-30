// Colour maths: every shade and text colour comes from a team's primary (p) and secondary (s) colours.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (x, y, t) => { const b = rgb(y); return hex(rgb(x).map((v, i) => v + (b[i] - v) * t)); };
const lum = h => { const [r, g, b] = rgb(h).map(v => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
const ink = (...bg) => { const worst = c => Math.min(...bg.map(b => contrast(c, b))); return worst('#ffffff') >= worst('#111111') ? '#ffffff' : '#111111'; };

// Returns CSS variables: g panel gradient, i text on it, a accent, s score box, si its text,
// b accent gradient, bi text on it, p raw primary, tb solid colour for text outlines.
export function look(t) {
  const light = lum(t.p) > .5;
  const g1 = light ? t.p : mix(t.p, '#000000', .3), g2 = light ? mix(t.p, '#000000', .13) : mix(t.p, '#ffffff', .05);
  const i = ink(g1, g2);
  const a = Math.min(contrast(t.s, g1), contrast(t.s, g2)) >= 1.7 ? t.s : i; // fall back if the secondary would vanish
  const s = light ? mix(t.p, '#000000', .22) : mix(t.p, '#000000', .5);
  const b2 = lum(a) > .5 ? mix(a, '#000000', .1) : mix(a, '#ffffff', .12);
  const bi = Math.min(contrast(t.p, a), contrast(t.p, b2)) >= 4 ? t.p : ink(a, b2);
  return `--p:${t.p};--tb:${contrast(i, g1) > 2 ? mix(g1, g2, .5) : g1};--g:linear-gradient(100deg,${g1},${g2});--i:${i};--a:${a};--s:${s};--si:${ink(s)};--b:linear-gradient(100deg,${a},${b2});--bi:${bi}`;
}
export const tooAlike = (x, y) => Math.hypot(...rgb(x).map((v, i) => v - rgb(y)[i])) < 70;
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const clock = secs => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
