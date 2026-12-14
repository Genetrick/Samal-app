import { TEAM, configured, db, $, esc, CHECK, SHIELD, ico, toast, initToast, TZF, exRowHtml, readExtras } from './common.js?v=11';

initToast();
const HOMEIC = '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></svg>';
const norm = v => v === true ? 1 : v === 2 ? 2 : (Number(v) || 0) > 0 ? 1 : 0;
const box = $('#sv');
const KEY = TEAM === 'a' ? 'samal-code' : `samal-code-${TEAM}`;
let code = null, me = null; // me = tzsub/{code} doc: {memberId, name, ...}
try { code = localStorage.getItem(KEY); } catch { }
const remember = c => { try { c ? localStorage.setItem(KEY, c) : localStorage.removeItem(KEY); } catch { } };
const target = () => { const h = location.hash.slice(1); return h === 'tz' ? { kind: 'tz' } : h === 'all' ? { kind: 'all' } : h.startsWith('item-') ? { kind: 'item', id: h.slice(5) } : null; };
const head = (icon, title) => `<div class="hd"><span class="bic">${icon}</span><h2 class="disp">${esc(title)}</h2></div>`;
const show = html => { box.innerHTML = html; };
const switchLink = '<div class="hd"><button class="link" type="button" id="switch">זה לא אני</button></div>';
function bindSwitch() { const b = $('#switch'); if (b) b.onclick = () => { remember(null); code = null; me = null; askCode(); }; }

async function main() {
  if (!configured) { show(head(SHIELD, 'לא זמין') + '<p class="mut hd">האתר עדיין לא הוגדר</p>'); return; }
  const t = target();
  if (!t) { show(head(SHIELD, 'טופס ציוד') + '<p class="mut hd">הקישור לא שלם. בקשו קישור חדש</p>'); return; }
  if (!code) return askCode();
  try { const s = await db.doc('tzsub/' + code).get(); if (!s.exists) throw 0; me = s.data(); }
  catch { remember(null); code = null; return askCode('הקוד כבר לא בתוקף. הקלידו קוד חדש'); }
  t.kind === 'tz' ? tzForm() : t.kind === 'all' ? allSurvey() : itemSurvey(t.id);
}

function askCode(msg) {
  show(head(SHIELD, 'קוד אישי') + `<form id="cf"><label for="c-in">הקוד שקיבלתם</label><input id="c-in" dir="ltr" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="12" required style="font-size:22px;letter-spacing:.15em;text-align:center">
    <p class="err" id="c-err" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p><button class="btn pri">המשך</button></form>`);
  setTimeout(() => $('#c-in')?.focus(), 50);
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const c = $('#c-in').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''), err = $('#c-err'), btn = $('#cf .btn');
    if (c.length !== 8) { err.textContent = 'הקוד צריך להיות 8 תווים'; err.hidden = false; return; }
    btn.disabled = true;
    try { const s = await db.doc('tzsub/' + c).get(); if (!s.exists) throw 0; code = c; me = s.data(); remember(c); main(); }
    catch { err.textContent = 'קוד שגוי'; err.hidden = false; btn.disabled = false; }
  };
}

async function itemSurvey(id) {
  let it;
  try { const s = await db.doc('items/' + id).get(); it = s.exists ? s.data() : null; } catch { it = null; }
  if (!it) { show(head(SHIELD, 'סקר') + '<p class="mut hd">הסקר לא נמצא</p>'); return; }
  if (!it.survey) { show(head(ico(it.icon), it.name) + '<p class="mut hd">הסקר סגור</p>'); return; }
  const ask = () => {
    show(head(ico(it.icon), it.name) + `<p class="big hd">${esc(me.name)}, קיבלת?</p><div class="yn"><button class="btn pri" type="button" data-a="1">${CHECK}כן, קיבלתי</button><button class="btn home" type="button" data-a="2">הבאתי מהבית</button><button class="btn" type="button" data-a="0">עדיין לא</button></div>${switchLink}`);
    bindSwitch();
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const v = Number(b.dataset.a);
      box.querySelectorAll('[data-a]').forEach(x => x.disabled = true);
      try {
        await db.doc(`answers/${code}_${id}`).set({ memberId: me.memberId, itemId: id, v });
        show(head(ico(it.icon), it.name) + `<div class="donec ${['no', '', 'hs'][v]}">${[`<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>`, CHECK, HOMEIC][v]}</div><p class="big hd">${esc(me.name)}</p><p class="mut hd">${['סומן שעדיין לא', 'סומן שקיבלת', 'סומן שהבאת מהבית'][v]}</p><div class="hd"><button class="link" type="button" id="again">שינוי</button></div>`);
        $('#again').onclick = ask;
      } catch { toast('השמירה נכשלה. ייתכן שהסקר נסגר'); box.querySelectorAll('[data-a]').forEach(x => x.disabled = false); }
    });
  };
  ask();
}

async function allSurvey() {
  const EQ = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1"/><rect x="3" y="13.5" width="18" height="7.5" rx="1"/></svg>';
  let open = false, list = [];
  try { const s = await db.doc('settings/allform').get(); open = !!s.data()?.open; list = s.data()?.items || []; } catch { }
  if (!open || !list.length) { show(head(EQ, 'סקר ציוד') + '<p class="mut hd">הסקר סגור</p>' + switchLink); bindSwitch(); return; }
  const state = Object.fromEntries(list.map(it => [it.id, norm(me.got?.[it.id])]));
  const form = () => {
    show(head(EQ, 'סקר ציוד') + `<p class="big hd">${esc(me.name)}, מה קיבלת?</p>
      <ul class="checks">${list.map(it => `<li><button type="button" class="row" role="checkbox" aria-checked="${state[it.id] === 1}" data-it="${esc(it.id)}"><span class="box">${CHECK}</span><span class="ic">${ico(it.icon)}</span><span class="who">${esc(it.name)}</span></button><button type="button" class="hm" aria-pressed="${state[it.id] === 2}" data-home="${esc(it.id)}" aria-label="${esc(it.name)}: הבאתי מהבית">הבאתי מהבית</button></li>`).join('')}</ul>
      <button class="btn pri" type="button" id="send" style="width:100%;min-height:56px;font-size:18px">שמירה</button>${switchLink}`);
    bindSwitch();
    const paint = id => { box.querySelector(`[data-it="${id}"]`).setAttribute('aria-checked', state[id] === 1); box.querySelector(`[data-home="${id}"]`).setAttribute('aria-pressed', state[id] === 2); };
    box.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { const id = b.dataset.it; state[id] = state[id] === 1 ? 0 : 1; paint(id); });
    box.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { const id = b.dataset.home; state[id] = state[id] === 2 ? 0 : 2; paint(id); });
    $('#send').onclick = async () => {
      const btn = $('#send'); btn.disabled = true;
      const res = await Promise.allSettled(list.map(it => db.doc(`answers/${code}_${it.id}`).set({ memberId: me.memberId, itemId: it.id, v: state[it.id] })));
      if (res.some(r => r.status === 'rejected')) { toast('התשובות לא נשמרו. נסו שוב, ואם זה חוזר פנו למנהל'); btn.disabled = false; return; }
      me.got = Object.fromEntries(list.map(it => [it.id, state[it.id]]));
      show(head(EQ, 'סקר ציוד') + `<div class="donec">${CHECK}</div><p class="big hd">${esc(me.name)}</p><p class="mut hd">התשובות נשמרו</p>
        <ul class="sumlist">${list.map(it => `<li class="${['no', 'ok', 'hs'][state[it.id]]}">${esc(it.name)}<span>${['חסר', 'קיבלתי', 'הבאתי מהבית'][state[it.id]]}</span></li>`).join('')}</ul>
        <div class="hd"><button class="link" type="button" id="again">שינוי</button></div>`);
      $('#again').onclick = form;
    };
  };
  form();
}

async function tzForm() {
  let open = false;
  try { const s = await db.doc('settings/tzform').get(); open = !!s.data()?.open; } catch { }
  if (!open) { show(head(SHIELD, 'צל״מים') + '<p class="mut hd">הטופס סגור</p>' + switchLink); bindSwitch(); return; }
  const done = () => { show(head(SHIELD, 'צל״מים') + `<div class="donec">${CHECK}</div><p class="big hd">${esc(me.name)}</p><p class="mut hd">הפרטים נשמרו</p><div class="hd"><button class="link" type="button" id="edit">עריכה</button></div>`); $('#edit').onclick = form; };
  const form = () => {
    const r = me;
    const fld = (k, l, num) => `<label for="f-${k}">${l}</label><input id="f-${k}" name="${k}" value="${esc(r[k] || '')}" autocomplete="off"${num ? ' dir="ltr" inputmode="numeric"' : ''}>`;
    show(head(SHIELD, 'צל״מים') + `<form id="tzf-form"><label for="f-name">שם מלא</label><input id="f-name" name="name" required value="${esc(r.name || '')}" autocomplete="name">
      <div class="fgrid"><div>${fld('company', 'פלוגה')}</div><div>${fld('platoon', 'מחלקה')}</div></div>
      ${fld('pid', 'מס׳ אישי', 1)}${fld('weapon', 'מס׳ נשק')}${fld('scope', 'מס׳ כוונת')}
      <label>פריטים רגישים נוספים</label><div id="exs2">${(r.extras || []).map(e => exRowHtml(e, 'ex-names2')).join('')}</div><button type="button" class="addex" id="ex-add2">+ פריט</button>
      <button class="btn pri">שמירה</button></form>${switchLink}`);
    bindSwitch();
    const f = $('#tzf-form');
    $('#ex-add2').onclick = () => { $('#exs2').insertAdjacentHTML('beforeend', exRowHtml({}, 'ex-names2')); $('#exs2 .exrow:last-child [data-en]').focus(); };
    $('#exs2').onclick = e => { const b = e.target.closest('[data-rm]'); if (b) b.closest('.exrow').remove(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(f), name = String(fd.get('name')).trim(); if (!name) return;
      const rec = { name, extras: readExtras(f), filled: true };
      for (const [k] of TZF) rec[k] = String(fd.get(k) || '').trim();
      const btn = f.querySelector('.btn.pri'); btn.disabled = true;
      try { await db.doc('tzsub/' + code).update(rec); me = { ...me, ...rec }; done(); }
      catch { toast('השמירה נכשלה. ייתכן שהטופס נסגר'); btn.disabled = false; }
    };
  };
  me.filled ? done() : form();
}

addEventListener('hashchange', main);
main();
