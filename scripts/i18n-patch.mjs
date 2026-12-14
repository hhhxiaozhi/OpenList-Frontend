import fs from "fs"
import path from "path"

// Merge fork-specific translations into src/lang/<locale>/*.json after the
// upstream i18n tarball is extracted and scripts/i18n.mjs has run.
// Covers keys added by this fork that never exist upstream (probe_real_size,
// thumb_*) and upstream keys whose zh-CN value is still the English source.

const root = "./src/lang"
const patches = JSON.parse(
  fs.readFileSync(new URL("./i18n-patch/zh-CN.json", import.meta.url), "utf8"),
)

const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)

const deepMerge = (target, patch) => {
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      target[k] = deepMerge(
        target[k] && typeof target[k] === "object" && !Array.isArray(target[k])
          ? target[k]
          : {},
        v,
      )
    } else {
      target[k] = v
    }
  }
  return target
}

for (const [locale, files] of Object.entries(patches)) {
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(root, locale, `${name}.json`)
    if (!fs.existsSync(file)) {
      console.warn(`[i18n-patch] skip missing ${file}`)
      continue
    }
    const json = JSON.parse(stripBom(fs.readFileSync(file, "utf8")))
    deepMerge(json, data)
    fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
    console.log(`[i18n-patch] merged ${locale}/${name}.json`)
  }
}
