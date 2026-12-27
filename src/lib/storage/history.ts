/**
 * Results kept on this device, in IndexedDB. Nothing is sent anywhere.
 * When the browser blocks storage, the same calls work from memory until the
 * page is closed, and `kept` says so.
 */
import type { SessionResult } from '../engine/session.ts';
import type { Stage } from '../engine/types.ts';
import type { Saved } from './share.ts';

/** `id` is the moment the test was saved. Button results stay on this device and are not put in a link. */
export type Entry = Saved & Pick<SessionResult, 'buttons'> & { id: number };
/** A test that was interrupted, with the steps already finished. */
export type Unfinished = {
  at: number;
  path: string;
  controller: string;
  stages: Stage[];
  index: number;
  result: SessionResult;
};
const NAME = 'bs-history';
const LIMIT = 30;
const FRESH_MS = 30 * 60_000;

let memory: { tests: Entry[]; unfinished: Unfinished | null } = { tests: [], unfinished: null };
let opened: Promise<IDBDatabase | null> | null = null;
const open = () =>
  (opened ??= new Promise((resolve) => {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('tests', { keyPath: 'id' });
        r.result.createObjectStore('unfinished');
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => {
          r.result.close();
          opened = null;
        };
        resolve(r.result);
      };
      r.onerror = r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));
async function run<T>(
  store: 'tests' | 'unfinished',
  mode: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const t = db.transaction(store, mode);
      const r = f(t.objectStore(store));
      t.oncomplete = () => resolve(r.result);
      t.onerror = t.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

/** Whether results outlast this page. */
export const kept = async () => (await open()) !== null;

/** Newest first. */
export async function list(): Promise<Entry[]> {
  const rows = await run<Entry[]>('tests', 'readonly', (s) => s.getAll());
  return (rows ?? memory.tests).toSorted((a, b) => b.at - a.at || b.id - a.id);
}
export async function add(s: Omit<Entry, 'id'>): Promise<Entry> {
  const entry: Entry = { ...s, id: Date.now() };
  memory.tests.push(entry);
  await run('tests', 'readwrite', (x) => x.put(entry));
  for (const old of (await list()).slice(LIMIT)) await run('tests', 'readwrite', (x) => x.delete(old.id));
  return entry;
}
export async function setAction(id: number, action: string) {
  const entry = (await list()).find((e) => e.id === id);
  if (!entry) return;
  entry.action = action;
  memory.tests = memory.tests.map((e) => (e.id === id ? entry : e));
  await run('tests', 'readwrite', (x) => x.put(entry));
}
/** Deletes every result and any unfinished test. */
export async function clear() {
  memory = { tests: [], unfinished: null };
  await run('tests', 'readwrite', (s) => s.clear());
  await run('unfinished', 'readwrite', (s) => s.clear());
}

export async function keepUnfinished(u: Unfinished | null) {
  memory.unfinished = u;
  await run('unfinished', 'readwrite', (s) => (u ? s.put(u, 'now') : s.delete('now')) as IDBRequest);
}
/** Only for the same page and controller, and only while it is recent. */
export async function unfinished(path: string, controller: string): Promise<Unfinished | null> {
  const u = (await run<Unfinished | undefined>('unfinished', 'readonly', (s) => s.get('now'))) ?? memory.unfinished;
  return u && u.path === path && u.controller === controller && Date.now() - u.at < FRESH_MS && u.index > 0 ? u : null;
}
