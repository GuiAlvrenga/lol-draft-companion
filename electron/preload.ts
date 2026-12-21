import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { CompanionApi, DataStatus, DraftState, LcuStatus } from '../shared/types'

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
  },
  lcu: {
    getStatus: () => ipcRenderer.invoke('lcu:getStatus'),
    onStatus: (cb) => subscribe<LcuStatus>('lcu:status', cb),
    getPersonalStats: () => ipcRenderer.invoke('lcu:getPersonalStats'),
  },
  draft: {
    getState: () => ipcRenderer.invoke('draft:getState'),
    onState: (cb) => subscribe<DraftState | null>('draft:state', cb),
    setEnemyLane: (cellId, lane) => ipcRenderer.invoke('draft:setEnemyLane', cellId, lane),
    startDemo: () => ipcRenderer.invoke('draft:startDemo'),
    stopDemo: () => ipcRenderer.invoke('draft:stopDemo'),
  },
  stats: {
    getPoolReference: () => ipcRenderer.invoke('stats:getPoolReference'),
  },
  data: {
    getStatus: () => ipcRenderer.invoke('data:getStatus'),
    onStatus: (cb) => subscribe<DataStatus>('data:status', cb),
    getChampions: () => ipcRenderer.invoke('data:getChampions'),
    refresh: () => ipcRenderer.invoke('data:refresh'),
  },
}

contextBridge.exposeInMainWorld('companion', api)
