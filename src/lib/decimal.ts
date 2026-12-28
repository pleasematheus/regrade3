import { maskBR } from "./mask"

type Decimal = { coefficient: bigint; scale: bigint }
export type ExactResult = { numerator: bigint; denominator: bigint }

export function normalizeDecimalPlaces(decimalPlaces: number): number {
  return Number.isFinite(decimalPlaces) ? Math.min(10, Math.max(0, Math.trunc(decimalPlaces))) : 2
}

function parseDecimalBR(value: string): Decimal | null {
  const match = /^(-?)(\d*)(?:,(\d*))?$/.exec(value.replace(/\./g, ""))
  if (!match || (!match[2] && !match[3])) return null
  const fraction = match[3] ?? ""
  const coefficient = BigInt(`${match[2] || "0"}${fraction}`) * (match[1] ? -1n : 1n)
  return { coefficient, scale: 10n ** BigInt(fraction.length) }
}

/** Calcula a proporção como fração para preservar todos os algarismos de entrada. */
export function computeExactResult(
  a: string,
  b: string,
  c: string,
  inverse: boolean,
): ExactResult | null {
  const numA = parseDecimalBR(a)
  const numB = parseDecimalBR(b)
  const numC = parseDecimalBR(c)
  if (!numA || !numB || !numC) return null
  const divisor = inverse ? numC : numA
  if (divisor.coefficient === 0n) return null
  const factor = inverse ? numA : numC
  const numerator = factor.coefficient * numB.coefficient * divisor.scale
  const denominator = factor.scale * numB.scale * divisor.coefficient
  return denominator < 0n
    ? { numerator: -numerator, denominator: -denominator }
    : { numerator, denominator }
}

/** Arredonda a fração para as casas exibidas e aplica a máscara pt-BR. */
export function formatExactResult(result: ExactResult, decimalPlaces: number): string {
  const precision = normalizeDecimalPlaces(decimalPlaces)
  const magnitude = result.numerator < 0n ? -result.numerator : result.numerator
  const scaled = magnitude * 10n ** BigInt(precision)
  let rounded = scaled / result.denominator
  if ((scaled % result.denominator) * 2n >= result.denominator) rounded += 1n
  const digits = rounded.toString().padStart(precision + 1, "0")
  const integer = precision ? digits.slice(0, -precision) : digits
  const fraction = precision ? `,${digits.slice(-precision)}` : ""
  return maskBR(`${result.numerator < 0n ? "-" : ""}${integer}${fraction}`)
}
