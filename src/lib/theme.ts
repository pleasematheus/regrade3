export type Theme = "light" | "dark" | "system"

export function loadTheme(): Theme {
  try {
    const value = localStorage.getItem("theme")
    return value === "light" || value === "dark" || value === "system" ? value : "system"
  } catch {
    return "system"
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem("theme", theme)
  } catch {
    // O tema continua ativo na sessão quando o armazenamento não está disponível.
  }
}
