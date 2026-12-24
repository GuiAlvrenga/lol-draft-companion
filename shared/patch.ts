/** "16.24.1" -> "26.24" (o número que a Riot usa nas notas). */
export function patchLabel(version: string): string {
  const [a, b] = version.split('.').map(Number)
  return `${a >= 15 ? a + 10 : a}.${b}`
}
