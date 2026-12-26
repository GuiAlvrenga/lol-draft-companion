/** URLs de imagem do Data Dragon, servidas pelo protocolo dd:// (com cache local). */
export function championIcon(version: string | null, image: string): string {
  return version ? `dd://cdn/${version}/img/champion/${image}` : ''
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

export function timeAgo(ts: number | null): string {
  if (!ts) return 'nunca'
  const min = Math.round((Date.now() - ts) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 48) return `há ${h} h`
  return `há ${Math.round(h / 24)} dias`
}
