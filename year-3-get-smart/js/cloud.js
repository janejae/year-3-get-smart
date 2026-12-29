// Everything that talks to the free database (Firebase). See firestore.rules for who may see what.
import { firebaseConfig } from './config.js';
let fb, app, auth, db;
export const connected = () => !!(window.TEST_FIREBASE || firebaseConfig);
const mail = u => `${u}@pupils.example.com`; // pupils have no real email address

export async function start(onUser) {
  if (!connected()) return onUser(null);
  fb = await import('./firebase.js');
  const cfg = window.TEST_FIREBASE || firebaseConfig;
  app = fb.initializeApp(cfg);
  auth = fb.getAuth(app); db = fb.getFirestore(app);
  if (cfg.emulator) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  // Signing out when the browser closes keeps shared school tablets safe.
  await fb.setPersistence(auth, fb.browserSessionPersistence);
  fb.onAuthStateChanged(auth, async u => {
    if (!u) return onUser(null);
    if (busy) return;
    try { onUser(await who(u)); } catch (e) { onUser(null, message(e)); }
  });
}
let busy = false;
const ref = (...p) => fb.doc(db, ...p);
const read = async (...p) => { const s = await fb.getDoc(ref(...p)); return s.exists() ? s.data() : null; };

async function who(u) {
  if (u.email.endsWith('@pupils.example.com')) {
    const p = await read('pupils', u.uid);
    if (p) return { role: 'pupil', uid: u.uid, ...p };
    await fb.signOut(auth);
    throw { code: 'app/removed' };
  }
  const t = await read('teachers', u.uid);
  if (!t) await fb.setDoc(ref('teachers', u.uid), { name: u.email.split('@')[0].slice(0, 80) });
  return { role: 'teacher', uid: u.uid, name: t ? t.name : u.email.split('@')[0] };
}

export function message(e) {
  const m = {
    'auth/invalid-credential': 'That login is not right. Please check it and try again.',
    'auth/invalid-email': 'Please check the email address.',
    'auth/email-already-in-use': 'This email already has an account. Please log in.',
    'auth/weak-password': 'Please use a password with at least 8 letters or numbers.',
    'auth/password-does-not-meet-requirements': 'Please use a longer password.',
    'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
    'auth/network-request-failed': 'There is no internet connection.',
    'app/removed': 'This pupil account was removed. Please ask your teacher.'
  };
  if (['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(e && e.code)) return m['auth/invalid-credential'];
  return m[e && e.code] || 'Something went wrong. Please try again.';
}

export const pupilLogin = (u, pin) => fb.signInWithEmailAndPassword(auth, mail(u.trim().toLowerCase()), pin.trim());
export const teacherLogin = (e, p) => fb.signInWithEmailAndPassword(auth, e.trim(), p);
export const resetPassword = e => fb.sendPasswordResetEmail(auth, e.trim());
export const logout = () => fb.signOut(auth);
export async function teacherSignup(name, email, password) {
  busy = true;
  try {
    const c = await fb.createUserWithEmailAndPassword(auth, email.trim(), password);
    await fb.setDoc(ref('teachers', c.user.uid), { name: name.trim().slice(0, 80) });
    return { role: 'teacher', uid: c.user.uid, name: name.trim() };
  } finally { busy = false; }
}

// ---- Teacher ----
const mine = async (col, uid, classId) => {
  const c = [fb.where('teacher', '==', uid)];
  if (classId) c.push(fb.where('classId', '==', classId));
  const s = await fb.getDocs(fb.query(fb.collection(db, col), ...c));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
};
export const classes = uid => mine('classes', uid);
export const addClass = (uid, name) => fb.addDoc(fb.collection(db, 'classes'), { name: name.slice(0, 60), teacher: uid });
export async function classData(uid, classId) {
  const [pupils, pins, progress] = await Promise.all(['pupils', 'pins', 'progress'].map(c => mine(c, uid, classId)));
  const pin = Object.fromEntries(pins.map(x => [x.id, x.pin])), pr = Object.fromEntries(progress.map(x => [x.id, x]));
  return pupils.map(p => {
    let data = null; try { data = JSON.parse(pr[p.id].data); } catch { }
    return { ...p, pin: pin[p.id] || '', data, updated: pr[p.id] && pr[p.id].updated };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
const rnd = n => { const a = new Uint32Array(1); const top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const digits = n => Array.from({ length: n }, () => rnd(10)).join('');
export async function addPupils(uid, classId, names, onEach) {
  // A second, separate connection makes the accounts, so the teacher stays logged in.
  const cfg = window.TEST_FIREBASE || firebaseConfig;
  const app2 = fb.initializeApp(cfg, 'maker' + Date.now()), auth2 = fb.getAuth(app2);
  if (cfg.emulator) fb.connectAuthEmulator(auth2, 'http://127.0.0.1:9099', { disableWarnings: true });
  await fb.setPersistence(auth2, fb.inMemoryPersistence);
  try {
    for (const name of names) {
      const base = name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 10) || 'pupil';
      const pin = digits(6);
      let c, username;
      for (let i = 0; !c; i++) {
        username = base + digits(4);
        try { c = await fb.createUserWithEmailAndPassword(auth2, mail(username), pin); }
        catch (e) { if (e.code !== 'auth/email-already-in-use' || i > 5) throw e; }
      }
      try {
        await fb.setDoc(ref('pupils', c.user.uid), { name: name.slice(0, 60), username, classId, teacher: uid });
        await fb.setDoc(ref('pins', c.user.uid), { teacher: uid, classId, pin });
      } catch (e) { await c.user.delete().catch(() => { }); throw e; }
      onEach && onEach(name);
    }
  } finally { await fb.deleteApp(app2); }
}
export async function removePupil(id) {
  const b = fb.writeBatch(db);
  ['progress', 'pins', 'pupils'].forEach(c => b.delete(ref(c, id)));
  await b.commit();
}

// ---- Pupil ----
export async function loadProgress(user) {
  const p = await read('progress', user.uid);
  return p ? JSON.parse(p.data) : null;
}
export const saveProgress = (user, data) => fb.setDoc(ref('progress', user.uid),
  { teacher: user.teacher, classId: user.classId, data: JSON.stringify(data), updated: Date.now() });
