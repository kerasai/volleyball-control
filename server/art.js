// Graphics uploaded on the setup page. They stay in art/ on this Mac, are never committed and never overwritten.
import { readdirSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ART_FILE } from '../shared/rules.js';

export const MAX_ART = 5 * 1024 * 1024;
const refuse = (status, text) => Object.assign(new Error(text), { status });

// Checks what the file really is, whatever its name says.
const kind = body => {
  if (body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  const text = body.toString('utf8');
  return /^\uFEFF?\s*</.test(text) && /<svg[\s>]/i.test(text) ? 'svg' : '';
};

export function artStore(dir) {
  const list = () => {
    let files = []; try { files = readdirSync(dir); } catch { /* no uploads yet */ }
    return files.filter(f => ART_FILE.test(`file:${f}`)).sort().map(f => {
      const name = f.replace(/\.\w+$/, '').replaceAll('-', ' ');
      return { id: `file:${f}`, name: name[0].toUpperCase() + name.slice(1) };
    });
  };
  return {
    list,
    read: file => { if (!ART_FILE.test(`file:${file}`)) throw refuse(404, 'Not found'); return readFile(join(dir, file)); },
    async add(name, body) {
      const ext = kind(body);
      if (!ext) throw refuse(415, 'That file is not an SVG or PNG image');
      for (const a of list()) if (body.equals(await readFile(join(dir, a.id.slice(5))))) return a.id; // the same picture again
      const base = String(name).replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '') || 'graphic';
      await mkdir(dir, { recursive: true });
      for (let n = 1; ; n++) {
        const file = `${base}${n > 1 ? `-${n}` : ''}.${ext}`;
        try { await writeFile(join(dir, file), body, { flag: 'wx' }); return `file:${file}`; } catch (e) { if (e.code !== 'EEXIST') throw e; }
      }
    },
  };
}

export async function readBody(req, max) {
  const tooBig = () => refuse(413, `That file is too big. The limit is ${max / 1024 / 1024} MB.`);
  if (+req.headers['content-length'] > max) throw tooBig();
  const parts = []; let size = 0;
  for await (const p of req) { size += p.length; if (size > max) throw tooBig(); parts.push(p); }
  return Buffer.concat(parts);
}
