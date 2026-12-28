import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import Header from "../components/Header"
import { loadTheme, saveTheme } from "./theme"

afterEach(() => vi.unstubAllGlobals())

describe("tema sem armazenamento", () => {
  it("mantém o cabeçalho utilizável quando a leitura e a gravação são bloqueadas", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqueado")
      },
      setItem: () => {
        throw new Error("bloqueado")
      },
    })

    expect(loadTheme()).toBe("system")
    expect(() => saveTheme("dark")).not.toThrow()
    expect(renderToString(createElement(Header))).toContain("Regra de 3")
  })
})
