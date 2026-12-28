import { Route, Routes, useLocation } from "react-router-dom"
import App from "./App"
import ErrorBoundary, { ErrorPage } from "./ErrorBoundary"

export default function AppRoutes() {
  const location = useLocation()
  const resetKey = `${location.key}:${location.pathname}${location.search}${location.hash}`

  return (
    <ErrorBoundary resetKey={resetKey}>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="*" element={<ErrorPage notFound />} />
      </Routes>
    </ErrorBoundary>
  )
}
