import { TEAM_QS, TEAM_NAME, configured, auth, db, deleteField, $, esc, CHECK, SHIELD, ICONS, ico, toast, initToast, note, modal, closeModal, confirmBox, TZF, exRowHtml, readExtras } from './common.js?v=10';
import { USER_DOMAIN } from './config.js?v=10';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

let items = [], members = [], tz = [], subs = [], codes = {}, answers = [], tzq = '', tzOpen = false, allOpen = false, allItems = '[]';
let loaded = false, seen = {}, unsubs = [];
const st = { f: 'all', q: '' }, pend = {}, chains = {};
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const d = new Date();
const SURVEY_URL = new URL('survey.html', location.href).href.split(/[?#]/)[0] + TEAM_QS;
$('#today').textContent = TEAM_NAME || d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
if (TEAM_NAME) document.title = `SAMAL ${TEAM_NAME}`;
$('#l-ic').innerHTML = SHIELD;
initToast();

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name), 'he');
const norm = v => v === true ? 1 : v === 2 ? 2 : (Number(v) || 0) > 0 ? 1 : 0;
/* 0 = missing, 1 = received from the unit, 2 = has their own from home */
const stOf = (m, iid) => { const p = pend[m.id + '|' + iid]; if (p !== undefined) return p; const a = answers.find(x => x.memberId === m.id && x.itemId === iid); if (a) return norm(a.v); return norm(m.got?.[iid]); };
const has = (m, iid) => stOf(m, iid) > 0;
const HOMEIC = '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></svg>';
const STL = ['✗', 'קיבל', 'יש מהבית'];
const missOf = it => members.filter(m => !has(m, it.id));
const memberMiss = m => items.filter(it => !has(m, it.id));
const sorted = () => [...members].sort(byOrder);
function write(key, fn) { chains[key] = (chains[key] || Promise.resolve()).then(fn).catch(e => { console.error(e); toast('השמירה נכשלה, נסו שוב'); }); return chains[key]; }
const cur = () => items.find(x => 'item-' + x.id === location.hash.slice(1));
const codeOf = mid => Object.keys(codes).find(c => codes[c].memberId === mid);

/* ---------- login ---------- */
if (!configured) {
  $('#v-login').hidden = false;
  $('#login').innerHTML = '<div class="hd"><span class="bic">' + SHIELD + '</span><h2 class="disp">הגדרה חסרה</h2><p class="mut">צריך למלא את הגדרות Firebase בקובץ config.js</p></div>';
} else {
  onAuthStateChanged(auth, u => {
    const ok = !!u;
    document.body.classList.toggle('out', !ok);
    $('#v-login').hidden = ok;
    if (ok) start(); else { stop(); for (const v of ['hub', 'short', 'item', 'team', 'tz']) $('#v-' + v).hidden = true; setTimeout(() => $('#l-u').focus(), 50); }
  });
  $('#login').onsubmit = async e => {
    e.preventDefault();
    const u = $('#l-u').value.trim().toLowerCase(), p = $('#l-p').value, err = $('#l-err'), btn = $('#login .btn');
    err.hidden = true; btn.disabled = true;
    try { await signInWithEmailAndPassword(auth, u.includes('@') ? u : `${u}@${USER_DOMAIN}`, p); $('#l-p').value = ''; }
    catch (x) { err.textContent = x?.code === 'auth/too-many-requests' ? 'יותר מדי ניסיונות, נסו שוב בעוד כמה דקות' : x?.code === 'auth/network-request-failed' ? 'אין חיבור לאינטרנט' : 'שם משתמש או סיסמה שגויים'; err.hidden = false; }
    btn.disabled = false;
  };
  $('#logout').onclick = async () => { if (await confirmBox('לצאת מהמערכת?', 'יציאה')) signOut(auth); };
}

function start() {
  if (unsubs.length) return;
  loaded = false; seen = {};
  const timer = setTimeout(() => note('אין חיבור כרגע, ייתכן שהנתונים לא מעודכנים'), 10000);
  const ok = s => { if (!s.metadata.fromCache) { clearTimeout(timer); note(''); } };
  const fail = e => { console.error(e); clearTimeout(timer); loaded = true; note('אין הרשאה לנתונים. בדקו את כללי האבטחה ב-Firebase'); route(); };
  const sub = (name, fn) => unsubs.push(db.collection(name).onSnapshot(s => { fn(s.docs.map(x => ({ id: x.id, ...x.data() }))); seen[name] = true; loaded = seen.items && seen.members; ok(s); route(); }, fail));
  sub('items', l => { items = l.sort(byOrder); syncStatus(); syncAllItems(); });
  sub('members', l => { members = l; applyAnswers(); syncStatus(); });
  sub('tz', l => { tz = l; });
  sub('tzsub', l => { subs = l; syncStatus(); });
  sub('codes', l => { codes = Object.fromEntries(l.map(x => [x.id, x])); });
  sub('answers', l => { answers = l; applyAnswers(); });
  unsubs.push(db.doc('settings/tzform').onSnapshot(s => { tzOpen = !!s.data()?.open; route(); }, () => { }));
  unsubs.push(db.doc('settings/allform').onSnapshot(s => { allOpen = !!s.data()?.open; allItems = JSON.stringify(s.data()?.items || []); syncAllItems(); $('#all-dot').hidden = !allOpen; }, () => { }));
  route();
}
function stop() { unsubs.forEach(u => u()); unsubs = []; items = []; members = []; tz = []; subs = []; codes = {}; answers = []; }

/* survey answers from teammates: fold them into the member's record */
let applying = false;
async function applyAnswers() {
  if (applying || !answers.length || !members.length) return;
  applying = true;
  const ops = [];
  for (const a of answers) {
    if (members.some(m => m.id === a.memberId) && items.some(i => i.id === a.itemId)) ops.push({ op: 'update', path: 'members/' + a.memberId, data: { ['got.' + a.itemId]: norm(a.v) } });
    ops.push({ op: 'delete', path: 'answers/' + a.id });
  }
  try { await db.batch(ops); } catch (e) { console.error(e); }
  applying = false;
}

/* keep the open equipment survey's item list in step with the hub */
function syncAllItems() {
  if (!allOpen || !seen.items) return;
  const now = JSON.stringify(surveyItems());
  if (now !== allItems) { allItems = now; write('settings/allform', () => db.doc('settings/allform').update({ items: JSON.parse(now) })); }
}

/* each teammate's code document carries a copy of what they already received, so the equipment survey opens pre-filled */
let syncing = false, syncAgain = false;
async function syncStatus() {
  if (!seen.items || !seen.members || !seen.tzsub || !seen.codes) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  const ops = [];
  for (const s of subs) {
    const m = members.find(x => x.id === s.memberId); if (!m) continue;
    const got = Object.fromEntries(items.map(it => [it.id, norm(m.got?.[it.id])]));
    const same = Object.keys(s.got || {}).length === items.length && items.every(it => s.got[it.id] === got[it.id]);
    if (!same) ops.push({ op: 'update', path: 'tzsub/' + s.id, data: { got } });
  }
  try { if (ops.length) await db.batch(ops); } catch (e) { console.error(e); }
  syncing = false;
  if (syncAgain) { syncAgain = false; syncStatus(); }
}

/* ---------- views ---------- */
let from = '';
function route() {
  if (document.body.classList.contains('out')) return;
  const h = location.hash.slice(1), it = cur();
  const view = h === 'team' ? 'team' : h === 'short' ? 'short' : h === 'tz' ? 'tz' : (it ? 'item' : 'hub');
  for (const v of ['hub', 'short', 'item', 'team', 'tz']) $('#v-' + v).hidden = view !== v;
  $('#hback').hidden = view === 'hub';
  const navOn = { hub: 'nav-hub', item: 'nav-hub', tz: 'nav-hub', short: 'nav-short', team: 'nav-team' }[view];
  for (const id of ['nav-hub', 'nav-short', 'nav-team']) { const a = $('#' + id); id === navOn ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  $('#badge').hidden = !(loaded && items.some(i => missOf(i).length));
  ({ hub: renderHub, short: renderShort, item: () => renderItem(it), team: renderTeam, tz: renderTz })[view]();
}
function renderHub() {
  if (!loaded) return;
  const full = members.filter(m => !memberMiss(m).length).length;
  $('#sum').textContent = members.length ? `${full}/${members.length} קיבלו הכל` : '';
  $('#import').hidden = !!(items.length || members.length);
  const n = tzAll().length;
  $('#tiles').innerHTML = `<button class="locker" data-tz><span class="lic">${SHIELD}</span><span><b>צל״מים</b><small class="num">${n ? n + ' רשומות' : ''}</small></span></button>`
    + items.map(it => {
      const n = missOf(it).length;
      return `<button class="tile ${n ? '' : 'done'}" data-go="${esc(it.id)}" aria-label="${esc(it.name)}: חסרים ${n} מתוך ${members.length}${it.survey ? ', סקר פתוח' : ''}"><span class="tr"><span class="ic">${ico(it.icon)}</span><span class="ct num">${n}/${members.length}</span></span><span></span><span class="nm">${esc(it.name)}</span>${it.survey ? '<span class="dot"></span>' : ''}</button>`;
    }).join('')
    + `<button class="tile add" id="add-item"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>פריט חדש</button>`;
}
function renderShort() {
  if (!loaded) { $('#sgroups').innerHTML = '<div class="empty">טוען…</div>'; return; }
  const rows = items.map(it => [it, missOf(it), sorted().filter(m => stOf(m, it.id) === 2)]);
  const open = rows.filter(([, ms, hs]) => ms.length || hs.length), done = rows.filter(([, ms, hs]) => !ms.length && !hs.length);
  const chips = (l, cls = '') => l.map(m => `<span class="chip ${cls}">${esc(m.name)}</span>`).join('');
  $('#sgroups').innerHTML = open.length ? open.map(([it, ms, hs]) => `<div class="sg"><button data-go="${esc(it.id)}"><span class="ic">${ico(it.icon)}</span><b>${esc(it.name)}</b><span class="ct num ${ms.length ? '' : 'done'}">${ms.length}/${members.length}</span></button>
    ${ms.length ? `<div class="names"><span class="nl">חסר</span>${chips([...ms].sort(byOrder))}</div>` : ''}
    ${hs.length ? `<div class="names"><span class="nl home">הביאו מהבית</span>${chips(hs, 'home')}</div>` : ''}</div>`).join('')
    : `<div class="empty">אין חוסרים</div>`;
  $('#okline').innerHTML = open.length && done.length ? `הושלמו: ${done.map(([it]) => `<span class="chip">${esc(it.name)}</span>`).join('')}` : '';
}
function renderItem(it) {
  const ms = missOf(it).length, tot = members.length, hm = members.filter(m => stOf(m, it.id) === 2).length;
  $('#i-ic').innerHTML = ico(it.icon); $('#i-name').textContent = it.name; $('#i-live').hidden = !it.survey;
  const ct = $('#i-ct'); ct.textContent = `${ms}/${tot}`; ct.classList.toggle('done', !ms); ct.setAttribute('aria-label', `חסרים ${ms} מתוך ${tot}`);
  $('#c-all').textContent = tot; $('#c-miss').textContent = ms; $('#c-got').textContent = tot - ms - hm; $('#c-home').textContent = hm;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === st.f));
  const q = st.q.trim();
  const want = { all: null, miss: 0, got: 1, home: 2 }[st.f];
  const list = sorted().filter(m => (want === null || stOf(m, it.id) === want) && (!q || String(m.name).includes(q)));
  $('#i-list').innerHTML = list.length ? list.map(m => { const s = stOf(m, it.id); return `<li class="st${s}"><button class="row" role="checkbox" aria-checked="${s === 1}" data-m="${esc(m.id)}"><span class="box">${CHECK}</span><span class="who">${esc(m.name)}</span></button><button class="hm" type="button" aria-pressed="${s === 2}" data-hm="${esc(m.id)}" aria-label="${esc(m.name)}: הביא מהבית">הביא מהבית</button></li>`; }).join('')
    : `<li><div class="row" style="color:var(--mute)">${tot ? (st.f === 'miss' ? 'כולם קיבלו' : 'אין תוצאות') : 'אין חברי צוות'}</div></li>`;
}
function renderTeam() {
  $('#t-count').textContent = members.length || '';
  $('#t-list').innerHTML = members.length ? sorted().map(m => `<li><button class="trow" data-mo="${esc(m.id)}"><span class="who">${esc(m.name)}</span><svg class="i" viewBox="0 0 24 24" style="color:var(--mute)"><path d="M15 5l-7 7 7 7"/></svg></button></li>`).join('')
    : `<li><div class="trow" style="color:var(--mute)">${loaded ? 'אין עדיין חברי צוות' : 'טוען…'}</div></li>`;
}

/* ---------- items ---------- */
function itemDialog(it) {
  let sel = it?.icon || 'box';
  const f = modal(`<h3>${it ? 'עריכת פריט' : 'פריט חדש'}</h3><label for="f-n">שם</label><input id="f-n" name="n" required value="${esc(it?.name || '')}" autocomplete="off"><label>אייקון</label><div class="icons">${Object.keys(ICONS).map(k => `<button type="button" data-ic="${k}" aria-label="${k}" aria-pressed="${k === sel}">${ico(k)}</button>`).join('')}</div>
    <div class="row2"><button class="btn pri" value="save">${it ? 'שמירה' : 'הוספה'}</button><button class="btn" type="button" data-x>ביטול</button>${it ? '<span class="sp"></span><button class="btn dng" value="del">מחיקה</button>' : ''}</div>`,
    (fd, sub) => {
      if (sub?.value === 'del') { setTimeout(() => deleteItem(it)); return; }
      const name = String(fd.get('n')).trim(); if (!name) return false;
      if (items.some(x => x.name === name && x.id !== it?.id)) { toast('פריט בשם הזה כבר קיים'); return false; }
      if (it) write('items/' + it.id, () => db.doc('items/' + it.id).update({ name, icon: sel }));
      else {
        const id = newId('i'), order = Math.max(0, ...items.map(x => x.order || 0)) + 1;
        write('items/' + id, () => db.doc('items/' + id).set({ name, icon: sel, order, survey: false })).then(() => toast(`${name} נוסף`, () => surveyDialog({ id, name, icon: sel }), 'שליחת סקר'));
      }
    });
  f.querySelector('.icons').addEventListener('click', e => { const b = e.target.closest('[data-ic]'); if (!b) return; sel = b.dataset.ic; f.querySelectorAll('[data-ic]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
}
async function deleteItem(it) {
  if (!await confirmBox(`למחוק את ${it.name}?`, 'מחיקה')) return;
  const data = { name: it.name, icon: it.icon || 'box', order: it.order || 0, survey: false };
  await write('items/' + it.id, () => db.doc('items/' + it.id).delete()); location.hash = '';
  toast('הפריט נמחק', () => write('items/' + it.id, () => db.doc('items/' + it.id).set(data)));
}
function toggle(mid, iid, to) {
  const m = members.find(x => x.id === mid); if (!m) return;
  const key = mid + '|' + iid, cur0 = stOf(m, iid), v = to === undefined ? (cur0 === 1 ? 0 : 1) : (cur0 === to ? 0 : to); pend[key] = v; route();
  write('members/' + mid, () => db.doc('members/' + mid).update({ ['got.' + iid]: v })).then(() => { if (pend[key] === v) delete pend[key]; });
}

/* ---------- team ---------- */
async function addMembers(text) {
  const names = text.split(/[,\n]/).map(s => s.trim()).filter(Boolean).filter((n, i, a) => a.indexOf(n) === i);
  const fresh = names.filter(n => !members.some(m => m.name === n));
  if (!fresh.length) { if (names.length) toast('השם כבר קיים'); return; }
  let order = Math.max(0, ...members.map(x => x.order || 0));
  await write('members', () => db.batch(fresh.map(name => ({ op: 'set', path: 'members/' + newId('m'), data: { name, order: ++order, got: {} } }))));
  toast(fresh.length > 1 ? `נוספו ${fresh.length}` : `${fresh[0]} נוסף/ה`);
}
function memberOverlay(m) {
  const by = s => items.filter(it => stOf(m, it.id) === s), code = codeOf(m.id);
  const row = (it, s) => `<li class="${['no', 'ok', 'hs'][s]}"><span class="mi">${s === 1 ? CHECK : s === 2 ? HOMEIC : ico(it.icon)}</span><span class="mn">${esc(it.name)}</span><span class="ms">${['חסר', 'קיבל', 'מהבית'][s]}</span></li>`;
  const f = modal(`<h3>${esc(m.name)}</h3>${items.length ? `<ul class="mlist">${[0, 2, 1].flatMap(s => by(s).map(it => row(it, s))).join('')}</ul>` : ''}
    <div class="codebox"><div class="cl">קוד אישי לטפסים</div>${code ? `<div class="cv" dir="ltr">${esc(code)}</div><div class="cacts"><button class="btn" type="button" id="c-copy">העתקה</button><a class="btn" href="${waCode(m, code)}" target="_blank" rel="noopener">וואטסאפ</a><button class="btn" type="button" id="c-new">קוד חדש</button></div>` : `<button class="btn pri" type="button" id="c-new" style="width:100%">יצירת קוד</button>`}</div>
    <div class="row2"><button class="btn pri" type="button" data-x>סגירה</button><span class="sp"></span><button class="btn" value="edit">עריכה</button></div>`,
    (fd, sub) => { if (sub?.value === 'edit') setTimeout(() => memberDialog(m)); }, 'button[data-x]');
  f.querySelector('#c-copy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(code); toast('הקוד הועתק'); } catch { toast('ההעתקה נכשלה'); } });
  f.querySelector('#c-new').onclick = async () => {
    if (code && !await confirmBox(`להחליף את הקוד של ${m.name}? הקוד הישן יפסיק לעבוד`, 'קוד חדש')) { memberOverlay(m); return; }
    await newCode(m); memberOverlay(members.find(x => x.id === m.id) || m);
  };
}
function memberDialog(m) {
  modal(`<h3>${esc(m.name)}</h3><label for="f-n">שם</label><input id="f-n" name="n" required value="${esc(m.name)}" autocomplete="off"><div class="row2"><button class="btn pri" value="save">שמירה</button><button class="btn" type="button" data-x>ביטול</button><span class="sp"></span><button class="btn dng" value="del">הסרה</button></div>`,
    (fd, sub) => {
      const code = codeOf(m.id);
      if (sub?.value === 'del') {
        const snap = { name: m.name, order: m.order || 0, got: { ...(m.got || {}) } };
        const ops = [{ op: 'delete', path: 'members/' + m.id }];
        if (code) ops.push({ op: 'delete', path: 'codes/' + code });
        write('members/' + m.id, () => db.batch(ops)).then(() => toast(`${m.name} הוסר/ה`, () => write('members/' + m.id, () => db.doc('members/' + m.id).set(snap))));
        return;
      }
      const n = String(fd.get('n')).trim(); if (!n) return false;
      if (n !== m.name) {
        const ops = [{ op: 'update', path: 'members/' + m.id, data: { name: n } }];
        if (code) ops.push({ op: 'update', path: 'codes/' + code, data: { name: n } });
        write('members/' + m.id, () => db.batch(ops));
      }
    });
}

/* ---------- personal codes ---------- */
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genCode() { const a = new Uint32Array(8); crypto.getRandomValues(a); return [...a].map(x => ABC[x % ABC.length]).join(''); }
const waCode = (m, code) => 'https://wa.me/?text=' + encodeURIComponent(`${m.name}, זה הקוד האישי שלך לטפסי הציוד: ${code}\nלא להעביר לאחרים.`);
function codeOps(m) {
  const old = codeOf(m.id), code = genCode(), prev = old ? subs.find(s => s.id === old) : null;
  const ops = [{ op: 'set', path: 'codes/' + code, data: { memberId: m.id, name: m.name } },
  { op: 'set', path: 'tzsub/' + code, data: prev ? { ...Object.fromEntries(Object.entries(prev).filter(([k]) => k !== 'id')), memberId: m.id } : { memberId: m.id, name: m.name, filled: false } }];
  if (old) ops.push({ op: 'delete', path: 'codes/' + old }, { op: 'delete', path: 'tzsub/' + old });
  return ops;
}
async function newCode(m) { await write('codes', () => db.batch(codeOps(m))); toast('הקוד נוצר'); }
function codesDialog() {
  const list = sorted();
  const missing = list.filter(m => !codeOf(m.id));
  const f = modal(`<h3>קודים אישיים</h3>
    <ul class="clist">${list.map(m => { const c = codeOf(m.id); return `<li><span class="cn">${esc(m.name)}</span>${c ? `<code>${esc(c)}</code><a href="${waCode(m, c)}" target="_blank" rel="noopener">שליחה</a>` : '<span style="color:var(--mute)">אין קוד</span>'}</li>`; }).join('')}</ul>
    <div class="row2">${missing.length ? `<button class="btn pri" type="button" id="c-all">יצירת קודים לכולם (${missing.length})</button>` : ''}<button class="btn" type="button" data-x>סגירה</button></div>`, () => { }, 'button[data-x]');
  f.querySelector('#c-all')?.addEventListener('click', async () => {
    await write('codes', () => db.batch(missing.flatMap(codeOps)));
    toast(`נוצרו ${missing.length} קודים`); setTimeout(codesDialog, 300);
  });
}

/* ---------- survey links ---------- */
function shareLinkDialog({ title, url, msg, onClose, closeLabel }) {
  const f = modal(`<h3>${esc(title)}</h3><input readonly id="sv-url" value="${esc(url)}" dir="ltr" aria-label="קישור">
    <div class="row2"><button class="btn pri" type="button" id="sv-copy">העתקת קישור</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">וואטסאפ</a><span class="sp"></span><button class="btn dng" value="close">${esc(closeLabel)}</button></div>`,
    (fd, sub) => { if (sub?.value === 'close') onClose(); }, '#sv-copy');
  f.querySelector('#sv-url').onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  f.querySelector('#sv-copy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch { const i = f.querySelector('#sv-url'); i.focus(); i.select(); toast('סמנו והעתיקו את הקישור'); } };
}
async function surveyDialog(it) {
  if (!it.survey) await write('items/' + it.id, () => db.doc('items/' + it.id).update({ survey: true }));
  const url = `${SURVEY_URL}#item-${it.id}`;
  shareLinkDialog({ title: `סקר ${it.name}`, url, msg: `${it.name}: סמנו אם קיבלתם (עם הקוד האישי)\n${url}`, closeLabel: 'סגירת סקר', onClose: () => write('items/' + it.id, () => db.doc('items/' + it.id).update({ survey: false })).then(() => toast('הסקר נסגר')) });
}
const surveyItems = () => items.map(it => ({ id: it.id, name: it.name, icon: it.icon || 'box' }));
async function allSurveyDialog() {
  await write('settings/allform', () => db.doc('settings/allform').set({ open: true, items: surveyItems() }));
  const url = `${SURVEY_URL}#all`;
  shareLinkDialog({ title: 'סקר ציוד', url, msg: `סקר ציוד: סמנו מה קיבלתם (עם הקוד האישי)\n${url}`, closeLabel: 'סגירת סקר', onClose: () => write('settings/allform', () => db.doc('settings/allform').set({ open: false, items: [] })).then(() => toast('הסקר נסגר')) });
}
async function tzFormDialog() {
  if (!tzOpen) await write('settings/tzform', () => db.doc('settings/tzform').set({ open: true }));
  const url = `${SURVEY_URL}#tz`;
  shareLinkDialog({ title: 'טופס צל״מים', url, msg: `צל״מים: מלאו את הפרטים שלכם (עם הקוד האישי)\n${url}`, closeLabel: 'סגירת טופס', onClose: () => write('settings/tzform', () => db.doc('settings/tzform').set({ open: false })).then(() => toast('הטופס נסגר')) });
}

/* ---------- צל"מים ---------- */
const tzAll = () => [...tz.map(r => ({ ...r, path: 'tz/' + r.id })), ...subs.filter(r => r.filled).map(r => ({ ...r, path: 'tzsub/' + r.id, self: true }))];
const tzSort = (a, b) => String(a.company || '').localeCompare(String(b.company || ''), 'he', { numeric: true }) || String(a.platoon || '').localeCompare(String(b.platoon || ''), 'he', { numeric: true }) || String(a.name || '').localeCompare(String(b.name || ''), 'he');
function renderTz() {
  const all = tzAll(); $('#tz-count').textContent = all.length || ''; $('#tz-live').hidden = !tzOpen;
  if (!loaded) { $('#tz-list').innerHTML = '<div class="empty">טוען…</div>'; return; }
  const q = tzq.trim();
  const list = all.filter(r => !q || [r.name, ...TZF.map(([k]) => r[k]), ...(r.extras || []).flatMap(e => [e.name, e.num])].some(v => String(v || '').includes(q))).sort(tzSort);
  const v = x => x ? esc(x) : '<span style="color:var(--mute)">—</span>';
  $('#tz-list').innerHTML = list.length ? list.map(r => `<div class="tzc" role="button" tabindex="0" data-tze="${esc(r.path)}"><div class="tzn">${esc(r.name)}</div><div class="unit">${r.self ? '<span class="chip" style="background:var(--deep);color:#eef0e0">מילא/ה בטופס</span>' : ''}${r.company ? `<span class="chip">פלוגה ${esc(r.company)}</span>` : ''}${r.platoon ? `<span class="chip">מחלקה ${esc(r.platoon)}</span>` : ''}</div>
    <dl><div><dt>מס׳ אישי</dt><dd class="num">${v(r.pid)}</dd></div><div><dt>נשק</dt><dd class="num">${v(r.weapon)}</dd></div><div><dt>כוונת</dt><dd class="num">${v(r.scope)}</dd></div>${(r.extras || []).length ? `<div class="ex">${r.extras.map(e => `<span>${esc(e.name)} <b class="num">${esc(e.num)}</b></span>`).join('')}</div>` : ''}</dl></div>`).join('')
    : `<div class="empty">${all.length ? 'אין תוצאות' : 'אין עדיין רשומות'}</div>`;
}
function tzDialog(r) {
  const exNames = [...new Set(tzAll().flatMap(x => (x.extras || []).map(e => e.name)).filter(Boolean))];
  const fld = (k, l, num) => `<div><label for="tz-${k}">${l}</label><input id="tz-${k}" name="${k}" value="${esc(r?.[k] || '')}" autocomplete="off"${num ? ' dir="ltr" inputmode="numeric"' : ''}></div>`;
  const f = modal(`<h3>${r ? esc(r.name) : 'צל״מ חדש'}</h3>
    <label for="tz-name">שם מלא</label><input id="tz-name" name="name" required list="tm-names" value="${esc(r?.name || '')}" autocomplete="off">
    <datalist id="tm-names">${sorted().map(m => `<option value="${esc(m.name)}">`).join('')}</datalist>
    <datalist id="ex-names">${['אקילה', ...exNames.filter(n => n !== 'אקילה')].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="fgrid">${fld('company', 'פלוגה')}${fld('platoon', 'מחלקה')}</div>
    <div class="fgrid">${fld('pid', 'מס׳ אישי', 1)}${fld('weapon', 'מס׳ נשק')}</div>
    ${fld('scope', 'מס׳ כוונת')}
    <label>פריטים נוספים</label><div id="exs">${(r?.extras || []).map(e => exRowHtml(e)).join('')}</div><button type="button" class="addex" id="ex-add">+ פריט</button>
    <div class="row2"><button class="btn pri" value="save">${r ? 'שמירה' : 'הוספה'}</button><button class="btn" type="button" data-x>ביטול</button>${r ? '<span class="sp"></span><button class="btn dng" value="del">מחיקה</button>' : ''}</div>`,
    (fd, sub) => {
      if (sub?.value === 'del') { setTimeout(() => tzDelete(r)); return; }
      const name = String(fd.get('name')).trim(); if (!name) return false;
      const rec = { name, extras: readExtras(f) };
      for (const [k] of TZF) rec[k] = String(fd.get(k) || '').trim();
      if (r?.self) write(r.path, () => db.doc(r.path).update({ ...rec, filled: true })).then(() => toast('נשמר'));
      else { const p = r?.path || 'tz/' + newId('t'); write(p, () => db.doc(p).set(rec)).then(() => toast(r ? 'נשמר' : `${name} נוסף/ה`)); }
    }, '#tz-name');
  f.querySelector('#ex-add').onclick = () => { f.querySelector('#exs').insertAdjacentHTML('beforeend', exRowHtml()); f.querySelector('#exs .exrow:last-child [data-en]').focus(); };
  f.querySelector('#exs').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) b.closest('.exrow').remove(); });
}
async function tzDelete(r) {
  if (!await confirmBox(`למחוק את ${r.name}?`, 'מחיקה')) return;
  const { id, path, self, ...data } = r;
  if (self) {
    await write(path, () => db.doc(path).set({ memberId: data.memberId, name: data.name, filled: false }));
    toast('הרשומה נמחקה', () => write(path, () => db.doc(path).set(data)));
  } else {
    await write(path, () => db.doc(path).delete());
    toast('הרשומה נמחקה', () => write(path, () => db.doc(path).set(data)));
  }
}

/* ---------- import (first run) ---------- */
$('#imp-f').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let j; try { j = JSON.parse(await file.text()); } catch { toast('הקובץ לא תקין'); return; }
  const ops = [];
  for (const [col, key] of [['items', 'items'], ['members', 'members'], ['tz', 'tz']]) for (const x of j[key] || []) { const { id, ...data } = x; if (id) ops.push({ op: 'set', path: col + '/' + id, data }); }
  if (!ops.length) { toast('אין נתונים בקובץ'); return; }
  try { await db.batch(ops); toast('הנתונים יובאו'); } catch (x) { console.error(x); toast('הייבוא נכשל'); }
};

/* ---------- export ---------- */
let xlsxP = null;
function loadXlsx() { return xlsxP ??= new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js'; s.onload = () => ok(window.XLSX); s.onerror = () => { xlsxP = null; bad(); }; document.head.appendChild(s); }); }
const dstr = () => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
const clean = s => String(s).replace(/[\\/?*[\]:"']/g, '').slice(0, 31) || 'גיליון';
const XC = { deep: '2C3212', od: '4B5320', line: 'C6CBBB', zebra: 'F4F5EF', foot: 'E3E6D3', ok: 'E6EED8', okT: '3C5A12', miss: 'FCEFC2', missT: '7A5300', mute: '6B7262', ink: '1C1F16' };
function makeSheet(X, { title, sub, head, rows, foot = [], center = [] }) {
  const n = head.length, line = { style: 'thin', color: { rgb: XC.line } }, border = { top: line, bottom: line, left: line, right: line };
  const aoa = [[title], [sub || ''], head, ...rows, ...foot];
  const ws = X.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: n - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: n - 1 } }];
  const font = (o = {}) => ({ name: 'Arial', sz: 11, color: { rgb: XC.ink }, ...o });
  const al = (h = 'right') => ({ horizontal: h, vertical: 'center', wrapText: true, readingOrder: 2, indent: h === 'right' ? 1 : 0 });
  const wch = head.map((h, c) => { let m = String(h).length; for (const r of [...rows, ...foot]) m = Math.max(m, String(r[c] ?? '').length); return Math.min(46, Math.max(h === '#' ? 6 : 12, m + 5)); });
  ws['!cols'] = wch.map(w => ({ wch: w }));
  const hts = [30, 20, 26];
  for (let r = 0; r < aoa.length; r++) {
    let lines = 1;
    for (let c = 0; c < n; c++) {
      const ref = X.utils.encode_cell({ r, c });
      const cell = ws[ref] || (ws[ref] = { t: 's', v: '' });
      if (r === 0) { cell.s = { font: font({ sz: 15, bold: true, color: { rgb: 'FFFFFF' } }), fill: { patternType: 'solid', fgColor: { rgb: XC.deep } }, alignment: al() }; continue; }
      if (r === 1) { cell.s = { font: font({ sz: 10, color: { rgb: XC.mute } }), alignment: al() }; continue; }
      if (r === 2) { cell.s = { font: font({ bold: true, color: { rgb: 'FFFFFF' } }), fill: { patternType: 'solid', fgColor: { rgb: XC.od } }, alignment: al('center'), border }; continue; }
      const isFoot = r >= 3 + rows.length, v = String(cell.v ?? '');
      lines = Math.max(lines, Math.ceil(v.length / Math.max(1, wch[c] - 3)) || 1);
      const s = { font: font(isFoot ? { bold: true } : {}), alignment: al(center.includes(c) ? 'center' : 'right'), border };
      if (isFoot) s.fill = { patternType: 'solid', fgColor: { rgb: XC.foot } };
      else if ((r - 3) % 2) s.fill = { patternType: 'solid', fgColor: { rgb: XC.zebra } };
      if (!isFoot && (v === '✓' || v === 'קיבל')) { s.fill = { patternType: 'solid', fgColor: { rgb: XC.ok } }; s.font = font({ bold: true, color: { rgb: XC.okT } }); }
      if (!isFoot && v === 'יש מהבית') { s.fill = { patternType: 'solid', fgColor: { rgb: 'DCE7F2' } }; s.font = font({ bold: true, color: { rgb: '2F4A66' } }); }
      if (!isFoot && (v === '✗' || v === 'לא קיבל')) { s.fill = { patternType: 'solid', fgColor: { rgb: XC.miss } }; s.font = font({ bold: true, color: { rgb: XC.missT } }); }
      cell.s = s;
    }
    if (r > 2) hts[r] = Math.max(22, lines * 15 + 8);
  }
  ws['!rows'] = hts.map(h => ({ hpt: h }));
  return ws;
}
function newBook(X) { const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; return wb; }
function itemSpec(it) {
  const ms = missOf(it).length;
  const hm = members.filter(m => stOf(m, it.id) === 2).length;
  return { title: it.name, sub: dstr(), head: ['#', 'שם', 'סטטוס'], rows: sorted().map((m, i) => [i + 1, m.name, STL[stOf(m, it.id)]]), foot: [['', 'קיבלו', members.length - ms - hm], ['', 'יש מהבית', hm], ['', 'לא קיבלו', ms]], center: [0, 2] };
}
function buildBook(X, kind, it) {
  const wb = newBook(X);
  if (kind === 'item') { X.utils.book_append_sheet(wb, makeSheet(X, itemSpec(it)), clean(it.name)); return [wb, `${clean(it.name)} ${dstr()}.xlsx`]; }
  if (kind === 'tz') {
    const list = tzAll().sort(tzSort);
    const exNames = [...new Set(list.flatMap(r => (r.extras || []).map(e => e.name || 'פריט נוסף')))];
    X.utils.book_append_sheet(wb, makeSheet(X, {
      title: 'צל״מים', sub: dstr(), head: ['#', 'שם מלא', ...TZF.map(([, l]) => l), ...exNames],
      rows: list.map((r, i) => [i + 1, r.name || '', ...TZF.map(([k]) => String(r[k] || '')), ...exNames.map(n => (r.extras || []).filter(e => (e.name || 'פריט נוסף') === n).map(e => e.num).join(', '))]), center: [0, 2, 3]
    }), 'צלמים');
    return [wb, `צלמים ${dstr()}.xlsx`];
  }
  const ms = sorted(), n = items.length;
  X.utils.book_append_sheet(wb, makeSheet(X, {
    title: 'דוח ציוד', sub: dstr(), head: ['#', 'שם', ...items.map(x => x.name), 'חסרים'],
    rows: ms.map((p, i) => [i + 1, p.name, ...items.map(x => ['✗', '✓', 'יש מהבית'][stOf(p, x.id)]), memberMiss(p).length]),
    foot: [['', 'חסרים', ...items.map(x => `${missOf(x).length}/${members.length}`), '']], center: [0, ...items.map((_, i) => i + 2), n + 2]
  }), 'סיכום');
  X.utils.book_append_sheet(wb, makeSheet(X, {
    title: 'חוסרים לפי פריט', sub: dstr(), head: ['פריט', 'חסרים', 'שמות', 'יש מהבית'],
    rows: items.filter(x => missOf(x).length || members.some(p => stOf(p, x.id) === 2)).map(x => { const l = missOf(x); return [x.name, `${l.length}/${members.length}`, [...l].sort(byOrder).map(p => p.name).join(', '), sorted().filter(p => stOf(p, x.id) === 2).map(p => p.name).join(', ')]; }), center: [1]
  }), 'חוסרים');
  items.forEach(x => X.utils.book_append_sheet(wb, makeSheet(X, itemSpec(x)), clean(x.name)));
  return [wb, `דוח ציוד ${dstr()}.xlsx`];
}
function itemText(it) { const ms = [...missOf(it)].sort(byOrder); return `${it.name}: חסרים ${ms.length}/${members.length}` + (ms.length ? '\n' + ms.map(m => '- ' + m.name).join('\n') : ''); }
const allText = () => `ציוד, ${dstr()}\n\n` + items.map(itemText).join('\n\n');
const XL = '<svg class="i" viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5z"/><path d="M8.5 11l5 6M13.5 11l-5 6"/></svg>';
const SH = '<svg class="i" viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>';
const WA = '<svg class="i" viewBox="0 0 24 24"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.3 2.2 2.3 4.2 4.5 4.5l1-1.2 1.8.9c-.3 1.3-1.3 1.8-2.3 1.8-3.3-.3-6-3-6.3-6.3 0-1 .5-2 1.8-2.3l.9 1.8z"/></svg>';
const CP = '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="1.5"/><path d="M16 8V4.5A1.5 1.5 0 0 0 14.5 3h-9A1.5 1.5 0 0 0 4 4.5v12A1.5 1.5 0 0 0 5.5 18H8"/></svg>';
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function exportSheet(kind, it) {
  const text = kind === 'tz' ? null : it ? itemText(it) : allText();
  const canShare = !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.xlsx', { type: MIME })] });
  const f = modal(`<h3>ייצוא ${kind === 'tz' ? 'צל״מים' : it ? esc(it.name) : 'דוח מלא'}</h3><div class="opts">
    <button type="button" class="opt" id="x-save" disabled>${XL}<span><b>שמירה במכשיר</b><small>קובץ אקסל</small></span></button>
    ${canShare ? `<button type="button" class="opt" id="x-share" disabled>${SH}<span><b>שיתוף הקובץ</b><small>וואטסאפ, מייל, דרייב ועוד</small></span></button>` : ''}
    ${text ? `<a class="opt" id="x-wa" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${WA}<span><b>וואטסאפ</b><small>רשימת החוסרים כהודעה</small></span></a>
    <button type="button" class="opt" id="x-copy">${CP}<span><b>העתקה</b><small>רשימת החוסרים כטקסט</small></span></button>` : ''}
  </div><div class="row2"><button class="btn" type="button" data-x>סגירה</button></div>`, () => { }, '.opt');
  let file = null;
  loadXlsx().then(X => {
    const [wb, name] = buildBook(X, kind, it);
    file = new File([X.write(wb, { bookType: 'xlsx', type: 'array' })], name, { type: MIME });
    f.querySelectorAll('#x-save,#x-share').forEach(b => b.disabled = false);
    if (!(navigator.canShare && navigator.canShare({ files: [file] }))) f.querySelector('#x-share')?.remove();
  }).catch(() => toast('טעינת האקסל נכשלה, בדקו חיבור'));
  const download = () => {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  f.querySelector('#x-save').onclick = () => { if (!file) return; download(); closeModal(); toast('הקובץ נשמר'); };
  f.querySelector('#x-share')?.addEventListener('click', async () => {
    if (!file) return;
    try { await navigator.share({ files: [file] }); closeModal(); }
    catch (e) {
      if (e?.name === 'AbortError') return;
      console.warn('share failed', e?.name, e?.message);
      download(); closeModal();
      toast('הטלפון לא משתף קבצי אקסל ישירות. הקובץ נשמר בהורדות, שתפו אותו משם');
    }
  });
  f.querySelector('#x-wa')?.addEventListener('click', closeModal);
  f.querySelector('#x-copy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); closeModal(); toast('הרשימה הועתקה'); } catch { toast('ההעתקה נכשלה'); } });
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const card = e.target.closest('[data-tze]'); if (card) { const r = tzAll().find(x => x.path === card.dataset.tze); if (r) tzDialog(r); return; }
  const t = e.target.closest('button'); if (!t || t.closest('#dlg')) return;
  if (t.dataset.go) { from = location.hash.slice(1) === 'short' ? 'short' : ''; location.hash = 'item-' + t.dataset.go; scrollTo(0, 0); }
  else if ('tz' in t.dataset) { location.hash = 'tz'; scrollTo(0, 0); }
  else if (t.id === 'add-item') itemDialog(null);
  else if (t.dataset.m) { const it = cur(); if (it) toggle(t.dataset.m, it.id); }
  else if (t.dataset.hm) { const it = cur(); if (it) toggle(t.dataset.hm, it.id, 2); }
  else if (t.dataset.f) { st.f = t.dataset.f; route(); }
  else if (t.dataset.mo) { const m = members.find(x => x.id === t.dataset.mo); if (m) memberOverlay(m); }
});
document.addEventListener('keydown', e => { const c = e.target.closest?.('[data-tze]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
$('#tz-add').onclick = () => tzDialog(null);
$('#tz-form').onclick = tzFormDialog;
$('#tz-codes').onclick = codesDialog;
$('#tz-exp').onclick = () => { if (!tzAll().length) { toast('אין רשומות לייצוא'); return; } exportSheet('tz'); };
$('#tz-q').oninput = e => { tzq = e.target.value; renderTz(); };
$('#hback').onclick = () => { location.hash = location.hash.startsWith('#item-') ? from : ''; scrollTo(0, 0); };
$('#i-survey').onclick = () => { const it = cur(); if (it) surveyDialog(it); };
$('#i-exp').onclick = () => { const it = cur(); if (it) exportSheet('item', it); };
$('#exp-all').onclick = () => exportSheet('all');
$('#all-survey').onclick = allSurveyDialog;
$('#exp-short').onclick = () => exportSheet('all');
$('#i-edit').onclick = () => { const it = cur(); if (it) itemDialog(it); };
$('#i-q').oninput = e => { st.q = e.target.value; route(); };
$('#t-form').onsubmit = e => { e.preventDefault(); const v = $('#t-in').value; $('#t-in').value = ''; addMembers(v); };
addEventListener('hashchange', () => { st.q = ''; $('#i-q').value = ''; st.f = 'all'; route(); });
