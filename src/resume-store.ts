const databaseName = "job-copilot-local-resumes";
const storeName = "docx-files";

export type StoredResumeFile = { id: string; fileName: string; bytes: Uint8Array };

export function normalizeStoredResumeFile(value: unknown): StoredResumeFile | undefined {
  const source = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const bytes = source.bytes instanceof Uint8Array
    ? source.bytes
    : source.bytes instanceof ArrayBuffer
      ? new Uint8Array(source.bytes)
      : undefined;
  return typeof source.id === "string" && source.id.trim()
    && typeof source.fileName === "string" && source.fileName.trim()
    && bytes?.length
      ? { id: source.id, fileName: source.fileName, bytes }
      : undefined;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local resume storage could not be opened."));
  });
}

export async function saveResumeFile(id: string, fileName: string, bytes: Uint8Array): Promise<void> {
  if (!id.trim() || !fileName.trim() || !bytes.length) throw new Error("The complete resume file is required for offline storage.");
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put({ id, fileName, bytes });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("The local resume file could not be saved."));
  });
  database.close();
  const stored = await loadResumeFile(id);
  if (!stored || stored.fileName !== fileName || stored.bytes.length !== bytes.length
    || stored.bytes.some((byte, index) => byte !== bytes[index])) {
    throw new Error("The resume copy could not be verified in offline storage. Import it again.");
  }
}

export async function loadResumeFile(id: string): Promise<StoredResumeFile | undefined> {
  const database = await openDatabase();
  const value = await new Promise<unknown>((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The local resume file could not be read."));
  });
  database.close();
  return normalizeStoredResumeFile(value);
}
