import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  DEFAULT_OVERLAY_BLOCKS,
  DEFAULT_SETTINGS,
  STATS_TIERS,
  type Account,
  type BuildStyleId,
  type FavoriteBuild,
  type MatchRecord,
  type OverlayBlockId,
  type OverlayBlocks,
  type OverlayProfile,
  type PoolEntry,
  type Settings,
  type StoreData,
  type WeeklyGoal,
  type WeeklyGoalId,
} from '../../shared/types'
import { upsertAccount } from '../../shared/accounts'
import { GOAL_IDS } from '../../shared/goal'

/**
 * Persistência local simples em JSON (userData/store.json).
 * Gravação atômica: escreve num arquivo temporário e renomeia.
 */
export class LocalStore {
  private data: StoreData
  private readonly file: string
  private listeners = new Set<(data: StoreData) => void>()

  constructor(userDataDir: string) {
    this.file = join(userDataDir, 'store.json')
    this.data = this.load()
  }

  private load(): StoreData {
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<StoreData>
      return normalize(raw)
    } catch {
      return normalize({})
    }
  }

  private save(): void {
    mkdirSync(dirname(this.file), { recursive: true })
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8')
    renameSync(tmp, this.file)
    for (const l of this.listeners) l(this.data)
  }

  onChange(cb: (data: StoreData) => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  get(): StoreData {
    return this.data
  }

  get settings(): Settings {
    return this.data.settings
  }

  setPool(pool: PoolEntry[]): void {
    this.data = { ...this.data, pool: normalize({ pool }).pool }
    this.save()
  }

  setSettings(patch: Partial<Settings>): Settings {
    this.data = { ...this.data, settings: normalize({ settings: { ...this.data.settings, ...patch } }).settings }
    this.save()
    return this.data.settings
  }

  setFavorite(championKey: string, fav: FavoriteBuild | null): void {
    const favorites = { ...this.data.favorites }
    if (fav) favorites[championKey] = fav
    else delete favorites[championKey]
    this.data = { ...this.data, favorites }
    this.save()
  }

  setProfile(championKey: string, profile: OverlayProfile | null): void {
    const overlayProfiles = { ...this.data.overlayProfiles }
    if (profile) overlayProfiles[championKey] = profile
    else delete overlayProfiles[championKey]
    this.data = { ...this.data, overlayProfiles }
    this.save()
  }

  addHistory(rec: MatchRecord): void {
    this.data = { ...this.data, history: [rec, ...this.data.history].slice(0, 300) }
    this.save()
  }

  /** Completa uma partida já salva (ex.: o PDL só atualiza depois do fim). */
  updateHistory(at: number, patch: Partial<MatchRecord>): void {
    if (!this.data.history.some((h) => h.at === at)) return
    this.data = { ...this.data, history: this.data.history.map((h) => (h.at === at ? { ...h, ...patch } : h)) }
    this.save()
  }

  clearHistory(): void {
    this.data = { ...this.data, history: [], imported: [], importSince: Date.now() }
    this.save()
  }

  /** A conta que entrou no cliente. */
  seeAccount(acc: Account): void {
    const accounts = upsertAccount(this.data.accounts, acc)
    if (accounts === this.data.accounts) return
    this.data = { ...this.data, accounts }
    this.save()
  }

  setMainAccount(id: string): void {
    if (!this.data.accounts.some((a) => a.id === id)) return
    this.data = { ...this.data, mainAccount: id }
    this.save()
  }

  /** Diz de qual conta são as partidas já guardadas (as que aparecem no histórico dela no cliente). */
  tagAccount(gameIds: number[], account: string): void {
    const ids = new Set(gameIds)
    if (!this.data.imported.some((r) => r.gameId && ids.has(r.gameId) && r.account !== account)) return
    this.data = { ...this.data, imported: this.data.imported.map((r) => (r.gameId && ids.has(r.gameId) ? { ...r, account } : r)) }
    this.save()
  }

  /** Partidas antigas lidas do cliente do LoL. */
  addImported(recs: MatchRecord[]): void {
    const fresh = recs.filter((r) => r.at >= this.data.importSince)
    if (!fresh.length) return
    // Uma partida lida de novo (agora com itens e dupla) substitui a antiga, mantendo os acúmulos digitados.
    const old = new Map(this.data.imported.map((r) => [r.gameId, r]))
    const merged = fresh.map((r) => {
      const prev = old.get(r.gameId)
      return prev?.stacks != null && r.stacks == null ? { ...r, stacks: prev.stacks } : r
    })
    const ids = new Set(merged.map((r) => r.gameId))
    const kept = this.data.imported.filter((r) => !ids.has(r.gameId))
    this.data = { ...this.data, imported: [...merged, ...kept].sort((a, b) => b.at - a.at).slice(0, 300) }
    this.save()
  }

  setChampionNote(championKey: string, text: string): void {
    const notes = { ...this.data.championNotes }
    if (text.trim()) notes[championKey] = text.slice(0, 4000)
    else delete notes[championKey]
    this.data = { ...this.data, championNotes: notes }
    this.save()
  }

  /** Acúmulos no fim de uma partida (vale para as registradas pelo app e as lidas do cliente). */
  setMatchStacks(at: number, stacks: number | null): void {
    const v = stacks === null || !Number.isFinite(stacks) || stacks < 0 ? null : Math.round(stacks)
    const fix = (list: MatchRecord[]) => list.map((h) => (h.at === at ? { ...h, stacks: v } : h))
    this.data = { ...this.data, history: fix(this.data.history), imported: fix(this.data.imported) }
    this.save()
  }

  setGoal(goal: Pick<WeeklyGoal, 'id' | 'target'> | null): void {
    this.data = { ...this.data, goal: goal ? normalizeGoal({ ...goal, since: Date.now() }) : null }
    this.save()
  }

  setStyle(championKey: string, style: BuildStyleId | null): void {
    const styles = { ...this.data.styles }
    if (style) styles[championKey] = style
    else delete styles[championKey]
    this.data = { ...this.data, styles }
    this.save()
  }

  setNote(key: string, text: string): void {
    const notes = { ...this.data.matchupNotes }
    if (text.trim()) notes[key] = text
    else delete notes[key]
    this.data = { ...this.data, matchupNotes: notes }
    this.save()
  }
}

function normalizeGoal(raw: unknown): WeeklyGoal | null {
  const g = raw as Partial<WeeklyGoal> | null | undefined
  if (!g || !GOAL_IDS.includes(g.id as WeeklyGoalId) || !Number.isFinite(Number(g.target)) || !(Number(g.since) > 0)) return null
  return { id: g.id as WeeklyGoalId, target: Number(g.target), since: Number(g.since) }
}

const STYLE_IDS: BuildStyleId[] = ['ap', 'tank', 'lethality', 'crit', 'onhit', 'fighter']

/** Garante formato válido mesmo com arquivo antigo/corrompido ou dados vindos da interface. */
export function normalize(raw: Partial<StoreData>): StoreData {
  const s = { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) }
  const settings: Settings = {
    overlayShortcut: typeof s.overlayShortcut === 'string' && s.overlayShortcut ? s.overlayShortcut : DEFAULT_SETTINGS.overlayShortcut,
    overlayCycleShortcut: typeof s.overlayCycleShortcut === 'string' ? s.overlayCycleShortcut : DEFAULT_SETTINGS.overlayCycleShortcut,
    overlayModeShortcut: typeof s.overlayModeShortcut === 'string' ? s.overlayModeShortcut : DEFAULT_SETTINGS.overlayModeShortcut,
    overlayCompactFixed: Boolean(s.overlayCompactFixed),
    autoAccept: Boolean(s.autoAccept),
    autoAcceptDelayMs: clamp(Number(s.autoAcceptDelayMs) || 0, 0, 10_000),
    autoImportRunes: Boolean(s.autoImportRunes),
    itemSetInShop: Boolean(s.itemSetInShop),
    dataCacheTtlHours: clamp(Number(s.dataCacheTtlHours) || DEFAULT_SETTINGS.dataCacheTtlHours, 1, 24 * 30),
    leagueInstallPath: typeof s.leagueInstallPath === 'string' ? s.leagueInstallPath : DEFAULT_SETTINGS.leagueInstallPath,
    statsTier: STATS_TIERS.some((t) => t.id === s.statsTier) ? s.statsTier : DEFAULT_SETTINGS.statsTier,
    overlayAutoOpen: ['off', 'compact', 'full'].includes(s.overlayAutoOpen) ? s.overlayAutoOpen : DEFAULT_SETTINGS.overlayAutoOpen,
    overlayScale: clamp(Number(s.overlayScale) || 1, 0.7, 1.4),
    overlayOpacity: clamp(Number(s.overlayOpacity) || DEFAULT_SETTINGS.overlayOpacity, 0.3, 1),
    overlayGhost: Boolean(s.overlayGhost),
    overlayDeadMode: ['always', 'hideWhenDead', 'onlyWhenDead'].includes(s.overlayDeadMode) ? s.overlayDeadMode : 'always',
    overlayPhaseLayout: s.overlayPhaseLayout !== false,
    overlayItemAlerts: Boolean(s.overlayItemAlerts),
    overlayAdaptBuild: s.overlayAdaptBuild !== false,
    overlayBlocks: normalizeBlocks(s.overlayBlocks),
    overlayPositions: normalizePositions(s.overlayPositions),
    flashKey: s.flashKey === 'F' ? 'F' : 'D',
    startWithWindows: s.startWithWindows !== false,
    showOnLolOpen: s.showOnLolOpen !== false,
    closeToTray: s.closeToTray !== false,
    adminPromptDismissed: Boolean(s.adminPromptDismissed),
    csTarget: clamp(Number(s.csTarget) || DEFAULT_SETTINGS.csTarget, 3, 12),
    stackTargets: normalizeStackTargets(s.stackTargets),
  }

  const seen = new Set<string>()
  const pool: PoolEntry[] = []
  for (const e of Array.isArray(raw.pool) ? raw.pool : []) {
    if (!e || typeof e.championKey !== 'string' || seen.has(e.championKey)) continue
    seen.add(e.championKey)
    pool.push({
      championKey: e.championKey,
      tier: e.tier === 2 || e.tier === 3 ? e.tier : 1,
      lanes: Array.isArray(e.lanes) ? e.lanes.filter((l) => typeof l === 'string') : [],
      tags: Array.isArray(e.tags) ? e.tags.filter((t) => typeof t === 'string').slice(0, 6) : [],
      conditions: Array.isArray(e.conditions) ? e.conditions.filter((c) => typeof c === 'string') : [],
      addedAt: Number(e.addedAt) || Date.now(),
    })
  }

  const matchupNotes: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw.matchupNotes ?? {})) if (typeof v === 'string') matchupNotes[k] = v

  const favorites: StoreData['favorites'] = {}
  for (const [k, v] of Object.entries(raw.favorites ?? {})) {
    if (v && typeof v.label === 'string' && v.build && typeof v.build === 'object') favorites[k] = { label: v.label, build: v.build, savedAt: Number(v.savedAt) || Date.now() }
  }
  const overlayProfiles: StoreData['overlayProfiles'] = {}
  for (const [k, v] of Object.entries(raw.overlayProfiles ?? {})) {
    if (v && typeof v === 'object') overlayProfiles[k] = { blocks: normalizeBlocks(v.blocks), positions: normalizePositions(v.positions), savedAt: Number(v.savedAt) || Date.now() }
  }
  const matches = (list: unknown): MatchRecord[] =>
    (Array.isArray(list) ? (list as MatchRecord[]) : []).filter((h) => h && typeof h.championKey === 'string' && Number(h.at)).slice(0, 300)
  const styles: StoreData['styles'] = {}
  for (const [k, v] of Object.entries(raw.styles ?? {})) if (STYLE_IDS.includes(v)) styles[k] = v

  const championNotes: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw.championNotes ?? {})) if (typeof v === 'string' && v.trim()) championNotes[k] = v

  return {
    version: 1,
    pool,
    settings,
    matchupNotes,
    favorites,
    overlayProfiles,
    history: matches(raw.history),
    imported: matches(raw.imported),
    importSince: Number(raw.importSince) || 0,
    styles,
    championNotes,
    goal: normalizeGoal(raw.goal),
    accounts: normalizeAccounts(raw.accounts),
    mainAccount: typeof raw.mainAccount === 'string' ? raw.mainAccount : null,
  }
}

function normalizeAccounts(raw: unknown): Account[] {
  return (Array.isArray(raw) ? (raw as Account[]) : [])
    .filter((a) => a && typeof a.id === 'string' && a.id)
    .map((a) => ({ id: a.id, name: String(a.name ?? ''), tag: String(a.tag ?? ''), icon: Number(a.icon) || 0 }))
}

/** Metas de acúmulo: 4 números (10, 15, 20 e 30 min) por campeão. */
function normalizeStackTargets(raw: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9]+$/.test(k) || !Array.isArray(v) || v.length !== 4) continue
    const nums = v.map((n) => Math.max(0, Math.round(Number(n))))
    if (nums.every((n) => Number.isFinite(n))) out[k] = nums
  }
  return out
}

function normalizeBlocks(raw: unknown): OverlayBlocks {
  const out = { ...DEFAULT_OVERLAY_BLOCKS }
  if (raw && typeof raw === 'object') for (const k of Object.keys(out) as OverlayBlockId[]) if (k in raw) out[k] = Boolean((raw as Record<string, unknown>)[k])
  return out
}

function normalizePositions(raw: unknown): Settings['overlayPositions'] {
  const out: Settings['overlayPositions'] = {}
  if (!raw || typeof raw !== 'object') return out
  for (const mode of ['full', 'compact'] as const) {
    const p = (raw as Record<string, { x: unknown; y: unknown }>)[mode]
    if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) out[mode] = { x: Math.round(Number(p.x)), y: Math.round(Number(p.y)) }
  }
  return out
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}
