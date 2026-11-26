// Збереження забігів в IndexedDB. Якщо сховище недоступне (приватний режим, заборона браузера),
// функції повертають відхилений проміс, а гра працює далі без історії.
import { sanitizeRun } from './runs.js';

const DB_NAME = 'skystorm', DB_VER = 1, STORE = 'runs';
let dbp = null;
function openDb() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB недоступна')); return; }
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbp = null; }; // нова версія гри в іншій вкладці
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB заблокована іншою вкладкою'));
  });
  dbp.catch(() => { dbp = null; }); // наступна спроба відкриє базу заново
  return dbp;
}
function tx(mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode), out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out.result);
    t.onerror = t.onabort = () => reject(t.error);
  }));
}

let lastSave = Promise.resolve();
function saveRun(run) {
  lastSave = tx('readwrite', (s) => s.add(run)).catch((e) => { console.warn('Забіг не збережено:', e); });
  return lastSave;
}
// Усі збережені забіги; зіпсовані записи відкидаються.
async function loadRuns() {
  await lastSave; // щойно завершений забіг теж має потрапити до списку
  const raw = await tx('readonly', (s) => s.getAll());
  return raw.map(sanitizeRun).filter(Boolean);
}

export {
  loadRuns, saveRun,
};
