// Cria atalhos (Área de Trabalho e Menu Iniciar) que abrem o app pelo Electron oficial
// baixado pelo npm, sem instalador e sem janela do cmd.
// Útil quando o "Controle Inteligente de Aplicativos" do Windows bloqueia o .exe gerado
// pelo `npm run dist` (ele não é assinado digitalmente).
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
if (process.platform !== 'win32') {
  console.log('Este comando é só para Windows.')
  process.exit(0)
}

const electronExe = join(root, 'node_modules', 'electron', 'dist', 'electron.exe')
if (!existsSync(electronExe)) {
  console.log('Baixando o Electron…')
  execFileSync(process.execPath, [join(root, 'node_modules', 'electron', 'install.js')], { stdio: 'inherit' })
}
if (!existsSync(join(root, 'out', 'main', 'main.js'))) {
  console.log('Compilando o app…')
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-vite', 'build'], { cwd: root, stdio: 'inherit', shell: true })
}

const ps = (s) => s.replace(/'/g, "''")
const script = `
$ws = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $lnk = $ws.CreateShortcut((Join-Path $dir 'LoL Draft Companion.lnk'))
  $lnk.TargetPath = '${ps(electronExe)}'
  $lnk.Arguments = '"${ps(root)}"'
  $lnk.WorkingDirectory = '${ps(root)}'
  $lnk.Description = 'LoL Draft Companion'
  $lnk.Save()
}
`
execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: 'inherit' })
console.log('\nPronto! Atalho "LoL Draft Companion" criado na Área de Trabalho e no Menu Iniciar.')
console.log('Depois de atualizar o código, rode "npm run build" para o atalho abrir a versão nova.')
