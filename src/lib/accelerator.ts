/** Converte uma tecla pressionada em um "accelerator" do Electron (ex.: "Ctrl+Shift+X"). */
export function toAccelerator(e: Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'code'>): string | null {
  let key: string | null = null
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3)
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5)
  else if (/^F([1-9]|1[0-2])$/.test(e.code)) key = e.code
  else if (e.code === 'Space') key = 'Space'
  else if (e.code === 'Backquote') key = '`'
  if (!key) return null
  const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean)
  // Exige modificador para letras/números, para não roubar teclas usadas no jogo.
  if (mods.length === 0 && !key.startsWith('F')) return null
  return [...mods, key].join('+')
}
