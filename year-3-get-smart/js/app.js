import { h, stop, setAudioMap, loadWeek } from './ui.js';
import * as store from './store.js';
import * as cloud from './cloud.js';
import * as act from './activities.js';
import * as teacher from './teacher.js';

const main = document.getElementById('main'), top = document.getElementById('top');
let weeks = [], user = null, loginNote = '';

// The five-day plan of every week. Each day has one text and one more activity.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const EXTRA = [['riddle', 0, '🧩', 'Vocabulary riddles'], ['spell', 0, '✏️', 'Spell the words'], ['arrange', 0, '🧱', 'Arrange the sentences'], ['email', 0, '✉️', 'Answer an email'], ['email', 1, '📰', 'Write from a poster']];
const order = w => DAYS.flatMap((_, i) => [`${w}.read.${i}`, `${w}.${EXTRA[i][0]}.${EXTRA[i][1]}`]);
const link = id => '#/' + id.replace(/\./g, '/');
const starRow = id => { const x = store.data.done[id]; const n = store.stars(x && x.best); return h('span', { class: 'stars', role: 'img', 'aria-label': x ? `${n} of 3 stars` : 'Not done yet' }, '★'.repeat(n), h('span', { class: 'off' }, '★'.repeat(3 - n))); };
const isTeacher = () => user && user.role === 'teacher';

function header() {
  const here = location.hash.split('/')[1] || '', a = (href, text) => h('a', { href, 'aria-current': '#/' + here === href ? 'page' : null }, text);
  top.replaceChildren(h('a', { class: 'logo', href: '#/' }, h('span', { 'aria-hidden': 'true' }, '📘'), ' Year 3 Get Smart'),
    h('nav', { 'aria-label': 'Main' }, a('#/', 'Weeks'),
      isTeacher() ? a('#/teacher', 'My classes') : [a('#/progress', 'My progress'), a('#/notebook', 'My words')],
      user ? h('button', { type: 'button', class: 'link', onclick: async () => { await store.flush(); await cloud.logout(); location.hash = '#/'; } }, `Log out (${user.name})`) : a('#/login', 'Log in')),
    store.saveState && h('p', { class: 'save', role: 'status' }, store.saveState));
}

function home() {
  const s = store.summary(store.data), all = weeks.flatMap(w => order(w.week)), next = all.find(id => !store.data.done[id]) || all[0], w = weeks[next.split('.')[0] - 1];
  const kind = next.split('.')[1], i = +next.split('.')[2];
  return h('div', {}, h('section', { class: 'hello' }, h('div', {}, h('h1', {}, user && !isTeacher() ? `Hello, ${user.name}!` : 'Read, listen and write in English'),
    h('p', {}, 'One chapter each week. One text each day.'),
    h('a', { class: 'btn main big', href: link(next) }, s.done ? 'Carry on' : 'Start week 1'), h('p', { class: 'nextup' }, `Week ${w.week}: ${kind === 'read' ? w.days[i].title : EXTRA.find(e => e[0] === kind && e[1] === i)[3]}`)),
    !isTeacher() && h('div', { class: 'tally' }, h('b', {}, s.stars), h('span', {}, 'stars'))),
    !user && !isTeacher() && h('p', { class: 'guest' }, cloud.connected() ? ['Log in to save your work online. ', h('a', { href: '#/login' }, 'Log in')] : 'Your work is saved on this device only.'),
    h('ol', { class: 'weeks' }, weeks.map(w => { const d = order(w.week).filter(id => store.data.done[id]).length; return h('li', {}, h('a', { href: `#/${w.week}`, class: 'week', 'data-w': w.week }, h('span', { class: 'wicon', 'aria-hidden': 'true' }, w.icon), h('span', { class: 'wn' }, `Week ${w.week}`), h('strong', {}, w.title), h('span', { class: 'about' }, w.about), !isTeacher() && h('span', { class: 'wd' }, h('progress', { max: 10, value: d, 'aria-label': `${d} of 10 activities done` }), ` ${d} of 10`))); })));
}

function weekPage(w) {
  return h('div', { 'data-w': w.week }, h('p', { class: 'back' }, h('a', { href: '#/' }, '← All weeks')), h('div', { class: 'whead' }, h('span', { class: 'wicon', 'aria-hidden': 'true' }, w.icon), h('div', {}, h('p', { class: 'wn' }, `Week ${w.week}`), h('h1', {}, w.title), h('p', { class: 'gram' }, w.grammar))),
    h('ol', { class: 'days' }, DAYS.map((d, i) => { const r = `${w.week}.read.${i}`, x = EXTRA[i], id = `${w.week}.${x[0]}.${x[1]}`; const label = x[0] === 'email' && x[1] === 1 ? `Write from ${/^[aeiou]/.test(w.emails[1].type) ? 'an' : 'a'} ${w.emails[1].type}` : x[3];
      return h('li', { class: 'day' }, h('h2', {}, d), h('a', { href: link(r) }, h('span', { 'aria-hidden': 'true' }, w.days[i].icon), h('span', {}, 'Read: ' + w.days[i].title), starRow(r)), h('a', { href: link(id) }, h('span', { 'aria-hidden': 'true' }, x[2]), h('span', {}, label), starRow(id))); })));
}

function activity(w, kind, i) {
  const ids = order(w.week), id = `${w.week}.${kind}.${i}`, n = ids.indexOf(id), next = ids[n + 1] ? link(ids[n + 1]) : `#/${w.week}`;
  const title = { read: `${DAYS[i]}: read and answer`, riddle: 'Vocabulary riddles', spell: 'Spell the words', arrange: 'Arrange the sentences', email: 'Write an email' }[kind];
  return h('div', { 'data-w': w.week }, h('p', { class: 'back' }, h('a', { href: `#/${w.week}` }, `← Week ${w.week}: ${w.title}`)), h('h1', { class: 'atitle' }, title), act[kind](w, i, next));
}

function progress() {
  const d = store.data, s = store.summary(d);
  const recent = Object.entries(d.done).sort((a, b) => b[1].t - a[1].t).slice(0, 6);
  const nm = id => { const [w, k, i] = id.split('.'); return `Week ${w}: ` + (k === 'read' ? weeks[w - 1].days[i].title : EXTRA.find(e => e[0] === k && e[1] === +i)[3]); };
  const words = Object.values(d.words).filter(x => x.on).length;
  return h('div', {}, h('h1', {}, 'My progress'), h('dl', { class: 'facts' }, [[s.stars, 'stars'], [`${s.done} of ${s.total}`, 'activities done'], [s.avg == null ? '–' : s.avg + '%', 'average score'], [words, 'words in my notebook']].map(([a, b]) => h('div', {}, h('dt', {}, b), h('dd', {}, a)))),
    !s.done && h('p', {}, 'You have no scores yet. ', h('a', { href: '#/' }, 'Choose a week to start.')),
    h('section', { class: 'card' }, h('h2', {}, 'My best scores'), teacher.grid(d, weeks)),
    recent.length ? h('section', { class: 'card' }, h('h2', {}, 'My last activities'), h('ul', { class: 'recent' }, recent.map(([id, x]) => h('li', {}, h('a', { href: link(id) }, nm(id)), h('span', {}, `${x.last}%`), h('span', { class: 'muted' }, x.n === 1 ? 'tried once' : `tried ${x.n} times`))))) : null);
}

function notebook() {
  const list = weeks.flatMap(w => w.words.filter(v => store.hasWord(v.word)).map(v => ({ ...v, w }))), box = h('div', { class: 'words' }, list.map(act.wordCard));
  const hide = h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false', onclick: () => { const on = box.classList.toggle('test'); hide.setAttribute('aria-pressed', String(on)); hide.textContent = on ? 'Show Chinese and Malay' : 'Hide Chinese and Malay'; } }, 'Hide Chinese and Malay');
  return h('div', {}, h('h1', {}, 'My words'), list.length ? [h('p', {}, 'Listen, say the word, then cover the meaning and test yourself.'), hide, box] : h('section', { class: 'card' }, h('p', {}, 'Your notebook is empty. Words you miss in the riddles go here. You can add other words, too.'), h('a', { class: 'btn main', href: '#/1/riddle/0' }, 'Try the week 1 riddles')));
}

function login() {
  if (!cloud.connected()) return h('div', {}, h('h1', {}, 'Log in'), h('section', { class: 'card narrow' }, h('p', {}, 'The online database is not turned on yet, so nobody can log in. All the lessons work, and your scores are saved on this device.'), h('p', {}, 'Teachers: the README file on GitHub shows how to turn on the free database.'), h('a', { class: 'btn main', href: '#/' }, 'Go to the lessons')));
  const err = h('p', { class: 'note', role: 'alert' }, loginNote); loginNote = '';
  const form = (title, fields, btn, act, extra) => h('form', { class: 'card', onsubmit: async e => { e.preventDefault(); const b = e.target.querySelector('.main'), f = new FormData(e.target); b.disabled = true; err.textContent = ''; try { await act(f); } catch (x) { err.textContent = cloud.message(x); } b.disabled = false; } }, h('h2', {}, title), fields.map(([n, l, a]) => h('label', {}, l, h('input', { name: n, required: true, ...a }))), h('button', { class: 'btn main' }, btn), extra);
  const pupil = form('Pupils', [['u', 'Username', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' }], ['p', 'PIN', { type: 'password', inputmode: 'numeric', autocomplete: 'current-password' }]], 'Log in', f => cloud.pupilLogin(f.get('u'), f.get('p')), h('p', { class: 'tip' }, 'Your teacher gives you a card with your username and PIN.'));
  const box = h('div');
  const tIn = () => box.replaceChildren(form('Teachers', [['e', 'Email', { type: 'email', autocomplete: 'username' }], ['p', 'Password', { type: 'password', autocomplete: 'current-password' }]], 'Log in', f => cloud.teacherLogin(f.get('e'), f.get('p')), h('div', { class: 'row' }, h('button', { type: 'button', class: 'link', onclick: tNew }, 'New teacher account'), h('button', { type: 'button', class: 'link', onclick: async () => { const m = box.querySelector('[name=e]'); if (!m.value) { err.textContent = 'Type your email first.'; return m.focus(); } try { await cloud.resetPassword(m.value); err.textContent = 'If this email has an account, a new password link is on its way.'; } catch (x) { err.textContent = cloud.message(x); } } }, 'I forgot my password'))));
  const tNew = () => box.replaceChildren(form('New teacher account', [['n', 'Your name', { maxlength: 80 }], ['e', 'Email', { type: 'email', autocomplete: 'username' }], ['p', 'Password (at least 8 characters)', { type: 'password', minlength: 8, autocomplete: 'new-password' }]], 'Make my account', async f => { await enter(await cloud.teacherSignup(f.get('n'), f.get('e'), f.get('p'))); }, h('button', { type: 'button', class: 'link', onclick: tIn }, 'I have an account')));
  tIn();
  return h('div', {}, h('h1', {}, 'Log in'), err, h('div', { class: 'two' }, pupil, box));
}

let turn = 0;
async function draw() {
  stop(); const my = ++turn, p = location.hash.replace(/^#\/?/, '').split('/'), w = weeks[p[0] - 1]; let page;
  header();
  try {
    if (p[0] === 'teacher') page = !isTeacher() ? login() : p[1] ? await teacher.classPage(user, p[1], weeks, draw) : await teacher.classList(user);
    else if (p[0] === 'progress') page = progress();
    else if (p[0] === 'notebook') page = notebook();
    else if (p[0] === 'login') page = login();
    else if (w && store.KINDS.some(k => k[0] === p[1] && +p[2] >= 0 && +p[2] < k[3])) page = activity(w, p[1], +p[2]);
    else page = w ? weekPage(w) : home();
  } catch (e) { console.error(e); page = h('div', {}, h('h1', {}, 'Oh no!'), h('p', {}, cloud.message(e)), h('button', { type: 'button', class: 'btn main', onclick: draw }, 'Try again')); }
  if (my !== turn) return;
  if (w) loadWeek(p[0])?.catch(() => { }); // get this week's voice ready
  main.replaceChildren(page); document.title = (page.querySelector('h1')?.textContent || 'Home') + ' · Year 3 Get Smart';
}
async function enter(u) {
  user = u;
  try { await store.setUser(u); } catch (e) { loginNote = 'We could not load your work. Please log in again.'; user = null; await store.setUser(null); await cloud.logout().catch(() => { }); location.hash = '#/login'; }
  if (user && ['#/login', '#/teacher'].includes(location.hash)) { const to = isTeacher() ? '#/teacher' : '#/'; if (location.hash !== to) { location.hash = to; return; } }
  draw();
}
addEventListener('hashchange', () => { draw(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
addEventListener('savestate', header);

try {
  const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
  const [l, a] = await Promise.all([get('content/lessons.json'), get('content/audio.json')]);
  weeks = l; setAudioMap(a);
  await store.setUser(null);
  await cloud.start((u, note) => { if (note) loginNote = note; enter(u); });
} catch (e) { console.error(e); main.replaceChildren(h('p', {}, 'The lessons did not open. Please check the internet and reload the page.')); }
