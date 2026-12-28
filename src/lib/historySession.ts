import { type HistoryEntry, readHistoryState, removeOldHistoryKeys, saveHistory } from "./history"

export type HistoryChange =
  | { type: "add"; entry: HistoryEntry }
  | { type: "update"; entry: HistoryEntry }
  | { type: "delete"; id: string }
  | { type: "clear" }

export type HistorySnapshot = { entries: Array<HistoryEntry>; persisted: boolean }

function applyChange(entries: Array<HistoryEntry>, change: HistoryChange): Array<HistoryEntry> {
  switch (change.type) {
    case "add":
      return entries.some((entry) => entry.id === change.entry.id)
        ? entries
        : [...entries, change.entry]
    case "update":
      return entries.map((entry) => (entry.id === change.entry.id ? change.entry : entry))
    case "delete":
      return entries.filter((entry) => entry.id !== change.id)
    case "clear":
      return []
  }
}

function openLockDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    let settled = false
    try {
      request = indexedDB.open("regrade3-history-lock", 1)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("locks"))
        request.result.createObjectStore("locks")
    }
    request.onsuccess = () => {
      if (settled) request.result.close()
      else {
        settled = true
        resolve(request.result)
      }
    }
    request.onerror = () => {
      if (!settled) {
        settled = true
        reject(request.error)
      }
    }
    request.onblocked = () => {
      if (!settled) {
        settled = true
        reject(new Error("Não foi possível abrir o controle do histórico"))
      }
    }
  })
}

/** Serializa o acesso ao localStorage entre abas usando uma transação do IndexedDB. */
async function withHistoryLock<T>(operation: () => T): Promise<{ locked: boolean; value?: T }> {
  let db: IDBDatabase
  try {
    db = await openLockDatabase()
  } catch {
    return { locked: false }
  }

  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction
    try {
      transaction = db.transaction("locks", "readwrite")
    } catch {
      db.close()
      resolve({ locked: false })
      return
    }
    let value: T | undefined
    let operationError: unknown
    let completedOperation = false
    const request = transaction.objectStore("locks").get("history")
    request.onsuccess = () => {
      try {
        value = operation()
        completedOperation = true
      } catch (error) {
        operationError = error
        transaction.abort()
      }
    }
    transaction.oncomplete = () => {
      db.close()
      resolve({ locked: true, value })
    }
    transaction.onabort = () => {
      db.close()
      if (operationError) reject(operationError)
      else resolve({ locked: completedOperation, value })
    }
    transaction.onerror = () => {
      // onabort resolve a falha depois que a transação for encerrada.
    }
  })
}

/** Mantém alterações não gravadas em memória e as reaplica ao recuperar o acesso. */
export class HistorySession {
  private entries: Array<HistoryEntry> = []
  private pending: Array<HistoryChange> = []
  private initialized = false
  private queue: Promise<void> = Promise.resolve()

  refresh(): Promise<HistorySnapshot> {
    return this.enqueue()
  }

  dispatch(change: HistoryChange): Promise<HistorySnapshot> {
    return this.enqueue(change)
  }

  private enqueue(change?: HistoryChange): Promise<HistorySnapshot> {
    const task = this.queue.then(() => this.run(change))
    this.queue = task.then(
      () => undefined,
      () => undefined,
    )
    return task
  }

  private async run(change?: HistoryChange): Promise<HistorySnapshot> {
    const locked = await withHistoryLock(() => this.applyWithLock(change))
    if (locked.locked && locked.value) return locked.value

    const read = readHistoryState(false)
    if (read.available) {
      this.entries = this.pending.reduce(applyChange, read.entries)
    } else if (!this.initialized) {
      this.entries = []
    }
    if (change) {
      this.entries = applyChange(this.entries, change)
      this.pending.push(change)
    }
    this.initialized = true
    return { entries: this.entries, persisted: false }
  }

  private applyWithLock(change?: HistoryChange): HistorySnapshot {
    const read = readHistoryState()
    let next = read.available ? this.pending.reduce(applyChange, read.entries) : this.entries
    const changes = change ? [...this.pending, change] : this.pending
    if (change) next = applyChange(next, change)

    if (read.available && changes.length > 0 && saveHistory(next)) {
      if (changes.some((item) => item.type === "clear")) removeOldHistoryKeys()
      this.pending = []
    } else {
      this.pending = changes
    }
    this.entries = next
    this.initialized = true
    return { entries: next, persisted: read.available && this.pending.length === 0 }
  }
}
