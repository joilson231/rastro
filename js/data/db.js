// IndexedDB do Rastro.
// v2: 'activities' guarda só o resumo leve (sem pontos); os pontos ficam em 'tracks'.
import { summarize } from '../core/stats.js';
import { computeEfforts } from '../core/records.js';
import { simplifyTrack } from '../core/geo.js';

const DB_NAME = 'rastro';
const VERSION = 2;
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      for (const s of ['activities', 'routes', 'segments', 'tracks']) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (ev.oldVersion === 1) {
        // move pontos de treinos antigos para 'tracks'
        const tx = req.transaction;
        const acts = tx.objectStore('activities'), tracks = tx.objectStore('tracks');
        acts.openCursor().onsuccess = (e) => {
          const cur = e.target.result;
          if (!cur) return;
          const a = cur.value;
          if (a.points) { tracks.put({ id: a.id, points: a.points }); cur.update(toMeta(a)); }
          cur.continue();
        };
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const req = fn(...[].concat(stores).map((s) => tx.objectStore(s)));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Não foi possível salvar (armazenamento cheio?)'));
  });
}

function toMeta(a) {
  const { points, summary, efforts, thumb, ...rest } = a;
  const pts = points || [];
  return {
    ...rest,
    summary: summarize({ ...a, points: pts }),
    efforts: computeEfforts(pts, a.sport),
    thumb: simplifyTrack(pts),
  };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// recebe o treino completo (com points); grava resumo + trajeto
export function saveActivity(a) {
  const meta = toMeta(a);
  return run(['activities', 'tracks'], 'readwrite', (acts, tracks) => {
    tracks.put({ id: a.id, points: a.points || [] });
    return acts.put(meta);
  });
}

// só muda campos leves (ex.: nome) sem recalcular nada
export const updateActivityMeta = (meta) => run('activities', 'readwrite', (s) => s.put(meta));

// treino completo (com points)
export async function getActivity(id) {
  const [meta, track] = await Promise.all([
    run('activities', 'readonly', (s) => s.get(id)),
    run('tracks', 'readonly', (s) => s.get(id)),
  ]);
  return meta ? { ...meta, points: track?.points || [] } : undefined;
}

export const getTrack = async (id) => (await run('tracks', 'readonly', (s) => s.get(id)))?.points || [];

export const deleteActivity = (id) => run(['activities', 'tracks'], 'readwrite', (acts, tracks) => { tracks.delete(id); return acts.delete(id); });

// lista leve: { id, sport, start, name, summary, efforts, thumb, gaps, pauses }
export async function listActivities() {
  const all = await run('activities', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.start - a.start);
}

// percorre os treinos completos um a um (sem carregar todos na memória)
export async function forEachFullActivity(metas, fn) {
  for (const m of metas) fn({ ...m, points: await getTrack(m.id) });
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
  const [metas, routes, segments, goals] = await Promise.all([listActivities(), listRoutes(), listSegments(), kvGet('goals')]);
  const activities = [];
  for (const m of metas) {
    const { summary, efforts, thumb, ...rest } = m;
    activities.push({ ...rest, points: await getTrack(m.id) });
  }
  return JSON.stringify({ app: 'rastro', version: 1, exportedAt: Date.now(), activities, routes, segments, goals: goals || [] });
}

export async function importAll(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || data.app !== 'rastro') throw new Error('Esse arquivo não é um backup do Rastro.');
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
