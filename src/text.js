// Bytes, base64 and one agreed way to write any JSON value down (RFC 8785), so that the same facts give the same bytes.
export class Trouble extends Error { constructor(code, say, more) { super(say); this.name = 'UnfakeableError'; this.code = code; Object.assign(this, more); } }
export const fail = (code, say, more) => { throw new Trouble(code, say, more); };
export const bytes = text => new TextEncoder().encode(text);

export function to64(b) { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }
export function from64(text, length) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4) return null;
  const s = atob(text), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return (length !== undefined && out.length !== length) || btoa(s) !== text ? null : out;
}
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

const lonely = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const words = s => lonely.test(s) ? fail('value', 'That text holds half a character, so it can’t be written down exactly.') : JSON.stringify(s);
export function canonical(v, deep = 0) {
  if (deep > 100) fail('value', 'That value is nested more than 100 deep, or contains itself.');
  if (v === null || v === true || v === false) return String(v);
  if (typeof v === 'string') return words(v);
  if (typeof v === 'number') return Number.isFinite(v) ? JSON.stringify(v) : fail('value', `${v} can’t be written in JSON.`);
  if (Array.isArray(v)) return `[${Array.from(v, x => canonical(x, deep + 1)).join(',')}]`;
  if (typeof v === 'object') {
    const kind = Object.getPrototypeOf(v);
    if (kind !== null && Object.getPrototypeOf(kind) !== null) fail('value', `Turn ${v instanceof Date ? 'dates' : 'special objects'} into plain text or numbers first.`);
    return `{${Object.keys(v).sort().map(k => `${words(k)}:${canonical(v[k], deep + 1)}`).join(',')}}`;
  }
  return fail('value', `A record holds text, numbers, true, false, null, lists and plain objects, not ${typeof v}.`);
}

// JSON.parse quietly keeps the last of two equal names. A reader might look at the first, so refuse both.
export function parse(text) {
  let v; try { v = JSON.parse(text); } catch { fail('not-json', 'That isn’t a whole JSON file. Part of it may be missing.'); }
  const stack = []; let i = 0;
  const string = () => { const from = i++; while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1; i++; return text.slice(from, i); };
  while (i < text.length) {
    const c = text[i];
    if (c === '"') {
      const raw = string();
      const top = stack[stack.length - 1];
      if (top && top.name) { const k = JSON.parse(raw); if (top.seen.has(k)) fail('twice', `The name “${k}” is written twice in one place, so it could be read two ways.`); top.seen.add(k); top.name = false; }
    } else { if (c === '{') stack.push({ seen: new Set(), name: true }); else if (c === '[') stack.push({}); else if (c === '}' || c === ']') stack.pop(); else if (c === ',') { const top = stack[stack.length - 1]; if (top.seen) top.name = true; } i++; }
  }
  return v;
}
