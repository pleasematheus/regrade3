import { describe, expect, it } from "vitest"
import { computeExactResult, formatExactResult } from "./decimal"
import { maskBR } from "./mask"

function formatted(a: string, b: string, c: string, inverse = false, precision = 2): string {
  const result = computeExactResult(a, b, c, inverse)
  if (result === null) throw new Error("Cálculo inválido no teste")
  return formatExactResult(result, precision)
}

describe("cálculo decimal exato", () => {
  it("calcula proporções diretas e inversas com decimais", () => {
    expect(formatted("2", "3,5", "4")).toBe("7,00")
    expect(formatted("2", "10", "5", true)).toBe("4,00")
    expect(formatted("0,5", "2", "3")).toBe("12,00")
    expect(formatted("-2", "3", "4")).toBe("-6,00")
  })

  it("preserva algarismos além da precisão de Number", () => {
    const large = "1.000.000.000.000.000.000.001"
    expect(formatted("1", large, "1")).toBe(`${large},00`)
    const larger = "9".repeat(309)
    expect(formatted("1", larger, "1")).toBe(`${maskBR(larger)},00`)
  })

  it("arredonda frações positivas e negativas nas casas escolhidas", () => {
    expect(formatted("8", "1", "1")).toBe("0,13")
    expect(formatted("8", "-1", "1")).toBe("-0,13")
    expect(formatted("1", "1,005", "1")).toBe("1,01")
    expect(formatted("1", "1,005", "1", false, 10)).toBe("1,0050000000")
  })

  it("rejeita campos incompletos e divisores iguais a zero", () => {
    expect(computeExactResult("-", "1", "1", false)).toBeNull()
    expect(computeExactResult(",", "1", "1", false)).toBeNull()
    expect(computeExactResult("0", "1", "1", false)).toBeNull()
    expect(computeExactResult("1", "1", "0", true)).toBeNull()
  })
})
