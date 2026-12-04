const DB_NAME = 'rastro';
const STORES = ['activities', 'routes', 'segments'];
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// o resumo é recalculado sob demanda; não persiste
const strip = (a) => { const { summary, ...rest } = a; return rest; };

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const saveActivity = (a) => run('activities', 'readwrite', (s) => s.put(strip(a)));
export const getActivity = (id) => run('activities', 'readonly', (s) => s.get(id));
export const deleteActivity = (id) => run('activities', 'readwrite', (s) => s.delete(id));
export async function listActivities() {
  const all = await run('activities', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.start - a.start);
}

export const saveRoute = (r) => run('routes', 'readwrite', (s) => s.put(r));
export const listRoutes = () => run('routes', 'readonly', (s) => s.getAll());
export const deleteRoute = (id) => run('routes', 'readwrite', (s) => s.delete(id));

export const saveSegment = (g) => run('segments', 'readwrite', (s) => s.put(g));
export const listSegments = () => run('segments', 'readonly', (s) => s.getAll());
export const deleteSegment = (id) => run('segments', 'readwrite', (s) => s.delete(id));

export const kvGet = (key) => run('kv', 'readonly', (s) => s.get(key));
export const kvSet = (key, val) => run('kv', 'readwrite', (s) => (val === undefined ? s.delete(key) : s.put(val, key)));

export const DEFAULT_SETTINGS = { voice: true, darkScreenExperimental: false };
export async function getSettings() { return { ...DEFAULT_SETTINGS, ...((await kvGet('settings')) || {}) }; }
export const saveSettings = (s) => kvSet('settings', s);

export async function exportAll() {
  const [activities, routes, segments, goals] = await Promise.all([
    listActivities(), listRoutes(), listSegments(), kvGet('goals')]);
  return JSON.stringify({ app: 'rastro', version: 1, exportedAt: Date.now(), activities: activities.map(strip), routes, segments, goals: goals || [] });
}

export async function importAll(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || data.app !== 'rastro') throw new Error('Arquivo não é um backup do Rastro');
  const n = { activities: 0, routes: 0, segments: 0 };
  for (const a of data.activities || []) { await saveActivity(a); n.activities++; }
  for (const r of data.routes || []) { await saveRoute(r); n.routes++; }
  for (const g of data.segments || []) { await saveSegment(g); n.segments++; }
  if (Array.isArray(data.goals) && data.goals.length) {
    const cur = (await kvGet('goals')) || [];
    const ids = new Set(cur.map((g) => g.id));
    await kvSet('goals', [...cur, ...data.goals.filter((g) => !ids.has(g.id))]);
  }
  return n;
}
