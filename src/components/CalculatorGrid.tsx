import clsx from "clsx"
import type React from "react"
import { useLayoutEffect, useRef } from "react"
import { TextMorph } from "torph/react"
import { caretAfterMask, stepBR } from "../lib/mask"
import MorphInput from "./MorphInput"
import ProportionArrow from "./ProportionArrow"

type Field = "a" | "b" | "c"

const fieldBase =
  "w-full bg-panel border border-edge rounded-lg px-3 py-2.5 text-center text-lg font-medium tabular-nums text-ink transition-[border-color,box-shadow] duration-200 focus:outline-none focus:border-brand focus:ring-2 focus:ring-glow placeholder:text-ink-muted placeholder:font-normal"

const resultField =
  "block w-full bg-brand border border-transparent rounded-lg px-3 py-2.5 text-center text-lg font-bold tabular-nums text-brand-on"

const CalculatorGrid: React.FC<{
  a: number | string
  b: number | string
  c: number | string
  inverse: boolean
  hasResult: boolean
  formatted: string
  onFieldChange: (field: Field, value: string) => void
}> = ({ a, b, c, inverse, hasResult, formatted, onFieldChange }) => {
  const inputARef = useRef<HTMLInputElement>(null)
  const inputBRef = useRef<HTMLInputElement>(null)
  const inputCRef = useRef<HTMLInputElement>(null)
  const pendingCaret = useRef<{ input: HTMLInputElement; position: number } | null>(null)

  useLayoutEffect(() => {
    const pending = pendingCaret.current
    if (!pending) return
    pendingCaret.current = null
    pending.input.setSelectionRange(pending.position, pending.position)
  })

  const handleChange = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    pendingCaret.current = {
      input,
      position: caretAfterMask(input.value, input.selectionStart ?? input.value.length),
    }
    onFieldChange(field, input.value)
  }

  const handleKeyDown =
    (field: Field, next: React.RefObject<HTMLInputElement | null>) =>
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault()
        next.current?.focus()
        return
      }
      const step = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0
      if (step === 0) return
      e.preventDefault()
      onFieldChange(field, stepBR(e.currentTarget.value, step))
    }

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 gap-y-2 sm:gap-x-3">
      <MorphInput
        ref={inputARef}
        type="text"
        inputMode="decimal"
        className={fieldBase}
        onChange={handleChange("a")}
        onKeyDown={handleKeyDown("a", inputBRef)}
        value={String(a ?? "")}
        placeholder="A"
        aria-label="Campo A"
      />

      <ProportionArrow inverse={inverse} />

      <MorphInput
        ref={inputBRef}
        type="text"
        inputMode="decimal"
        className={fieldBase}
        onChange={handleChange("b")}
        onKeyDown={handleKeyDown("b", inputCRef)}
        value={String(b ?? "")}
        placeholder="B"
        aria-label="Campo B"
      />

      <div className="col-span-3 flex justify-center" aria-hidden="true">
        <span className="text-xs font-semibold text-ink-muted tracking-widest select-none">=</span>
      </div>

      <MorphInput
        ref={inputCRef}
        type="text"
        inputMode="decimal"
        className={fieldBase}
        onChange={handleChange("c")}
        onKeyDown={handleKeyDown("c", inputARef)}
        value={String(c ?? "")}
        placeholder="C"
        aria-label="Campo C"
      />

      <ProportionArrow inverse={inverse} />

      <output aria-label="Resultado" className={resultField}>
        <TextMorph locale="pt-BR" className={clsx(!hasResult && "text-brand-on/60 font-normal")}>
          {hasResult ? formatted : "X"}
        </TextMorph>
      </output>
    </div>
  )
}

export default CalculatorGrid
