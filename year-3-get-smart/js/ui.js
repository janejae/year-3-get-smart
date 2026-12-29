// Small helpers: making page parts, sound, and shuffling.
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false));
  return e;
}
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };

// The voice clips of each week are packed in one file: audio/week1.bin, week2.bin …
// content/audio.json says where each clip starts and how long it is.
let index = {};
const packs = {}, urls = {};
export const setAudioMap = m => { index = m; };
const thisWeek = () => location.hash.split('/')[1];
export function loadWeek(w) {
  if (!index[w]) return null;
  return packs[w] ||= fetch(`audio/week${w}.bin`).then(r => { if (!r.ok) throw Error('no audio'); return r.arrayBuffer(); }).catch(e => { delete packs[w]; throw e; });
}
async function clipUrl(text) {
  const has = w => index[w] && (index[w][text] || index[w][text.toLowerCase()]);
  const w = [thisWeek(), ...Object.keys(packs), ...Object.keys(index)].find(has);
  if (!w) return null;
  const [from, size] = has(w), key = w + ':' + from;
  return urls[key] ||= URL.createObjectURL(new Blob([(await loadWeek(w)).slice(from, from + size)], { type: 'audio/mpeg' }));
}
const player = new Audio();
// Tablets only allow sound after a tap, so the first tap wakes the player up.
addEventListener('pointerdown', () => { if (!player.src) { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; player.play().catch(() => { }); } }, { once: true });
let job = 0, release = null;
export function stop() { job++; player.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); if (release) { release(); release = null; } }
const wait = (ms, my) => new Promise(r => { const t = setTimeout(r, ms); if (my === job) release = () => { clearTimeout(t); r(); }; });

function browserVoice(text, rate) {
  return new Promise(res => {
    if (!window.speechSynthesis) return res();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB'; u.rate = .85 * rate;
    const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'en-GB'); if (v) u.voice = v;
    u.onend = u.onerror = () => res();
    release = res; speechSynthesis.speak(u);
  });
}
async function clip(text, rate, my) {
  try {
    const url = await clipUrl(text);
    if (my !== job) return;
    if (!url) return await browserVoice(text, rate);
    player.src = url; player.preservesPitch = true; player.playbackRate = rate;
    await new Promise((res, rej) => {
      release = res; player.onended = res; player.onerror = rej;
      player.play().catch(e => e.name === 'AbortError' ? res() : rej(e));
    });
  } catch (e) { if (my === job && e.name !== 'NotAllowedError') await browserVoice(text, rate); }
}
export function say(text, rate = 1) { stop(); return clip(text, rate, job); }

/** A text that reads itself aloud. lines = array of lines, each an array of sentences. */
export function reader(lines, opts = {}) {
  const sents = [], turn = h('p', { class: 'turn', 'aria-live': 'polite' });
  const body = h('div', { class: 'read-text' + (opts.letter ? ' letter' : '') }, lines.map(line =>
    h('p', {}, line.map(s => {
      const el = h('span', { class: 'sent' }, s.split(/(\s+)/).map(w => {
        const clean = w.toLowerCase().replace(/[’]/g, "'").match(/[a-z]+(?:['-][a-z]+)*/);
        return clean ? h('button', { class: 'w', type: 'button', onclick: () => { idle(); say(clean[0]); } }, w) : w;
      }));
      sents.push([s, el]);
      return [el, ' '];
    }))));
  const mark = el => { sents.forEach(x => x[1].classList.toggle('on', x[1] === el)); };
  let btns = [];
  const idle = () => { mark(null); turn.textContent = ''; btns.forEach(b => b.setAttribute('aria-pressed', 'false')); };
  async function run(btn, rate, repeat) {
    const was = btn.getAttribute('aria-pressed') === 'true';
    stop(); idle(); if (was) return;
    const my = job; btn.setAttribute('aria-pressed', 'true');
    for (const [s, el] of sents) {
      mark(el); el.scrollIntoView({ block: 'nearest' });
      if (repeat) turn.textContent = 'Listen…';
      await clip(s, rate, my); if (my !== job) return;
      if (repeat) {
        turn.textContent = 'Your turn! Say it aloud.';
        await wait(1200 + (player.duration || 2) * 1500, my); if (my !== job) return;
      } else { await wait(250, my); if (my !== job) return; }
    }
    idle(); opts.onDone && opts.onDone();
  }
  const mk = (icon, label, rate, rep) => { const b = h('button', { type: 'button', class: 'btn listen', 'aria-pressed': 'false', onclick: () => run(b, rate, rep) }, h('span', { 'aria-hidden': 'true' }, icon), ' ' + label); btns.push(b); return b; };
  return h('div', { class: 'reader' },
    h('div', { class: 'row controls' }, mk('🔊', 'Listen', 1), mk('🐢', 'Slowly', .75), mk('🗣️', 'Listen and repeat', .9, true)),
    turn, body, h('p', { class: 'tip' }, 'Tap any word to hear it.'));
}
export const sayBtn = (text, label) => h('button', { type: 'button', class: 'say', 'aria-label': label || `Hear: ${text}`, onclick: () => say(text) }, '🔊');
