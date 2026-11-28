// Хранилище для «Калькулятора расходов» в вашем Google-аккаунте (Google Apps Script).
// Хранит один JSON с данными приложения. Читать и писать можно только с ключом SECRET.
// Версия rev растёт при каждой записи; запись с устаревшей версией отклоняется (conflict), приложение тогда загружает свежую.

const SECRET = "ВСТАВЬТЕ_КЛЮЧ_ИЗ_ПРИЛОЖЕНИЯ"; // приложение подставляет ключ само (кнопка «Скопировать код скрипта»); руками менять не нужно
const VERSION = 1;           // версия скрипта: приложение сверяет её и подсказывает, когда пора обновить код
const CHUNK = 3000;          // знаков в одном свойстве (лимит свойства 9 КБ, кириллица 2 байта на знак)
const MAX_CHARS = 200000;    // потолок данных: около 1500 записей; общий лимит свойств скрипта 500 КБ

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function allowed_(key) { return SECRET.indexOf("ВСТАВЬТЕ") !== 0 && typeof key === "string" && key === SECRET; }
function read_() {
  const p = PropertiesService.getScriptProperties(), n = Number(p.getProperty("n")) || 0;
  let s = ""; for (let i = 0; i < n; i++) s += p.getProperty("c" + i) || "";
  return {rev: Number(p.getProperty("rev")) || 0, data: s ? JSON.parse(s) : null};
}

function doGet(e) {
  if (!allowed_(e && e.parameter && e.parameter.key)) return out_({ok: false, error: "key"});
  const r = read_();
  return out_({ok: true, ver: VERSION, rev: r.rev, data: r.data});
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ok: false, error: "bad-request"}); }
  if (!allowed_(b.key)) return out_({ok: false, error: "key"});
  if (!b.data || typeof b.data !== "object") return out_({ok: false, error: "bad-request"});
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = PropertiesService.getScriptProperties(), rev = Number(p.getProperty("rev")) || 0;
    if (b.baseRev !== rev) return out_({ok: false, error: "conflict", rev, data: read_().data});
    const s = JSON.stringify(b.data);
    if (s.length > MAX_CHARS) return out_({ok: false, error: "too-big"});
    const n = Math.ceil(s.length / CHUNK), old = Number(p.getProperty("n")) || 0, props = {rev: String(rev + 1), n: String(n)};
    for (let i = 0; i < n; i++) props["c" + i] = s.slice(i * CHUNK, (i + 1) * CHUNK);
    p.setProperties(props);
    for (let i = n; i < old; i++) p.deleteProperty("c" + i);
    return out_({ok: true, ver: VERSION, rev: rev + 1});
  } finally { lock.releaseLock(); }
}
