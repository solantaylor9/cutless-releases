// Your videos: finished renders kept on this phone (IndexedDB), so they can be shared again later.
const DB = "cutless", STORE = "renders", KEEP = 40;   // oldest are dropped past KEEP

let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out && "result" in out ? out.result : out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}

// kind: "short" | "reaction" | "part"
export async function add(blob, name, kind) {
  const id = await tx("readwrite", (s) => s.add({ blob, name, kind, created: Date.now(), size: blob.size }));
  const all = await list();
  for (const old of all.slice(KEEP)) await remove(old.id);
  try { navigator.storage?.persist?.(); } catch {}
  return id;
}
// newest first, without the video data
export async function list() {
  const rows = await tx("readonly", (s) => s.getAll());
  return rows.sort((a, b) => b.created - a.created);
}
export const get = (id) => tx("readonly", (s) => s.get(id));
export const remove = (id) => tx("readwrite", (s) => s.delete(id));
