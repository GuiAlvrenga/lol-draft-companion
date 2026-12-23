// Ponto de entrada do app. Abre a versão mais nova disponível:
// a que veio com o código (out/) ou uma baixada pela atualização automática
// (%APPDATA%/LoL Draft Companion/updates/<versão>/). Só arquivos do app são
// baixados; o Electron (o .exe) continua o mesmo.
const { app } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

function newer(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}

let entry = path.join(__dirname, 'out', 'main', 'main.js')
if (!process.env.ELECTRON_RENDERER_URL) {
  try {
    const bundled = JSON.parse(fs.readFileSync(path.join(__dirname, 'out', 'version.json'), 'utf8')).version
    const dir = path.join(app.getPath('userData'), 'updates')
    const current = JSON.parse(fs.readFileSync(path.join(dir, 'current.json'), 'utf8')).version
    const candidate = path.join(dir, current, 'main', 'main.js')
    if (newer(current, bundled) && fs.existsSync(candidate)) entry = candidate
  } catch {
    // sem atualização baixada: usa a versão que veio com o código
  }
}
import(pathToFileURL(entry).href).catch((err) => {
  console.error('Falha ao abrir a versão atualizada, voltando para a original:', err)
  return import(pathToFileURL(path.join(__dirname, 'out', 'main', 'main.js')).href)
})
