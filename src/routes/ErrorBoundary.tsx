import { Component, type ReactNode } from "react"

export function ErrorPage({ notFound = false }: { notFound?: boolean }) {
  return (
    <div
      role="alert"
      className="min-h-svh flex flex-col items-center justify-center gap-3 bg-canvas px-5 text-center"
    >
      <h1 className="text-2xl font-bold tracking-tight text-ink">
        {notFound ? "Erro 404" : "Algo deu errado"}
      </h1>
      <p className="text-sm text-ink-muted max-w-sm">
        {notFound ? "Not Found" : "Ocorreu um erro inesperado ao carregar a aplicação."}
      </p>
      <a
        href="/"
        className="mt-2 text-sm text-brand hover:text-brand-hover transition-colors duration-200"
      >
        Voltar para o início
      </a>
    </div>
  )
}

type ErrorBoundaryProps = { children?: ReactNode; resetKey: string }
type ErrorBoundaryState = { failed: boolean; resetKey: string }

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: ErrorBoundaryState) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <ErrorPage /> : this.props.children
  }
}
