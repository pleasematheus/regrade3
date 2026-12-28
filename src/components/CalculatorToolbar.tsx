import clsx from "clsx"
import type React from "react"
import { TextMorph } from "torph/react"

const toolBtn =
  "px-2.5 py-1.5 rounded-md text-sm text-ink-muted hover:text-ink hover:bg-panel-alt transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"

const CalculatorToolbar: React.FC<{
  decimalPlaces: number
  inverse: boolean
  onDecrease: () => void
  onIncrease: () => void
  onToggleInverse: () => void
  onClear: () => void
}> = ({ decimalPlaces, inverse, onDecrease, onIncrease, onToggleInverse, onClear }) => {
  return (
    <div className="flex items-center justify-center bg-panel rounded-lg p-1 gap-0.5">
      <button
        type="button"
        onClick={onDecrease}
        className={toolBtn}
        aria-label="Reduzir casas decimais"
      >
        −
      </button>
      <span className="px-1 text-xs font-medium text-ink-muted tabular-nums min-w-[3ch] text-center select-none">
        <TextMorph>{String(decimalPlaces)}</TextMorph>
      </span>
      <button
        type="button"
        onClick={onIncrease}
        className={toolBtn}
        aria-label="Aumentar casas decimais"
      >
        +
      </button>

      <div className="w-px h-5 bg-edge-subtle mx-1" aria-hidden="true" />

      <button
        type="button"
        onClick={onToggleInverse}
        className={clsx(
          "px-3 py-1.5 rounded-md text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow",
          inverse ? "bg-brand text-brand-on" : "text-ink-muted hover:text-ink hover:bg-panel-alt",
        )}
      >
        ↔ Inverso
      </button>

      <div className="w-px h-5 bg-edge-subtle mx-1" aria-hidden="true" />

      <button
        type="button"
        onClick={onClear}
        className="px-3 py-1.5 rounded-md text-xs font-medium text-ink-muted hover:text-danger hover:bg-panel-alt transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
      >
        ✕ Limpar
      </button>
    </div>
  )
}

export default CalculatorToolbar
