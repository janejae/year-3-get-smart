// The five kinds of activity in a week.
import { h, shuffle, reader, say, sayBtn, stop } from './ui.js';
import * as store from './store.js';

const norm = s => s.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']+/g, ' ').trim();
const starRow = n => h('span', { class: 'stars', role: 'img', 'aria-label': `${n} of 3 stars` }, '★'.repeat(n), h('span', { class: 'off' }, '★'.repeat(3 - n)));
function result(got, total, again, next) {
  const p = Math.round(got / total * 100);
  const el = h('section', { class: 'result', tabindex: '-1', role: 'status' }, h('h3', {}, p === 100 ? 'Perfect!' : p >= 60 ? 'Well done!' : 'Good try! Practise again.'),
    h('p', {}, starRow(store.stars(p)), ` You got ${got} out of ${total}.`),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: again }, 'Try again'), next && h('a', { class: 'btn main', href: next }, 'Next')));
  requestAnimationFrame(() => el.focus());
  return el;
}

// ---------- Read and answer ----------
export function read(week, i, next) {
  const d = week.days[i], box = h('div');
  const quiz = () => {
    const qs = d.questions.map(q => ({ ...q, right: q.options[0], opts: shuffle(q.options) }));
    const form = h('form', { class: 'quiz', onsubmit: e => {
      e.preventDefault(); const f = new FormData(form), missing = qs.findIndex((_, n) => !f.get('q' + n));
      if (missing >= 0) { note.textContent = `Please answer question ${missing + 1} first.`; form.querySelector(`[name=q${missing}]`).focus(); return; }
      let got = 0;
      qs.forEach((q, n) => {
        const pick = q.opts[+f.get('q' + n)], ok = pick === q.right; got += ok;
        const fs = form.querySelectorAll('fieldset')[n];
        fs.querySelectorAll('label').forEach((l, k) => { l.classList.toggle('good', q.opts[k] === q.right); l.classList.toggle('bad', q.opts[k] === pick && !ok); });
        fs.append(h('p', { class: 'answer ' + (ok ? 'ok' : 'no') }, ok ? '✓ Correct. ' : '✗ The answer is: ', !ok && h('strong', {}, q.right), ' ', sayBtn(q.right)));
        fs.disabled = true;
      });
      note.textContent = ''; send.remove(); store.score(`${week.week}.read.${i}`, got / 4 * 100);
      form.append(result(got, 4, quiz, next));
    } },
      qs.map((q, n) => h('fieldset', {}, h('legend', {}, `${n + 1}. ${q.q} `, sayBtn(q.q)),
        q.opts.map((o, k) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'q' + n, value: k }), h('b', {}, 'ABC'[k]), ' ', o)))));
    const note = h('p', { class: 'note', role: 'alert' }), send = h('button', { class: 'btn main' }, 'Check my answers');
    form.append(note, send); box.replaceChildren(form);
  };
  quiz();
  return h('div', { class: 'two' }, h('section', { class: 'card sheet' }, h('div', { class: 'pic', 'aria-hidden': 'true' }, d.icon), h('h2', {}, d.title), reader([d.text])),
    h('section', { class: 'card' }, h('h2', {}, 'Questions'), box));
}

// ---------- Words ----------
export function wordCard(v) {
  const keep = h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(store.hasWord(v.word)), onclick: () => { store.keepWord(v.word, !store.hasWord(v.word)); show(); } });
  const show = () => { const on = store.hasWord(v.word); keep.setAttribute('aria-pressed', String(on)); keep.textContent = on ? '✓ In my words' : '＋ Add to my words'; }; show();
  return h('div', { class: 'word' }, h('div', { class: 'pic', 'aria-hidden': 'true' }, v.icon),
    h('div', {}, h('p', { class: 'en' }, v.word, ' ', sayBtn(v.word)),
      h('p', { class: 'tr' }, h('span', { lang: 'zh-Hans' }, v.zh), h('span', { lang: 'ms' }, v.ms)),
      h('p', { class: 'ex' }, v.example, ' ', sayBtn(v.example)), keep));
}
function rounds(week, id, makeRound, next) {
  const box = h('div');
  const start = () => {
    const list = shuffle(week.words); let n = 0, got = 0;
    const step = () => {
      if (n === list.length) {
        store.score(`${week.week}.${id}.0`, got / list.length * 100);
        box.replaceChildren(result(got, list.length, start, next), h('h2', {}, 'This week’s words'), h('div', { class: 'words' }, week.words.map(wordCard)));
        return;
      }
      const v = list[n];
      box.replaceChildren(h('p', { class: 'count' }, `${n + 1} of ${list.length}`), makeRound(v, ok => {
        got += ok; if (!ok) store.keepWord(v.word, true);
        const go = h('button', { type: 'button', class: 'btn main', onclick: () => { n++; step(); } }, n + 1 < list.length ? 'Next word' : 'See my score');
        box.append(h('div', { class: 'reveal' }, h('p', { class: 'answer ' + (ok ? 'ok' : 'no'), role: 'status' }, ok ? '✓ Yes!' : `✗ The answer is “${v.word}”. We put it in your words.`), wordCard(v), go));
        say(v.word); go.focus();
      }));
    };
    step();
  };
  start(); return h('section', { class: 'card narrow' }, box);
}
export const riddle = (week, _, next) => rounds(week, 'riddle', (v, done) => {
  const opts = shuffle([v, ...shuffle(week.words.filter(x => x !== v)).slice(0, 3)]);
  const list = h('div', { class: 'choices' }, opts.map(o => h('div', { class: 'choice' }, h('button', { type: 'button', class: 'pick', onclick: e => {
    list.querySelectorAll('.pick').forEach((b, k) => { b.disabled = true; if (opts[k] === v) b.classList.add('good'); });
    if (o !== v) e.currentTarget.classList.add('bad'); done(o === v);
  } }, o.word), sayBtn(o.word))));
  return h('div', {}, h('p', { class: 'riddle' }, v.riddle, ' ', sayBtn(v.riddle, 'Hear the riddle')), list);
}, next);
export const spell = (week, _, next) => rounds(week, 'spell', (v, done) => {
  const inp = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', id: 'sp', maxlength: 40 });
  const hint = h('p', { class: 'tr', hidden: true }, h('span', { lang: 'zh-Hans' }, v.zh), h('span', { lang: 'ms' }, v.ms));
  const gaps = v.word.split(' ').map(w => w.split('').map((c, i) => i === 0 || !/[a-z]/i.test(c) ? c : '_').join(' ')).join('\u2003');
  const form = h('form', { class: 'spell', onsubmit: e => { e.preventDefault(); if (!inp.value.trim()) return inp.focus(); inp.disabled = true; form.querySelector('.main').remove(); done(norm(inp.value) === norm(v.word)); } },
    h('p', { class: 'riddle' }, v.riddle, ' ', sayBtn(v.riddle, 'Hear the riddle')), h('p', { class: 'gaps', 'aria-label': `The first letter is ${v.word[0]}` }, gaps),
    h('label', { for: 'sp' }, 'Write the word'), inp,
    h('div', { class: 'row' }, h('button', { class: 'btn main' }, 'Check'), h('button', { type: 'button', class: 'btn', onclick: () => { hint.hidden = false; } }, 'Show Chinese and Malay')), hint);
  return form;
}, next);

// ---------- Arrange ----------
export function arrange(week, _, next) {
  const box = h('div'), total = week.build.length + 5;
  const start = () => {
    let n = 0, got = 0;
    const words = () => {
      if (n === week.build.length) return story();
      const right = week.build[n], bank = shuffle(right.split(' ').map((w, i) => ({ w, i }))), line = [];
      if (bank.map(x => x.w).join(' ') === right) bank.push(bank.shift());
      const lineEl = h('div', { class: 'line', 'aria-label': 'Your sentence' }), bankEl = h('div', { class: 'bank', 'aria-label': 'Words to choose' });
      const check = h('button', { type: 'button', class: 'btn main', onclick: () => {
        const ok = line.map(x => x.w).join(' ') === right; got += ok;
        box.querySelectorAll('.tile').forEach(b => { b.disabled = true; }); check.remove();
        box.append(h('p', { class: 'answer ' + (ok ? 'ok' : 'no'), role: 'status' }, ok ? '✓ Correct! ' : '✗ The answer is: ', h('strong', {}, right), ' ', sayBtn(right)),
          h('button', { type: 'button', class: 'btn main', onclick: () => { n++; words(); } }, 'Next'));
        say(right); box.lastChild.focus();
      } }, 'Check');
      const draw = () => {
        const tile = (x, from, to) => h('button', { type: 'button', class: 'tile', onclick: () => { from.splice(from.indexOf(x), 1); to.push(x); draw(); } }, x.w);
        lineEl.replaceChildren(...line.map(x => tile(x, line, bank))); bankEl.replaceChildren(...bank.map(x => tile(x, bank, line))); check.disabled = bank.length > 0;
      };
      box.replaceChildren(h('p', { class: 'count' }, `Part 1: make a sentence (${n + 1} of ${week.build.length})`), h('p', {}, 'Tap the words in the right order. Tap a word again to put it back.'), lineEl, bankEl, check); draw();
    };
    const story = () => {
      const st = week.story, all = shuffle([...st.steps, ...st.extra]), pick = [];
      const list = h('ol', { class: 'steps' }), bank = h('div', { class: 'sbank' });
      const check = h('button', { type: 'button', class: 'btn main', onclick: () => {
        stop(); const right = pick.filter((s, i) => s === st.steps[i]).length; got += right;
        store.score(`${week.week}.arrange.0`, got / total * 100);
        list.querySelectorAll('li').forEach((li, i) => { li.classList.add(pick[i] === st.steps[i] ? 'good' : 'bad'); li.querySelector('.stile').disabled = true; });
        bank.remove(); check.remove();
        box.append(h('h3', {}, 'The answer'), reader(st.steps.map((s, i) => [s])), h('p', {}, 'These sentences do not belong: ', st.extra.join(' ')), result(got, total, start, next));
      } }, 'Check');
      const draw = () => {
        const row = (s, act) => [h('button', { type: 'button', class: 'stile', onclick: act }, s), sayBtn(s)];
        list.replaceChildren(...pick.map(s => h('li', {}, h('div', { class: 'srow' }, row(s, () => { pick.splice(pick.indexOf(s), 1); draw(); })))));
        bank.replaceChildren(...all.filter(s => !pick.includes(s)).map(s => h('div', { class: 'srow' }, row(s, () => { if (pick.length < 5) { pick.push(s); draw(); } })))); check.disabled = pick.length < 5;
      };
      box.replaceChildren(h('p', { class: 'count' }, 'Part 2: choose and put in order'), h('h2', {}, st.title), h('p', {}, 'Choose the five sentences that tell the story. Tap them in the right order. Two sentences do not belong.'), list, bank, check); draw(); box.scrollIntoView({ block: 'nearest' });
    };
    words();
  };
  start(); return h('section', { class: 'card narrow' }, box);
}

// ---------- Email ----------
export const countWords = t => (t.trim().match(/\S+/g) || []).length;
export function checkEmail(t, e) {
  const lines = t.trim().split(/\n+/).map(x => x.trim()).filter(Boolean), n = countWords(t), end = lines.slice(1).slice(-3).join(' ');
  const mid = lines.slice(1).join(' ').split(/(?<=[.!?])\s+/).filter(Boolean);
  return [[/^(dear|hi|hello)\b/i.test(lines[0] || ''), 'It starts with a greeting, like “Dear …,”.'],
    [/(your (friend|cousin|pen friend|nephew|niece)|love,|best wishes|regards|from,|yours)/i.test(end), 'It ends with a closing and a name, like “Your friend,”.'],
    [n >= e.min && n <= e.max, `It has ${e.min} to ${e.max} words. You wrote ${n}.`],
    [mid.length >= 3 && mid.every(s => /^["“']?[A-Z0-9]/.test(s)), 'Sentences start with a capital letter and end with a full stop, ! or ?.']];
}
export function stimulus(e) {
  return h('div', { class: 'poster' }, h('p', { class: 'ptype' }, e.type), h('h3', {}, e.heading), h('dl', {}, e.lines.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))));
}
export function email(week, i, next) {
  const e = week.emails[i], id = `${week.week}.${i}`, old = store.data.emails[id];
  const ta = h('textarea', { id: 'mail', rows: 13, maxlength: 1500, spellcheck: 'false', placeholder: 'Dear …,', value: old ? old.text : '' });
  const wc = h('p', { class: 'wc', 'aria-live': 'off' }), after = h('div');
  const count = () => { wc.textContent = `${countWords(ta.value)} words. Aim for ${e.min} to ${e.max}.`; };
  ta.addEventListener('change', () => { if (store.data.emails[id]?.text !== ta.value) store.saveEmail(id, ta.value, false); });
  let t; ta.addEventListener('input', () => { count(); clearTimeout(t); t = setTimeout(() => store.saveEmail(id, ta.value, false), 1500); }); count();
  const note = h('p', { class: 'note', role: 'alert' });
  const send = h('button', { type: 'button', class: 'btn main', onclick: () => {
    if (countWords(ta.value) < 15) { note.textContent = 'Write a little more first. Then you can see the answer.'; ta.focus(); return; }
    clearTimeout(t); note.textContent = ''; store.saveEmail(id, ta.value, true);
    const auto = checkEmail(ta.value, e), a = auto.filter(x => x[0]).length;
    const boxes = e.points.map(p => h('input', { type: 'checkbox' }));
    const finish = h('button', { type: 'button', class: 'btn main', onclick: () => {
      const got = a + boxes.filter(b => b.checked).length; store.score(`${week.week}.email.${i}`, got / 7 * 100);
      finish.replaceWith(result(got, 7, () => { after.replaceChildren(); ta.focus(); }, next));
    } }, 'Save my score');
    after.replaceChildren(h('section', { class: 'card' }, h('h2', { tabindex: '-1' }, 'Check your email'),
      h('ul', { class: 'checks' }, auto.map(([ok, s]) => h('li', { class: ok ? 'ok' : 'no' }, ok ? '✓ ' : '✗ ', s))),
      h('p', {}, h('strong', {}, 'Now read your email again.'), ' Tick what you wrote.'),
      e.points.map((p, k) => h('label', { class: 'opt' }, boxes[k], ' ', p)), finish),
      h('section', { class: 'card sheet' }, h('h2', {}, 'One good answer'), h('p', {}, `Listen, then read it aloud. It has ${e.count} words. Your answer can be different.`), reader(e.answer, { letter: true })));
    after.querySelector('h2').focus();
  } }, 'Check my email and see the answer');
  const hints = h('details', {}, h('summary', {}, 'Help me start'), h('ul', {}, e.hints.map(x => h('li', {}, x))));
  return h('div', {}, h('div', { class: 'two' },
    h('section', { class: 'card' }, h('p', { class: 'ptag' }, i ? 'UASA Part 7 style' : 'UASA Part 6 style'),
      e.kind === 'reply' ? [h('h2', {}, `Answer ${e.friend}’s email`), h('div', { class: 'mailbox' }, h('p', { class: 'mhead' }, h('b', {}, 'From: '), e.friend, h('br'), h('b', {}, 'Subject: '), e.subject), reader(e.letter.map(x => [x]), { letter: true }))]
        : [h('h2', {}, `Write about the ${e.type}`), stimulus(e), h('p', {}, e.task, ' ', sayBtn(e.task))],
      h('h3', {}, 'In your email'), h('ul', { class: 'points' }, e.points.map(p => h('li', {}, p, ' ', sayBtn(p)))), hints),
    h('section', { class: 'card' }, h('h2', {}, h('label', { for: 'mail' }, 'Write your email')), ta, wc, h('p', { class: 'tip' }, 'Use only first names. Do not write your address or phone number.'), note, send)), after);
}
