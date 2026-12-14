import { TEAMS } from './config.js?v=11';
const teamParam = new URLSearchParams(location.search).get('team');
/* which team this page belongs to: ?team=<key>, or "a" */
export const TEAM = TEAMS[teamParam] ? teamParam : 'a';
export const TEAM_NAME = TEAMS[TEAM].name || '';
/* query string to keep on links inside the app, so they stay on the same team */
export const TEAM_QS = TEAM === 'a' ? '' : `?team=${TEAM}`;
const firebaseConfig = TEAMS[TEAM].firebaseConfig;
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, doc, collection, setDoc, updateDoc, deleteDoc, getDoc, onSnapshot, writeBatch, deleteField } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

export const configured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('PASTE');
const app = configured ? initializeApp(firebaseConfig) : null;
export const fs = app ? getFirestore(app) : null;
export const auth = app ? getAuth(app) : null;
export { deleteField };

/* Small document API used by both pages. */
const wrapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
export const db = {
  doc: p => ({
    set: d => setDoc(doc(fs, p), d),
    update: d => updateDoc(doc(fs, p), d),
    delete: () => deleteDoc(doc(fs, p)),
    get: async () => wrapDoc(await getDoc(doc(fs, p))),
    onSnapshot: (next, err) => onSnapshot(doc(fs, p), s => next(wrapDoc(s)), err)
  }),
  collection: p => ({
    onSnapshot: (next, err) => onSnapshot(collection(fs, p), s => next({ docs: s.docs.map(x => ({ id: x.id, data: () => x.data() })), metadata: s.metadata }), err)
  }),
  /* ops: [{op:'set'|'update'|'delete', path, data}] — all or nothing */
  batch: async ops => {
    for (let i = 0; i < ops.length; i += 450) {
      const b = writeBatch(fs);
      for (const o of ops.slice(i, i + 450)) {
        const r = doc(fs, o.path);
        if (o.op === 'set') b.set(r, o.data); else if (o.op === 'update') b.update(r, o.data); else b.delete(r);
      }
      await b.commit();
    }
  }
};

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
export const SHIELD = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 4 5.5v6c0 4.6 3.4 8.4 8 10 4.6-1.6 8-5.4 8-10v-6z"/><rect x="9" y="10.5" width="6" height="5" rx="1"/><path d="M10.2 10.5V9a1.8 1.8 0 0 1 3.6 0v1.5"/></svg>';
export const ICONS = {
  vest: '<path d="M8 3 4 6v14h6v-7h4v7h6V6l-4-3c0 2.2-1.6 3.5-4 3.5S8 5.2 8 3z"/><path d="M7 12h3M14 12h3"/>',
  goggles: '<path d="M2 10h20"/><rect x="3" y="8" width="8" height="8" rx="3"/><rect x="13" y="8" width="8" height="8" rx="3"/><path d="M11 12h2"/>',
  gloves: '<path d="M7 20v-5l-2.6-3.4a1.4 1.4 0 0 1 2.2-1.8L8 11.5V5.5a1.4 1.4 0 0 1 2.8 0V10V4.4a1.4 1.4 0 0 1 2.8 0V10V5.6a1.4 1.4 0 0 1 2.8 0V14c0 2.6-1 4.6-2.4 6"/><path d="M6 20h9"/>',
  coat: '<path d="M9 3h6l5 3-1.8 5L16 10v11H8V10l-2.2 1L4 6z"/><path d="M12 6v15M9 3l3 3 3-3"/>',
  helmet: '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M2 16h20v2.5H2z"/><path d="M8 9.5c1 1.5 2.5 2.2 4 2.2s3-.7 4-2.2"/>',
  knee: '<rect x="6" y="2.5" width="12" height="19" rx="5"/><circle cx="12" cy="12" r="3.2"/><path d="M6 7h2M16 7h2M6 17h2M16 17h2"/>',
  gaiter: '<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M6 5v13a6 2 0 0 0 12 0V5"/><path d="M6 10c4 1.3 8 1.3 12 0"/>',
  shirt: '<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c0 2-1.6 3.3-4 3.3S8 5 8 3z"/>',
  boots: '<path d="M7 3h6v9l6.5 3.2c.9.4 1.5 1.3 1.5 2.3V20H4v-5l3-1.5z"/><path d="M4 17h17M13 8h-2"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2.5"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7M4 12h16"/>',
  light: '<path d="M8 2h8v5l-2 3v11h-4V10L8 7z"/><path d="M12 13v2"/>',
  radio: '<rect x="6" y="7" width="12" height="15" rx="2"/><path d="M9 7V2M9 11h6M9 14h6"/><circle cx="12" cy="18" r="1.2"/>',
  bottle: '<path d="M10 2h4v3l2 3v13H8V8l2-3z"/><path d="M8 12h8"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>'
};
export const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.box}</svg>`;

/* toast with optional action */
let undoFn = null;
export function toast(m, undo, label = 'ביטול') {
  $('#t-msg').textContent = m; undoFn = undo || null; $('#t-undo').textContent = undo ? label : '';
  const t = $('#toast'); t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), undo ? 5000 : 2400);
}
export function initToast() { $('#t-undo').onclick = () => { const f = undoFn; undoFn = null; $('#toast').classList.remove('on'); f && f(); }; }
export function note(m) { const n = $('#note'); if (!n) return; n.textContent = m || ''; n.style.display = m ? 'block' : 'none'; }

/* modal dialog built into the page */
export function modal(html, onSubmit, focusSel) {
  const ov = $('#ov'), f = $('#dlg'); f.innerHTML = html; ov.classList.add('on');
  const close = () => { ov.classList.remove('on'); f.onsubmit = null; f.onclick = null; ov.onkeydown = null; };
  f.onsubmit = e => { e.preventDefault(); if (onSubmit(new FormData(f), e.submitter) !== false) close(); };
  f.onclick = e => { if (e.target.closest('[data-x]')) close(); };
  ov.onkeydown = e => { if (e.key === 'Escape') close(); };
  ov.onclick = e => { if (e.target === ov) close(); };
  setTimeout(() => f.querySelector(focusSel || 'input,button')?.focus(), 30);
  return f;
}
export const closeModal = () => $('#ov').classList.remove('on');
export function confirmBox(title, ok) {
  return new Promise(res => {
    modal(`<h3>${esc(title)}</h3><div class="row2"><button class="btn dng" value="ok">${esc(ok)}</button><button class="btn" type="button" data-x>ביטול</button></div>`, (fd, sub) => { res(sub?.value === 'ok'); }, 'button[data-x]');
    const ov = $('#ov'); const obs = new MutationObserver(() => { if (!ov.classList.contains('on')) { obs.disconnect(); res(false); } }); obs.observe(ov, { attributes: true });
  });
}

export const TZF = [['company', 'פלוגה'], ['platoon', 'מחלקה'], ['pid', 'מס׳ אישי'], ['weapon', 'מס׳ נשק'], ['scope', 'מס׳ כוונת']];
export const exRowHtml = (e = {}, list = 'ex-names') => `<div class="exrow"><input data-en placeholder="פריט" list="${list}" value="${esc(e.name || '')}" aria-label="שם פריט"><input data-ev placeholder="מספר" dir="ltr" value="${esc(e.num || '')}" aria-label="מספר פריט"><button type="button" class="rm" data-rm aria-label="הסרת פריט">×</button></div>`;
export const readExtras = root => [...root.querySelectorAll('.exrow')].map(x => ({ name: x.querySelector('[data-en]').value.trim(), num: x.querySelector('[data-ev]').value.trim() })).filter(e => e.name || e.num);
