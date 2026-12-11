/** Stockage local (docs/CLIENT.md §8) : IndexedDB, sinon mémoire le temps de la visite. */
export interface Store {
  /** Faux : rien ne survivra à la fermeture de la page. */
  readonly durable: boolean;
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

const NAME = "gw2-success-mentor";
const TABLE = "values";

export async function openStore(): Promise<Store> {
  try {
    const db = await open();
    const run = <T>(mode: IDBTransactionMode, work: (t: IDBObjectStore) => IDBRequest): Promise<T> =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(TABLE, mode);
        const request = work(transaction.objectStore(TABLE));
        transaction.oncomplete = () => resolve(request.result as T);
        transaction.onabort = transaction.onerror = () => reject(transaction.error);
      });
    return {
      durable: true,
      get: (key) => run("readonly", (t) => t.get(key)),
      set: async (key, value) => void (await run("readwrite", (t) => t.put(value, key))),
      remove: async (key) => void (await run("readwrite", (t) => t.delete(key))),
    };
  } catch {
    return memoryStore();
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("base bloquée"));
  });
}

export function memoryStore(): Store {
  const values = new Map<string, unknown>();
  return {
    durable: false,
    get: async <T>(key: string) => values.get(key) as T | undefined,
    set: async (key, value) => void values.set(key, value),
    remove: async (key) => void values.delete(key),
  };
}
