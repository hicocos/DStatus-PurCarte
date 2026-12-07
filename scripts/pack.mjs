// Build the uploadable DStatus visitor-theme archive with the Debian zip utility.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"))
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
if (manifest.format !== 1 || manifest.type !== "theme" || manifest.theme?.schema !== 2) {
  throw new Error("需要 DStatus schema 2 主题清单")
}
if (!/^[a-z][a-z0-9-]{1,39}$/.test(manifest.id) || manifest.id.startsWith("dstatus-")) {
  throw new Error("主题 ID 不符合 DStatus 自制主题规则")
}
if (!/^\d+\.\d+\.\d+$/.test(manifest.version) || manifest.version !== pkg.version) {
  throw new Error("manifest.json 和 package.json 需要相同版本号")
}
if (manifest.theme.entry !== "dist/index.html") throw new Error("清单入口须为 dist/index.html")
const html = readFileSync(join(root, manifest.theme.entry), "utf8")
if (!/<head\b[^>]*>[\s\S]*<!--ds:inject-->[\s\S]*<\/head>/i.test(html) || !/<\/body>/i.test(html) || html.includes("/_theme-sdk/")) {
  throw new Error("主题入口必须保留宿主注入位置和 body 结束标签，并由宿主加载 SDK")
}

function collect(relativeDir) {
  const files = []
  for (const entry of readdirSync(join(root, relativeDir), { withFileTypes: true })) {
    const name = relativeDir + "/" + entry.name
    if (entry.name.startsWith(".") || /[\r\n]/.test(entry.name)) throw new Error("不支持的文件名：" + name)
    if (entry.isDirectory()) files.push(...collect(name))
    else if (entry.isFile()) files.push(name)
    else throw new Error("主题包只接受普通文件：" + name)
  }
  return files.sort()
}

const files = ["manifest.json", ...collect("dist")]
if (files.length > 5000) throw new Error("DStatus 主题包最多包含 5000 个文件")
const outputDir = join(root, "downloads")
mkdirSync(outputDir, { recursive: true })
const stage = mkdtempSync(join(tmpdir(), "purcarte-plus-pack-"))
// The temporary archive stays on the destination filesystem for an atomic rename.
const outputStage = mkdtempSync(join(outputDir, ".pack-"))
const filename = manifest.id + "-" + manifest.version + ".zip"
const temporaryArchive = join(outputStage, filename)
const finalArchive = join(outputDir, filename)

try {
  // Fixed metadata and lexically ordered paths keep repeated packs of the same build byte-identical.
  const timestamp = new Date("2000-01-01T00:00:00Z")
  for (const relative of files) {
    const source = join(root, relative)
    if (statSync(source).size > 8 * 1024 ** 2) throw new Error("文件超过 DStatus 的 8 MiB 上限：" + relative)
    const staged = join(stage, relative)
    mkdirSync(dirname(staged), { recursive: true })
    copyFileSync(source, staged)
    chmodSync(staged, 0o644)
    utimesSync(staged, timestamp, timestamp)
  }
  execFileSync("zip", ["-X", "-q", "-9", resolve(temporaryArchive), "-@"], {
    cwd: stage,
    input: files.join("\n") + "\n",
    env: { ...process.env, TZ: "UTC" },
  })
  const archive = readFileSync(temporaryArchive)
  if (archive.length > 50 * 1024 ** 2) throw new Error("压缩包超过 DStatus 的 50 MiB 上限")
  renameSync(temporaryArchive, finalArchive)
  console.log("downloads/" + filename + " (" + files.length + " files, SHA-256 " + createHash("sha256").update(archive).digest("hex") + ")")
} finally {
  rmSync(stage, { recursive: true, force: true })
  rmSync(outputStage, { recursive: true, force: true })
}
