import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { patchLabel } from '../../shared/patch'
import type { PatchChange, PatchEntry, PatchReport } from '../../shared/types'

/** O que mudou do patch anterior para o atual, só nos campeões da pool e nos itens que você usa. */

const BASE = 'https://ddragon.leagueoflegends.com'

export interface DdSpell {
  name: string
  cooldown?: number[]
  cost?: number[]
  range?: number[] | string
  effect?: (number[] | null)[]
}
export interface DdChampion {
  name: string
  image: { full: string }
  stats: Record<string, number>
  spells: DdSpell[]
}
export interface DdItem {
  name: string
  description: string
  gold: { total: number }
  image: { full: string }
}

/** Última versão do patch anterior ao atual. */
export function previousPatch(versions: string[], current: string): string | null {
  const key = (v: string) => v.split('.').slice(0, 2).join('.')
  const i = versions.indexOf(current)
  return versions.slice(i < 0 ? 0 : i).find((v) => /^\d+\.\d+\.\d+$/.test(v) && key(v) !== key(current)) ?? null
}

const STATS: Record<string, { label: string; lowerIsBetter?: boolean; percent?: boolean }> = {
  hp: { label: 'Vida' },
  hpperlevel: { label: 'Vida por nível' },
  mp: { label: 'Mana' },
  mpperlevel: { label: 'Mana por nível' },
  movespeed: { label: 'Velocidade de movimento' },
  armor: { label: 'Armadura' },
  armorperlevel: { label: 'Armadura por nível' },
  spellblock: { label: 'Resistência mágica' },
  spellblockperlevel: { label: 'Resistência mágica por nível' },
  attackrange: { label: 'Alcance' },
  hpregen: { label: 'Regeneração de vida' },
  hpregenperlevel: { label: 'Regeneração de vida por nível' },
  mpregen: { label: 'Regeneração de mana' },
  mpregenperlevel: { label: 'Regeneração de mana por nível' },
  attackdamage: { label: 'Dano de ataque' },
  attackdamageperlevel: { label: 'Dano de ataque por nível' },
  attackspeed: { label: 'Velocidade de ataque' },
  attackspeedperlevel: { label: 'Velocidade de ataque por nível', percent: true },
}

const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
const list = (v: number[]) => (v.every((x) => x === v[0]) ? num(v[0]) : v.map(num).join('/'))
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i])
const tone = (before: number, after: number, lowerIsBetter = false): PatchChange['tone'] => (before === after ? 'neutral' : after > before !== lowerIsBetter ? 'buff' : 'nerf')

export function championChanges(a: DdChampion, b: DdChampion): PatchChange[] {
  const out: PatchChange[] = []
  for (const [k, def] of Object.entries(STATS)) {
    const x = a.stats[k]
    const y = b.stats[k]
    if (typeof x !== 'number' || typeof y !== 'number' || x === y) continue
    const s = def.percent ? '%' : ''
    out.push({ label: def.label, before: num(x) + s, after: num(y) + s, tone: tone(x, y, def.lowerIsBetter) })
  }
  b.spells.forEach((sp, i) => {
    const old = a.spells[i]
    // Nome diferente é habilidade refeita: comparar número a número não faria sentido.
    if (!old || old.name !== sp.name) return
    const key = 'QWER'[i]
    const cmp = (label: string, x: unknown, y: unknown, lowerIsBetter: boolean | null) => {
      if (!Array.isArray(x) || !Array.isArray(y) || !x.length || !y.length || same(x, y)) return
      // Tudo zero é a Riot tirando o número do arquivo, não uma mudança no jogo.
      if (x.every((v) => v === 0) || y.every((v) => v === 0)) return
      out.push({ label: `${key}: ${label}`, before: list(x), after: list(y), tone: lowerIsBetter === null ? 'neutral' : tone(sum(x), sum(y), lowerIsBetter) })
    }
    cmp('tempo de recarga', old.cooldown, sp.cooldown, true)
    cmp('custo', old.cost, sp.cost, true)
    cmp('alcance', old.range, sp.range, false)
    // O arquivo não diz o que cada efeito é (dano, escudo, duração).
    sp.effect?.forEach((e, n) => cmp('valor da habilidade', old.effect?.[n], e, null))
  })
  return out
}

const plain = (html: string) =>
  html
    .split(/<br\s*\/?>|<\/?li>/i)
    .map((l) => l.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
const digits = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).join('|')
const words = (s: string) => s.replace(/\d+(?:[.,]\d+)?/g, '#')

export function itemChanges(a: DdItem, b: DdItem): PatchChange[] {
  const out: PatchChange[] = []
  if (a.gold.total !== b.gold.total) out.push({ label: 'Preço', before: num(a.gold.total), after: num(b.gold.total), tone: tone(a.gold.total, b.gold.total, true) })
  const before = plain(a.description)
  const after = plain(b.description)
  const gone = before.filter((l) => !after.includes(l))
  for (const line of after.filter((l) => !before.includes(l))) {
    const i = gone.findIndex((l) => words(l) === words(line))
    // Só o texto mudou de lugar ou de redação, sem número novo: não interessa.
    if (i < 0) {
      if (digits(line)) out.push({ label: 'Novo texto', before: null, after: line, tone: 'neutral' })
      continue
    }
    const [old] = gone.splice(i, 1)
    out.push({ label: 'Efeito', before: old, after: line, tone: 'neutral' })
  }
  for (const line of gone) if (digits(line)) out.push({ label: 'Saiu', before: line, after: null, tone: 'neutral' })
  return out
}

export class PatchChanges {
  private memo = new Map<string, Promise<unknown>>()

  constructor(
    private readonly dir: string,
    private readonly fetcher: (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>,
  ) {}

  private async json(url: string): Promise<unknown> {
    const res = await this.fetcher(url)
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`)
    return res.json()
  }

  /** Arquivo de uma versão fixa nunca muda: fica em disco. */
  private file(version: string, name: string): Promise<unknown> {
    const key = `${version}/${name}`
    let p = this.memo.get(key)
    if (!p) {
      p = (async () => {
        const path = join(this.dir, `${version}-${name.replace('/', '-')}.json`)
        try {
          return JSON.parse(await readFile(path, 'utf8'))
        } catch {
          const data = await this.json(`${BASE}/cdn/${version}/data/pt_BR/${name}.json`)
          await mkdir(this.dir, { recursive: true })
          await writeFile(path, JSON.stringify(data), 'utf8').catch(() => undefined)
          return data
        }
      })()
      p.catch(() => this.memo.delete(key))
      this.memo.set(key, p)
    }
    return p
  }

  async report(current: string, champs: { id: string; key: string }[], itemIds: number[]): Promise<PatchReport | null> {
    const prev = previousPatch((await this.json(`${BASE}/api/versions.json`)) as string[], current)
    if (!prev) return null
    const champion = async (v: string, id: string) => ((await this.file(v, `champion/${id}`)) as { data: Record<string, DdChampion> }).data[id]
    const items = async (v: string) => ((await this.file(v, 'item')) as { data: Record<string, DdItem> }).data
    const [oldItems, newItems, ...pairs] = await Promise.all([
      items(prev),
      items(current),
      ...champs
        .filter((c) => /^[A-Za-z0-9]+$/.test(c.id))
        // Campeão novo não existe no patch anterior.
        .map(async (c) => ({ key: c.key, a: await champion(prev, c.id).catch(() => null), b: await champion(current, c.id) })),
    ])
    const champions: PatchEntry[] = pairs
      .filter((p) => p.a)
      .map((p) => ({ key: p.key, name: p.b.name, image: p.b.image.full, changes: championChanges(p.a!, p.b) }))
      .filter((e) => e.changes.length)
    const itemList: PatchEntry[] = [...new Set(itemIds)]
      .filter((id) => oldItems[id] && newItems[id])
      .map((id) => ({ key: String(id), name: newItems[id].name, image: newItems[id].image.full, changes: itemChanges(oldItems[id], newItems[id]) }))
      .filter((e) => e.changes.length)
    return { version: current, label: patchLabel(current), previous: patchLabel(prev), champions, items: itemList }
  }
}
