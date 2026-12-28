/** Máscara pt-BR: "." separa milhar, "," separa decimal. */
export function maskBR(raw: string): string {
  const negative = raw.trimStart().startsWith("-")
  const cleaned = raw.replace(/[^\d,]/g, "")
  const [rawInt = "", ...rest] = cleaned.split(",")
  const hasComma = rest.length > 0
  const decimals = rest.join("")

  const int = rawInt.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")

  const body = hasComma ? `${int},${decimals}` : int
  return negative ? `-${body}` : body
}

export function parseBR(masked: string): number {
  if (!masked) return NaN
  return Number(masked.replace(/\./g, "").replace(",", "."))
}

/** Expande a notação científica produzida por Number sem alterar seus algarismos. */
export function expandExponential(value: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(value)
  if (!match) return value

  const [, sign, integer, fraction = "", exponentText] = match
  const digits = integer + fraction
  const decimalPosition = integer.length + Number(exponentText)

  if (decimalPosition <= 0) return `${sign}0.${"0".repeat(-decimalPosition)}${digits}`
  if (decimalPosition >= digits.length) {
    return `${sign}${digits}${"0".repeat(decimalPosition - digits.length)}`
  }
  return `${sign}${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`
}

/** Soma `delta` ao valor mascarado, devolvendo já mascarado. Campo vazio parte de 0. */
export function stepBR(masked: string, delta: number): string {
  if (!Number.isFinite(delta)) return maskBR(masked)

  const current = masked.replace(/\./g, "").replace(",", ".")
  const currentMatch = /^(-?)(\d*)(?:\.(\d*))?$/.exec(current)
  const deltaMatch = /^(-?)(\d+)(?:\.(\d+))?$/.exec(expandExponential(String(delta)))
  if (!deltaMatch) return maskBR(masked)

  const currentInteger = currentMatch?.[2] || "0"
  const currentFraction = currentMatch?.[3] || ""
  const deltaFraction = deltaMatch[3] || ""
  const scale = Math.max(currentFraction.length, deltaFraction.length)
  const currentDigits = `${currentInteger}${currentFraction.padEnd(scale, "0")}`
  const deltaDigits = `${deltaMatch[2]}${deltaFraction.padEnd(scale, "0")}`
  const currentValue = BigInt(currentDigits) * (currentMatch?.[1] ? -1n : 1n)
  const deltaValue = BigInt(deltaDigits) * (deltaMatch[1] ? -1n : 1n)
  const sum = currentValue + deltaValue
  const sign = sum < 0n ? "-" : ""
  const digits = (sum < 0n ? -sum : sum).toString().padStart(scale + 1, "0")
  const integer = scale ? digits.slice(0, -scale) : digits
  const fraction = scale ? digits.slice(-scale).replace(/0+$/, "") : ""

  return maskBR(`${sign}${integer}${fraction ? `,${fraction}` : ""}`)
}

/** Preserva a posição do cursor após aplicar a máscara, incluindo sinal e vírgula. */
export function caretAfterMask(raw: string, position: number): number {
  const masked = maskBR(raw)
  const count = maskBR(raw.slice(0, position)).replace(/\./g, "").length
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] !== ".") {
      seen++
      if (seen === count) return i + 1
    }
  }
  return masked.length
}
