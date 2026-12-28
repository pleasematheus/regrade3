import { indexedDB } from "fake-indexeddb"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { type HistoryEntry, loadHistory } from "./history"
import { HistorySession } from "./historySession"

const V2 = "calculationHistory:v2"
const V1 = "calculationHistory:v1"
const store = new Map<string, string>()

function installStorage(overrides: Partial<Storage> = {}) {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    ...overrides,
  })
}

function entry(id: string): HistoryEntry {
  return { id, a: "1", b: "2", c: "3", inverse: false, decimalPlaces: 2 }
}

beforeEach(() => {
  store.clear()
  vi.stubGlobal("indexedDB", indexedDB)
  installStorage()
})

afterEach(() => vi.unstubAllGlobals())

describe("HistorySession", () => {
  it("preserva gravações concorrentes de duas abas com estados antigos", async () => {
    const tabA = new HistorySession()
    const tabB = new HistorySession()
    await Promise.all([tabA.refresh(), tabB.refresh()])

    await Promise.all([
      tabA.dispatch({ type: "add", entry: entry("A") }),
      tabB.dispatch({ type: "add", entry: entry("B") }),
    ])

    expect(
      loadHistory()
        .map((item) => item.id)
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(["A", "B"])
  })

  it("não restaura uma entrada apagada ao salvar de uma aba desatualizada", async () => {
    const tabA = new HistorySession()
    const tabB = new HistorySession()
    await tabA.dispatch({ type: "add", entry: entry("A") })
    await tabB.refresh()
    await tabA.dispatch({ type: "clear" })

    await tabB.dispatch({ type: "add", entry: entry("B") })

    expect(loadHistory().map((item) => item.id)).toEqual(["B"])
  })

  it("mantém alterações na memória e as reaplica ao recuperar a gravação", async () => {
    const tabA = new HistorySession()
    const tabB = new HistorySession()
    await tabA.refresh()
    installStorage({
      setItem: () => {
        throw new Error("cota estourada")
      },
    })

    const pending = await tabA.dispatch({ type: "add", entry: entry("A") })
    expect(pending.persisted).toBe(false)
    expect(pending.entries.map((item) => item.id)).toEqual(["A"])

    installStorage()
    await tabB.dispatch({ type: "add", entry: entry("B") })
    const recovered = await tabA.dispatch({ type: "add", entry: entry("C") })

    expect(recovered.persisted).toBe(true)
    expect(loadHistory().map((item) => item.id)).toEqual(["B", "A", "C"])
  })

  it("preserva o histórico em memória quando a leitura é bloqueada", async () => {
    const session = new HistorySession()
    await session.dispatch({ type: "add", entry: entry("A") })
    installStorage({
      getItem: () => {
        throw new Error("bloqueado")
      },
    })

    const pending = await session.dispatch({ type: "add", entry: entry("B") })
    expect(pending.persisted).toBe(false)
    expect(pending.entries.map((item) => item.id)).toEqual(["A", "B"])

    installStorage()
    expect((await session.refresh()).persisted).toBe(true)
    expect(loadHistory().map((item) => item.id)).toEqual(["A", "B"])
  })

  it("não grava sem um mecanismo de coordenação e tenta novamente depois", async () => {
    vi.stubGlobal("indexedDB", undefined)
    const session = new HistorySession()

    const pending = await session.dispatch({ type: "add", entry: entry("A") })
    expect(pending.persisted).toBe(false)
    expect(pending.entries.map((item) => item.id)).toEqual(["A"])
    expect(store.has(V2)).toBe(false)

    vi.stubGlobal("indexedDB", indexedDB)
    expect((await session.refresh()).persisted).toBe(true)
    expect(loadHistory().map((item) => item.id)).toEqual(["A"])
  })

  it("reaplica uma exclusão de entrada antiga após a migração recuperar", async () => {
    store.set(V1, JSON.stringify(["10 → 20 = 30 → 60,00"]))
    installStorage({
      setItem: () => {
        throw new Error("cota estourada")
      },
    })
    const session = new HistorySession()
    const [oldEntry] = (await session.refresh()).entries
    expect((await session.dispatch({ type: "delete", id: oldEntry.id })).persisted).toBe(false)

    installStorage()
    expect((await session.refresh()).entries).toEqual([])
    expect(loadHistory()).toEqual([])
  })
})
