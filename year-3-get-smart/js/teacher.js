// What a teacher sees: classes, login cards, and each pupil's progress.
import { h } from './ui.js';
import * as cloud from './cloud.js';
import * as store from './store.js';

const oops = e => h('p', { class: 'note', role: 'alert' }, cloud.message(e));
export async function classList(user) {
  const list = await cloud.classes(user.uid);
  const inp = h('input', { type: 'text', id: 'cn', maxlength: 60, required: true, placeholder: '3 Mawar' }), err = h('div');
  return h('div', {}, h('h1', {}, 'My classes'),
    h('section', { class: 'card' }, list.length ? h('ul', { class: 'classes' }, list.sort((a, b) => a.name.localeCompare(b.name)).map(c => h('li', {}, h('a', { class: 'btn', href: `#/teacher/${c.id}` }, c.name)))) : h('p', {}, 'You have no classes yet. Add your first class below.'),
      h('form', { class: 'inline', onsubmit: async e => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; try { const r = await cloud.addClass(user.uid, inp.value.trim()); location.hash = `#/teacher/${r.id}`; } catch (x) { err.replaceChildren(oops(x)); b.disabled = false; } } },
        h('label', { for: 'cn' }, 'New class name'), inp, h('button', { class: 'btn main' }, 'Add class')), err),
    h('p', { class: 'tip' }, 'Only you can see your classes. Other teachers cannot open them.'));
}

export async function classPage(user, id, weeks, redraw) {
  const cls = (await cloud.classes(user.uid)).find(c => c.id === id);
  if (!cls) return h('div', {}, h('h1', {}, 'Class not found'), h('a', { class: 'btn', href: '#/teacher' }, 'Back to my classes'));
  const pupils = await cloud.classData(user.uid, id), detail = h('div'), err = h('div');
  const names = h('textarea', { id: 'names', rows: 5, placeholder: 'Aina\nWei Jie\nKavin' });
  const add = h('form', { onsubmit: async e => {
    e.preventDefault(); const b = e.target.querySelector('button'), l = names.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 50);
    if (!l.length) return; b.disabled = true; let n = 0;
    try { await cloud.addPupils(user.uid, id, l, () => { b.textContent = `Adding ${++n} of ${l.length}…`; }); redraw(); }
    catch (x) { err.replaceChildren(oops(x), h('p', {}, `${n} of ${l.length} pupils were added. Remove their names before you try again.`)); names.value = l.slice(n).join('\n'); b.disabled = false; b.textContent = 'Add pupils'; }
  } }, h('label', { for: 'names' }, 'Add pupils, one name on each line'), h('p', { class: 'tip' }, 'Use first names or nicknames only. Each pupil gets a username and a PIN.'), names, h('button', { class: 'btn main' }, 'Add pupils'), err);
  const open = p => { detail.replaceChildren(pupilDetail(p, weeks, async () => { await cloud.removePupil(p.id); redraw(); })); detail.firstChild.scrollIntoView(); };
  const table = pupils.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Name', 'Activities done', 'Average score', 'Stars', 'Last worked'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, pupils.map(p => { const s = store.summary(p.data); return h('tr', {}, h('th', { scope: 'row' }, h('button', { type: 'button', class: 'link', onclick: () => open(p) }, p.name)), h('td', {}, `${s.done} of ${s.total}`), h('td', {}, s.avg == null ? '–' : s.avg + '%'), h('td', {}, s.stars), h('td', {}, p.updated ? new Date(p.updated).toLocaleDateString('en-GB') : 'Not yet')); })))) : h('p', {}, 'No pupils yet.');
  const cards = h('section', { class: 'cards' }, pupils.map(p => h('div', { class: 'login-card' }, h('b', {}, p.name), h('span', {}, 'Year 3 Get Smart, ' + cls.name), h('span', {}, 'Username: ', h('code', {}, p.username)), h('span', {}, 'PIN: ', h('code', {}, p.pin)))));
  return h('div', {}, h('p', { class: 'back' }, h('a', { href: '#/teacher' }, '← My classes')), h('h1', {}, cls.name),
    h('section', { class: 'card' }, h('h2', {}, 'Progress'), h('p', { class: 'tip' }, 'Choose a name to see the details and emails.'), table), detail,
    h('section', { class: 'card' }, h('h2', {}, 'Pupils'), add),
    pupils.length ? h('details', { class: 'card cards-box' }, h('summary', {}, 'Login cards with PINs'), h('button', { type: 'button', class: 'btn main', onclick: () => print() }, 'Print the cards'), cards) : null);
}

function pupilDetail(p, weeks, remove) {
  const d = p.data || { done: {}, emails: {}, words: {} };
  const words = Object.entries(d.words || {}).filter(x => x[1].on).map(x => x[0]);
  const mails = Object.entries(d.emails || {}).filter(x => x[1].text).sort();
  const sure = h('div'), del = h('button', { type: 'button', class: 'btn danger', onclick: () => { del.hidden = true; sure.replaceChildren(h('p', {}, `Remove ${p.name}? Scores, words and emails are deleted. You cannot undo this.`), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn danger', onclick: async e => { e.target.disabled = true; try { await remove(); } catch (x) { sure.replaceChildren(oops(x)); } } }, 'Yes, remove'), h('button', { type: 'button', class: 'btn', onclick: () => { sure.replaceChildren(); del.hidden = false; } }, 'Keep'))); } }, 'Remove this pupil');
  return h('section', { class: 'card' }, h('h2', {}, p.name), grid(d, weeks),
    h('h3', {}, 'Emails'), mails.length ? mails.map(([k, m]) => { const [w, i] = k.split('.'); const e = weeks[w - 1].emails[i]; return h('details', {}, h('summary', {}, `Week ${w}: ${e.subject || e.heading}${m.sent ? '' : ' (not finished)'}`), h('p', { class: 'pmail' }, m.text)); }) : h('p', {}, 'No emails yet.'),
    h('h3', {}, 'Vocabulary notebook'), h('p', {}, words.join(', ') || 'No words yet.'), del, sure);
}
/** Table: one row for each week, one column for each skill. */
export function grid(d, weeks) {
  const cell = (w, [k, , , n]) => {
    const got = Array.from({ length: n }, (_, i) => d.done[`${w}.${k}.${i}`]).filter(Boolean);
    if (!got.length) return h('td', { class: 'none' }, '–');
    const avg = Math.round(got.reduce((s, x) => s + x.best, 0) / got.length);
    return h('td', { class: 'g' + store.stars(avg) }, avg + '%', n > 1 && h('small', {}, `${got.length} of ${n}`));
  };
  return h('div', { class: 'scroll' }, h('table', { class: 'grid' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Week'), store.KINDS.map(k => h('th', { scope: 'col' }, k[1])))),
    h('tbody', {}, weeks.map(w => h('tr', {}, h('th', { scope: 'row' }, `${w.week}. ${w.title}`), store.KINDS.map(k => cell(w.week, k)))))));
}
