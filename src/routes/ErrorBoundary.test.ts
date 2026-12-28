import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import ErrorBoundary, { ErrorPage } from "./ErrorBoundary"

describe("páginas de erro", () => {
  it("mantém a página 404 e o link para o início", () => {
    const html = renderToStaticMarkup(createElement(ErrorPage, { notFound: true }))
    expect(html).toContain("Erro 404")
    expect(html).toContain("Not Found")
    expect(html).toContain('href="/"')
  })

  it("mantém a mensagem para falhas inesperadas", () => {
    const html = renderToStaticMarkup(createElement(ErrorPage))
    expect(html).toContain("Algo deu errado")
    expect(html).toContain("Ocorreu um erro inesperado ao carregar a aplicação.")
  })

  it("renderiza o conteúdo normalmente quando não há erro", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorBoundary, { resetKey: "inicio" }, createElement("p", null, "Conteúdo")),
    )
    expect(html).toContain("Conteúdo")
  })
})
