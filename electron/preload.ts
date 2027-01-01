import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ChampionBuilds, CompanionApi, GameStatus, DataStatus, DraftState, LcuStatus, MatchRecord, OverlayCursor, OverlayState, ReplayStatus, StoreData, SystemStatus, UpdateStatus } from '../shared/types'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: CompanionApi = {
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggleMaximize'),
    close: () => ipcRenderer.send('window:close'),
  },
  store: {
    get: () => ipcRenderer.invoke('store:get'),
    setPool: (pool) => ipcRenderer.invoke('store:setPool', pool),
    setSettings: (patch) => ipcRenderer.invoke('store:setSettings', patch),
    setNote: (key, text) => ipcRenderer.invoke('store:setNote', key, text),
    clearHistory: () => ipcRenderer.invoke('store:clearHistory'),
    setChampionNote: (key, text) => ipcRenderer.invoke('store:setChampionNote', key, text),
    setMatchStacks: (at, stacks) => ipcRenderer.invoke('store:setMatchStacks', at, stacks),
    setGoal: (goal) => ipcRenderer.invoke('store:setGoal', goal),
    setMainAccount: (id) => ipcRenderer.invoke('store:setMainAccount', id),
    onChange: (cb) => subscribe<StoreData>('store:changed', cb),
  },
  lcu: {
    getStatus: () => ipcRenderer.invoke('lcu:getStatus'),
    onStatus: (cb) => subscribe<LcuStatus>('lcu:status', cb),
  },
  draft: {
    getState: () => ipcRenderer.invoke('draft:getState'),
    onState: (cb) => subscribe<DraftState | null>('draft:state', cb),
    setEnemyLane: (cellId, lane) => ipcRenderer.invoke('draft:setEnemyLane', cellId, lane),
    startDemo: () => ipcRenderer.invoke('draft:startDemo'),
    stopDemo: () => ipcRenderer.invoke('draft:stopDemo'),
    getBuilds: () => ipcRenderer.invoke('builds:get'),
    onBuilds: (cb) => subscribe<ChampionBuilds | null>('builds:state', cb),
    selectPlayer: (index) => ipcRenderer.invoke('builds:select', index),
    chooseRune: (index, keystone) => ipcRenderer.invoke('builds:chooseRune', index, keystone),
    getSelectedPlayer: () => ipcRenderer.invoke('builds:getSelected'),
    importBuild: () => ipcRenderer.invoke('builds:import'),
    chooseStyle: (id, remember) => ipcRenderer.invoke('builds:chooseStyle', id, remember),
    toggleFavorite: (index) => ipcRenderer.invoke('builds:toggleFavorite', index),
  },
  overlay: {
    getState: () => ipcRenderer.invoke('overlay:getState'),
    onState: (cb) => subscribe<OverlayState | null>('overlay:state', cb),
    setCompact: (compact) => ipcRenderer.invoke('overlay:setCompact', compact),
    cyclePlayer: (delta) => ipcRenderer.invoke('overlay:cyclePlayer', delta),
    toggleSwap: (itemId) => ipcRenderer.invoke('overlay:toggleSwap', itemId),
    hide: () => ipcRenderer.invoke('overlay:hide'),
    setInteractive: (interactive) => ipcRenderer.send('overlay:interactive', interactive),
    onCursor: (cb) => subscribe<OverlayCursor>('overlay:cursor', cb),
    dragStart: () => ipcRenderer.send('overlay:dragStart'),
    dragEnd: () => ipcRenderer.send('overlay:dragEnd'),
    setEditing: (editing) => ipcRenderer.send('overlay:editing', editing),
    saveNote: (text) => ipcRenderer.invoke('overlay:saveNote', text),
    toggle: () => ipcRenderer.invoke('overlay:toggle'),
    zoom: (delta) => ipcRenderer.invoke('overlay:zoom', delta),
    saveProfile: () => ipcRenderer.invoke('overlay:saveProfile'),
    removeProfile: (key) => ipcRenderer.invoke('overlay:removeProfile', key),
    getGameStatus: () => ipcRenderer.invoke('game:getStatus'),
    onGameStatus: (cb) => subscribe<GameStatus>('game:status', cb),
    onMatchEnded: (cb) => subscribe<MatchRecord>('game:ended', cb),
  },
  match: {
    getDetail: (rec) => ipcRenderer.invoke('match:getDetail', rec),
    openReplay: (gameId, second) => ipcRenderer.invoke('match:openReplay', gameId, second),
    onReplay: (cb) => subscribe<ReplayStatus>('match:replay', cb),
    replayApiEnabled: () => ipcRenderer.invoke('match:replayApiEnabled'),
    enableReplayApi: () => ipcRenderer.invoke('match:enableReplayApi'),
  },
  stats: {
    getPoolReference: () => ipcRenderer.invoke('stats:getPoolReference'),
  },
  champ: {
    getPage: (key, lane) => ipcRenderer.invoke('champ:getPage', key, lane),
    getIndex: () => ipcRenderer.invoke('champ:getIndex'),
    importFavorite: (key) => ipcRenderer.invoke('champ:importFavorite', key),
  },
  system: {
    getStatus: () => ipcRenderer.invoke('system:getStatus'),
    onStatus: (cb) => subscribe<SystemStatus>('system:status', cb),
    enableAdmin: () => ipcRenderer.invoke('system:enableAdmin'),
  },
  updates: {
    getStatus: () => ipcRenderer.invoke('updates:getStatus'),
    onStatus: (cb) => subscribe<UpdateStatus>('updates:status', cb),
    check: () => ipcRenderer.invoke('updates:check'),
    restart: () => ipcRenderer.invoke('updates:restart'),
  },
  data: {
    getPatchReport: () => ipcRenderer.invoke('data:getPatchReport'),
    getStatus: () => ipcRenderer.invoke('data:getStatus'),
    onStatus: (cb) => subscribe<DataStatus>('data:status', cb),
    getChampions: () => ipcRenderer.invoke('data:getChampions'),
    getStatic: () => ipcRenderer.invoke('data:getStatic'),
    refresh: () => ipcRenderer.invoke('data:refresh'),
  },
}

contextBridge.exposeInMainWorld('companion', api)
