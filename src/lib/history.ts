import { computeExactResult, formatExactResult, normalizeDecimalPlaces } from "./decimal"
import { expandExponential, maskBR, parseBR } from "./mask"

export { normalizeDecimalPlaces } from "./decimal"

const STORAGE_KEY = "calculationHistory:v2"
const V1_STORAGE_KEY = "calculationHistory:v1"
const LEGACY_STORAGE_KEY = "calculationHistory"

export interface HistoryEntry {
  id: string
  a: string
  b: string
  c: string
  inverse: boolean
  decimalPlaces: number
  /** Texto original das entradas migradas de versões anteriores. */
  text?: string
}

/** Resultado D da regra de 3, ou null quando os campos não formam um cálculo. */
export function computeResult(a: string, b: string, c: string, inverse: boolean): number | null {
  if (!a || !b || !c) return null
  const numA = parseBR(a)
  const numB = parseBR(b)
  const numC = parseBR(c)
  const divisor = inverse ? numC : numA
  if (divisor === 0) return null
  const result = inverse ? (numA * numB) / numC : (numC * numB) / numA
  return Number.isFinite(result) ? result : null
}

export function formatResult(result: number, decimalPlaces: number): string {
  if (!Number.isFinite(result)) return ""
  const precision = normalizeDecimalPlaces(decimalPlaces)
  let fixed = expandExponential(result.toFixed(precision))
  if (precision > 0 && !fixed.includes(".")) fixed += `.${"0".repeat(precision)}`
  return maskBR(fixed.replace(".", ","))
}

/** Retorna o resultado original de uma entrada migrada, quando disponível. */
export function formatEntryResult(entry: HistoryEntry): string | null {
  if (entry.text !== undefined) {
    const parts = entry.text.split(" → ")
    if (parts.length === 3) return parts[2]
  }
  const result = computeExactResult(entry.a, entry.b, entry.c, entry.inverse)
  return result === null ? null : formatExactResult(result, entry.decimalPlaces)
}

/** Linha exibida no histórico, preservando o texto das entradas migradas. */
export function formatEntry(entry: HistoryEntry): string {
  if (entry.text !== undefined) return entry.text
  const result = formatEntryResult(entry)
  if (result === null) return ""
  return `${entry.a} → ${entry.b} = ${entry.c} → ${result}`
}

function countDecimals(masked: string): number {
  const comma = masked.indexOf(",")
  return comma === -1 ? 0 : masked.length - comma - 1
}

function matchesLegacyResult(
  a: string,
  b: string,
  c: string,
  resultText: string,
  decimalPlaces: number,
  inverse: boolean,
  dotDecimal: boolean,
): boolean {
  const exact = computeExactResult(a, b, c, inverse)
  const old = computeResult(a, b, c, inverse)
  const precision = normalizeDecimalPlaces(decimalPlaces)
  const exactFormatted = exact === null ? null : formatExactResult(exact, precision)
  const oldFormatted = old === null ? null : old.toFixed(precision)
  const exactText =
    dotDecimal && exactFormatted !== null
      ? exactFormatted.replace(/\./g, "").replace(",", ".")
      : exactFormatted
  const oldText =
    !dotDecimal && oldFormatted !== null ? maskBR(oldFormatted.replace(".", ",")) : oldFormatted
  return exactText === resultText || oldText === resultText
}

function inferInverse(
  a: string,
  b: string,
  c: string,
  resultText: string,
  decimalPlaces: number,
  fallback: boolean,
  dotDecimal = false,
): boolean {
  const directMatches = matchesLegacyResult(a, b, c, resultText, decimalPlaces, false, dotDecimal)
  const inverseMatches = matchesLegacyResult(a, b, c, resultText, decimalPlaces, true, dotDecimal)
  return directMatches === inverseMatches ? fallback : inverseMatches
}

function normalizeLegacyFields(
  a: string,
  b: string,
  c: string,
  resultText: string,
  decimalPlaces: number,
): { a: string; b: string; c: string; decimalPlaces: number; dotDecimal: boolean } {
  const resultMatch = /^-?\d+(?:\.(\d+))?$/.exec(resultText)
  const oldNumber = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/
  if (resultMatch && [a, b, c].every((value) => oldNumber.test(value))) {
    const oldPlaces = resultMatch[1]?.length ?? 0
    const [oldA, oldB, oldC] = [a, b, c].map((value) => maskBR(value.replace(".", ",")))
    const oldMatches =
      oldPlaces <= 10 &&
      (matchesLegacyResult(oldA, oldB, oldC, resultText, oldPlaces, false, true) ||
        matchesLegacyResult(oldA, oldB, oldC, resultText, oldPlaces, true, true))
    const currentMatches =
      matchesLegacyResult(a, b, c, resultText, countDecimals(resultText), false, false) ||
      matchesLegacyResult(a, b, c, resultText, countDecimals(resultText), true, false)
    if (oldMatches && !currentMatches) {
      return { a: oldA, b: oldB, c: oldC, decimalPlaces: oldPlaces, dotDecimal: true }
    }
  }
  return { a, b, c, decimalPlaces: normalizeDecimalPlaces(decimalPlaces), dotDecimal: false }
}

/**
 * Converte `A → B = C → D` no formato v2. O sentido da proporção não está no
 * texto. Compara o resultado salvo com os dois sentidos para recuperar o
 * inverso quando ele é inequívoco. `text` preserva sempre a exibição original.
 */
function parseV1Text(text: string, id: string): HistoryEntry {
  const base: HistoryEntry = {
    id,
    a: "",
    b: "",
    c: "",
    inverse: false,
    decimalPlaces: 2,
    text,
  }
  const parts = text.split(" → ")
  if (parts.length !== 3) return base
  const middle = parts[1].split(" = ")
  if (middle.length !== 2) return base
  const fields = normalizeLegacyFields(
    parts[0],
    middle[0],
    middle[1],
    parts[2],
    countDecimals(parts[2]),
  )
  return {
    ...base,
    a: fields.a,
    b: fields.b,
    c: fields.c,
    inverse: inferInverse(
      fields.a,
      fields.b,
      fields.c,
      parts[2],
      fields.decimalPlaces,
      false,
      fields.dotDecimal,
    ),
    decimalPlaces: fields.decimalPlaces,
  }
}

function migrateUnknown(raw: unknown, key: string): Array<HistoryEntry> {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item, index): Array<HistoryEntry> => {
    try {
      const id = `migrated:${key}:${index}`
      if (typeof item === "string") return [parseV1Text(item, id)]
      if (item && typeof item === "object" && "text" in item) {
        return [parseV1Text(String((item as { text: unknown }).text), id)]
      }
    } catch {
      /* entrada corrompida — descartada sem derrubar as demais */
    }
    return []
  })
}

function readKey(key: string): { available: boolean; value: unknown } {
  try {
    const data = localStorage.getItem(key)
    try {
      return { available: true, value: data ? JSON.parse(data) : null }
    } catch {
      return { available: true, value: null }
    }
  } catch {
    return { available: false, value: null }
  }
}

function isV2(raw: unknown): raw is Array<Partial<HistoryEntry>> {
  return (
    Array.isArray(raw) && raw.every((item) => item && typeof item === "object" && "inverse" in item)
  )
}

/** Lê o histórico e só apaga as chaves antigas depois de gravar a migração. */
export function readHistoryState(migrate = true): {
  available: boolean
  entries: Array<HistoryEntry>
} {
  const current = readKey(STORAGE_KEY)
  if (!current.available) return { available: false, entries: [] }
  if (isV2(current.value)) {
    const entries = current.value.map((entry, index): HistoryEntry => {
      const a = typeof entry.a === "string" ? entry.a : ""
      const b = typeof entry.b === "string" ? entry.b : ""
      const c = typeof entry.c === "string" ? entry.c : ""
      const decimalPlaces = normalizeDecimalPlaces(entry.decimalPlaces ?? 2)
      const text = typeof entry.text === "string" ? entry.text : undefined
      const parts = text?.split(" → ")
      const fields =
        parts?.length === 3
          ? normalizeLegacyFields(a, b, c, parts[2], decimalPlaces)
          : { a, b, c, decimalPlaces, dotDecimal: false }
      const inverse =
        parts?.length === 3
          ? inferInverse(
              fields.a,
              fields.b,
              fields.c,
              parts[2],
              fields.decimalPlaces,
              entry.inverse === true,
              fields.dotDecimal,
            )
          : entry.inverse === true
      return {
        id: typeof entry.id === "string" ? entry.id : `recovered:${index}`,
        a: fields.a,
        b: fields.b,
        c: fields.c,
        inverse,
        decimalPlaces: fields.decimalPlaces,
        ...(text !== undefined ? { text } : {}),
      }
    })
    return { available: true, entries }
  }

  const migrated: Array<HistoryEntry> = []
  const oldKeys: Array<string> = []
  for (const key of [V1_STORAGE_KEY, LEGACY_STORAGE_KEY]) {
    const raw = readKey(key)
    if (!raw.available) return { available: false, entries: [] }
    if (raw.value === null) continue
    migrated.push(...migrateUnknown(raw.value, key))
    oldKeys.push(key)
  }
  if (migrate && oldKeys.length > 0 && saveHistory(migrated)) {
    removeOldHistoryKeys(oldKeys)
  }
  return { available: true, entries: migrated }
}

export function loadHistory(): Array<HistoryEntry> {
  return readHistoryState().entries
}

export function saveHistory(entries: Array<HistoryEntry>): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    return true
  } catch {
    return false
  }
}

export function removeOldHistoryKeys(keys = [V1_STORAGE_KEY, LEGACY_STORAGE_KEY]): void {
  for (const key of keys) {
    try {
      localStorage.removeItem(key)
    } catch {
      // A chave v2 impede que uma chave antiga seja migrada novamente.
    }
  }
}

export function clearStoredHistory(): boolean {
  if (!saveHistory([])) return false
  removeOldHistoryKeys()
  return true
}
