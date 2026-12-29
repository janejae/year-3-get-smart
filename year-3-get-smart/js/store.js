// The pupil's scores, words and emails. Saved online when logged in, or on this device when not.
import * as cloud from './cloud.js';
const blank = () => ({ v: 1, done: {}, words: {}, emails: {} });
export let data = blank();
export let user = null;
export let saveState = '';
const key = () => 'y3-' + (user ? user.uid : 'guest');
const local = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem(k); } catch { } } };

export function merge(a, b) {
  const o = blank();
  for (const s of [a, b]) {
    if (!s) continue;
    for (const [k, x] of Object.entries(s.done || {})) {
      const y = o.done[k];
      o.done[k] = y ? { best: Math.max(x.best, y.best), last: x.t > y.t ? x.last : y.last, n: Math.max(x.n, y.n), t: Math.max(x.t, y.t) } : x;
    }
    for (const [k, x] of Object.entries(s.words || {})) if (!o.words[k] || x.t > o.words[k].t) o.words[k] = x;
    for (const [k, x] of Object.entries(s.emails || {})) if (!o.emails[k] || x.t > o.emails[k].t) o.emails[k] = x;
  }
  return o;
}
export async function setUser(u) {
  user = u; saveState = '';
  if (u && u.role === 'teacher') { data = blank(); return; }
  const here = local.get(key());
  if (!u) { data = merge(here); return; }
  data = merge(await cloud.loadProgress(u), here);
  if (here) save();
}
let timer, again, busy = false;
export function save() {
  if (user && user.role === 'teacher') return;
  local.set(key(), data);
  if (!user) return;
  clearTimeout(timer); timer = setTimeout(push, 800);
}
async function push() {
  if (busy) { again = true; return; }
  busy = true; again = false; const u = user;
  try { await cloud.saveProgress(u, data); if (!again) local.del('y3-' + u.uid); state(''); }
  catch { state('Not saved online yet. We will try again.'); timer = setTimeout(push, 15000); }
  busy = false; if (again && user === u) push();
}
const state = s => { saveState = s; dispatchEvent(new Event('savestate')); };
export async function flush() { clearTimeout(timer); if (user && user.role === 'pupil' && local.get(key())) await push(); }

export function score(id, percent) {
  const x = data.done[id], p = Math.round(percent);
  data.done[id] = { best: Math.max(p, x ? x.best : 0), last: p, n: (x ? x.n : 0) + 1, t: Date.now() };
  save();
}
export const keepWord = (w, on) => { data.words[w] = { on, t: Date.now() }; save(); };
export const hasWord = w => !!(data.words[w] && data.words[w].on);
export const saveEmail = (id, text, sent) => { data.emails[id] = { text: text.slice(0, 1500), sent, t: Date.now() }; save(); };
export const stars = p => p == null ? 0 : p >= 90 ? 3 : p >= 60 ? 2 : 1;

export const KINDS = [['read', 'Reading', '📖', 5], ['riddle', 'Riddles', '🧩', 1], ['spell', 'Spelling', '✏️', 1], ['arrange', 'Sentences', '🧱', 1], ['email', 'Emails', '✉️', 2]];
export const idsFor = w => KINDS.flatMap(([k, , , n]) => Array.from({ length: n }, (_, i) => `${w}.${k}.${i}`));
export function summary(d, weeks = 10) {
  const all = Array.from({ length: weeks }, (_, i) => idsFor(i + 1)).flat().map(i => d && d.done[i]).filter(Boolean);
  return { done: all.length, total: weeks * 10, stars: all.reduce((s, x) => s + stars(x.best), 0), avg: all.length ? Math.round(all.reduce((s, x) => s + x.best, 0) / all.length) : null };
}
