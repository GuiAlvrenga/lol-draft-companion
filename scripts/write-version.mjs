// Depois do build: grava out/version.json com a versão e o hash de cada arquivo.
// A atualização automática usa esse arquivo para saber o que baixar e conferir.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'out')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (name !== 'version.json') {
      const body = readFileSync(p)
      files.push({ path: relative(outDir, p).split('\\').join('/'), size: body.length, sha256: createHash('sha256').update(body).digest('hex') })
    }
  }
}
walk(outDir)
files.sort((a, b) => a.path.localeCompare(b.path))
writeFileSync(join(outDir, 'version.json'), JSON.stringify({ version: pkg.version, builtAt: new Date().toISOString(), files }, null, 2))
console.log(`out/version.json: ${pkg.version} (${files.length} arquivos)`)
