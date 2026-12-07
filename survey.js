import { configured, db, $, esc, CHECK, SHIELD, ico, toast, initToast, TZF, exRowHtml, readExtras } from './common.js';

initToast();
const box = $('#sv');
const KEY = 'samal-code';
let code = null, me = null; // me = tzsub/{code} doc: {memberId, name, ...}
try { code = localStorage.getItem(KEY); } catch { }
const remember = c => { try { c ? localStorage.setItem(KEY, c) : localStorage.removeItem(KEY); } catch { } };
const target = () => { const h = location.hash.slice(1); return h === 'tz' ? { kind: 'tz' } : h.startsWith('item-') ? { kind: 'item', id: h.slice(5) } : null; };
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
  t.kind === 'tz' ? tzForm() : itemSurvey(t.id);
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
    show(head(ico(it.icon), it.name) + `<p class="big hd">${esc(me.name)}, קיבלת?</p><div class="yn"><button class="btn pri" type="button" data-a="1">${CHECK}כן, קיבלתי</button><button class="btn" type="button" data-a="0">עדיין לא</button></div>${switchLink}`);
    bindSwitch();
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const v = b.dataset.a === '1';
      box.querySelectorAll('[data-a]').forEach(x => x.disabled = true);
      try {
        await db.doc(`answers/${code}_${id}`).set({ memberId: me.memberId, itemId: id, v });
        show(head(ico(it.icon), it.name) + `<div class="donec ${v ? '' : 'no'}">${v ? CHECK : '<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>'}</div><p class="big hd">${esc(me.name)}</p><p class="mut hd">${v ? 'סומן שקיבלת' : 'סומן שעדיין לא'}</p><div class="hd"><button class="link" type="button" id="again">שינוי</button></div>`);
        $('#again').onclick = ask;
      } catch { toast('השמירה נכשלה. ייתכן שהסקר נסגר'); box.querySelectorAll('[data-a]').forEach(x => x.disabled = false); }
    });
  };
  ask();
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
