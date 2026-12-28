import clsx from "clsx"
import { AnimatePresence, useReducedMotion } from "framer-motion"
import * as m from "framer-motion/m"
import type React from "react"
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react"
import { TextMorph } from "torph/react"
import { computeExactResult, formatExactResult } from "../lib/decimal"
import { formatEntryResult, type HistoryEntry, normalizeDecimalPlaces } from "../lib/history"
import { type HistoryChange, HistorySession, type HistorySnapshot } from "../lib/historySession"
import { maskBR } from "../lib/mask"
import CalculatorGrid from "./CalculatorGrid"
import CalculatorToolbar from "./CalculatorToolbar"
import History from "./History"

type CalculatorState = {
  a: number | string
  b: number | string
  c: number | string
  decimalPlaces: number
  isInverselyProportional: boolean
}

type CalculatorAction =
  | { type: "setField"; field: "a" | "b" | "c"; value: string }
  | { type: "increaseDecimal" }
  | { type: "decreaseDecimal" }
  | { type: "toggleProportional" }
  | { type: "clearInputs" }
  | { type: "loadEntry"; entry: HistoryEntry }

function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case "setField":
      return { ...state, [action.field]: maskBR(action.value) }
    case "increaseDecimal":
      return { ...state, decimalPlaces: Math.min(state.decimalPlaces + 1, 10) }
    case "decreaseDecimal":
      return { ...state, decimalPlaces: Math.max(state.decimalPlaces - 1, 0) }
    case "toggleProportional":
      return {
        ...state,
        isInverselyProportional: !state.isInverselyProportional,
      }
    case "clearInputs":
      return { ...state, a: "", b: "", c: "" }
    case "loadEntry":
      return {
        a: action.entry.a,
        b: action.entry.b,
        c: action.entry.c,
        decimalPlaces: normalizeDecimalPlaces(action.entry.decimalPlaces),
        isInverselyProportional: action.entry.inverse,
      }
  }
}

const Inputs: React.FC = () => {
  const [state, dispatch] = useReducer(calculatorReducer, {
    a: "",
    b: "",
    c: "",
    decimalPlaces: 2,
    isInverselyProportional: false,
  })
  const { a, b, c, decimalPlaces, isInverselyProportional } = state

  const [copyLabel, setCopyLabel] = useState("Copiar resultado")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<Array<HistoryEntry>>([])
  const [historyReady, setHistoryReady] = useState(false)
  const [historyPersisted, setHistoryPersisted] = useState(true)
  const [historySession] = useState(() => new HistorySession())
  const mounted = useRef(false)
  const reduced = useReducedMotion()

  const applyHistorySnapshot = useCallback((snapshot: HistorySnapshot) => {
    if (!mounted.current) return
    setHistory(snapshot.entries)
    setHistoryPersisted(snapshot.persisted)
    setHistoryReady(true)
  }, [])

  useEffect(() => {
    mounted.current = true
    const refresh = () => {
      void historySession
        .refresh()
        .then(applyHistorySnapshot)
        .catch(() => {
          if (mounted.current) {
            setHistoryReady(true)
            setHistoryPersisted(false)
          }
        })
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith("calculationHistory")) refresh()
    }
    window.addEventListener("storage", onStorage)
    refresh()
    return () => {
      mounted.current = false
      window.removeEventListener("storage", onStorage)
    }
  }, [historySession, applyHistorySnapshot])

  // Feedback de "copiado" por item: some sozinho e o cleanup evita escrever
  // estado depois que o painel some.
  useEffect(() => {
    if (copiedId === null) return
    const timer = setTimeout(() => setCopiedId(null), 1500)
    return () => clearTimeout(timer)
  }, [copiedId])

  const d = useMemo(
    () => computeExactResult(String(a), String(b), String(c), isInverselyProportional),
    [a, b, c, isInverselyProportional],
  )

  const panelTransition = reduced
    ? { duration: 0 }
    : { duration: 0.25, ease: [0.16, 1, 0.3, 1] as const }

  const hasResult = d !== null
  const formatted = hasResult ? formatExactResult(d, decimalPlaces) : ""

  const currentEntry = (): HistoryEntry => ({
    id: crypto.randomUUID(),
    a: String(a),
    b: String(b),
    c: String(c),
    inverse: isInverselyProportional,
    decimalPlaces,
  })

  const persist = (change: HistoryChange) => {
    void historySession
      .dispatch(change)
      .then(applyHistorySnapshot)
      .catch(() => {
        if (mounted.current) setHistoryPersisted(false)
      })
  }

  const copyToClipboard = () => {
    if (!hasResult) return
    navigator.clipboard
      .writeText(formatted)
      .then(() => {
        setCopyLabel("Copiado!")
        setTimeout(() => setCopyLabel("Copiar resultado"), 1500)
      })
      .catch((err) => console.error("Erro ao copiar:", err))
  }

  const addToHistory = () => {
    if (!hasResult || !historyReady) return
    persist({ type: "add", entry: currentEntry() })
  }

  const clearHistory = () => {
    persist({ type: "clear" })
  }

  const deleteEntry = (id: string) => {
    persist({ type: "delete", id })
  }

  /** Sobrescreve a entrada com o cálculo que está na calculadora agora. */
  const updateEntry = (id: string) => {
    if (!hasResult || !historyReady) return
    persist({ type: "update", entry: { ...currentEntry(), id } })
  }

  const reuseEntry = (entry: HistoryEntry) => {
    dispatch({ type: "loadEntry", entry })
    setShowHistory(false)
  }

  const copyEntry = (entry: HistoryEntry) => {
    const result = formatEntryResult(entry)
    if (result === null) return
    navigator.clipboard
      .writeText(result)
      .then(() => setCopiedId(entry.id))
      .catch((err) => console.error("Erro ao copiar:", err))
  }

  return (
    <div className="w-full max-w-sm flex flex-col gap-4">
      <CalculatorGrid
        a={a}
        b={b}
        c={c}
        inverse={isInverselyProportional}
        hasResult={hasResult}
        formatted={formatted}
        onFieldChange={(field, value) => dispatch({ type: "setField", field, value })}
      />

      <CalculatorToolbar
        decimalPlaces={decimalPlaces}
        inverse={isInverselyProportional}
        onDecrease={() => dispatch({ type: "decreaseDecimal" })}
        onIncrease={() => dispatch({ type: "increaseDecimal" })}
        onToggleInverse={() => dispatch({ type: "toggleProportional" })}
        onClear={() => dispatch({ type: "clearInputs" })}
      />

      {/* Actions */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={copyToClipboard}
          disabled={!hasResult}
          className="w-full py-2.5 px-4 rounded-lg bg-brand text-brand-on font-medium text-sm transition-[background-color,transform] duration-200 hover:bg-brand-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          <TextMorph>{copyLabel}</TextMorph>
        </button>

        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          className={clsx(
            "w-full py-2 px-4 rounded-lg border font-medium text-sm transition-[background-color,border-color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow",
            showHistory
              ? "bg-panel-alt border-edge text-ink"
              : "bg-panel border-edge text-ink-muted hover:text-ink hover:bg-panel-alt",
          )}
        >
          Histórico{history.length > 0 ? ` (${history.length})` : ""}
        </button>
      </div>

      {/* History panel */}
      <m.div layout className="overflow-hidden" transition={panelTransition}>
        <AnimatePresence initial={false}>
          {showHistory ? (
            <m.div
              key="history"
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={panelTransition}
            >
              <History
                history={history}
                onClear={clearHistory}
                onSave={addToHistory}
                onDelete={deleteEntry}
                onCopy={copyEntry}
                onReuse={reuseEntry}
                onUpdate={updateEntry}
                canSave={hasResult && historyReady}
                persisted={historyPersisted}
                copiedId={copiedId}
              />
            </m.div>
          ) : null}
        </AnimatePresence>
      </m.div>
    </div>
  )
}

export default Inputs
