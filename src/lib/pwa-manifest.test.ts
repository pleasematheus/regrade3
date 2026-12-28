import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, expect, it } from "vitest"

const requireFromPwa = createRequire(createRequire(import.meta.url).resolve("vite-plugin-pwa"))
const { getManifest } = requireFromPwa("workbox-build") as typeof import("workbox-build")

describe("manifesto de precache", () => {
  it("inclui os arquivos esperados e respeita os padrões ignorados", async () => {
    const tempRoot = await realpath(tmpdir())
    const directory = await mkdtemp(join(tempRoot, "regrade3-workbox-"))
    if (dirname(directory) !== tempRoot) throw new Error("Diretório temporário inválido")

    try {
      await mkdir(join(directory, "assets"))
      await Promise.all([
        writeFile(join(directory, "index.html"), "html"),
        writeFile(join(directory, "assets", "app.js"), "js"),
        writeFile(join(directory, "assets", "style.css"), "css"),
        writeFile(join(directory, "assets", "ignored.js"), "ignore"),
        writeFile(join(directory, "assets", "image.png"), "png"),
      ])

      const result = await getManifest({
        globDirectory: directory,
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        globIgnores: ["**/ignored.*"],
      })

      expect(result.warnings).toEqual([])
      expect(
        result.manifestEntries.map((entry) => entry.url).sort((a, b) => a.localeCompare(b)),
      ).toEqual(["assets/app.js", "assets/style.css", "index.html"])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
