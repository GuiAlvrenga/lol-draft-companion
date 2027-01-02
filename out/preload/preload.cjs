let electron = require("electron");
// electron/preload.ts
function subscribe(channel, cb) {
	const listener = (_e, payload) => cb(payload);
	electron.ipcRenderer.on(channel, listener);
	return () => electron.ipcRenderer.removeListener(channel, listener);
}
electron.contextBridge.exposeInMainWorld("companion", {
	window: {
		minimize: () => electron.ipcRenderer.send("window:minimize"),
		toggleMaximize: () => electron.ipcRenderer.send("window:toggleMaximize"),
		close: () => electron.ipcRenderer.send("window:close")
	},
	store: {
		get: () => electron.ipcRenderer.invoke("store:get"),
		setPool: (pool) => electron.ipcRenderer.invoke("store:setPool", pool),
		setSettings: (patch) => electron.ipcRenderer.invoke("store:setSettings", patch),
		setNote: (key, text) => electron.ipcRenderer.invoke("store:setNote", key, text),
		clearHistory: () => electron.ipcRenderer.invoke("store:clearHistory"),
		setChampionNote: (key, text) => electron.ipcRenderer.invoke("store:setChampionNote", key, text),
		setMatchStacks: (at, stacks) => electron.ipcRenderer.invoke("store:setMatchStacks", at, stacks),
		setGoal: (goal) => electron.ipcRenderer.invoke("store:setGoal", goal),
		setMainAccount: (id) => electron.ipcRenderer.invoke("store:setMainAccount", id),
		onChange: (cb) => subscribe("store:changed", cb)
	},
	lcu: {
		getStatus: () => electron.ipcRenderer.invoke("lcu:getStatus"),
		onStatus: (cb) => subscribe("lcu:status", cb)
	},
	draft: {
		getState: () => electron.ipcRenderer.invoke("draft:getState"),
		onState: (cb) => subscribe("draft:state", cb),
		setEnemyLane: (cellId, lane) => electron.ipcRenderer.invoke("draft:setEnemyLane", cellId, lane),
		startDemo: () => electron.ipcRenderer.invoke("draft:startDemo"),
		stopDemo: () => electron.ipcRenderer.invoke("draft:stopDemo"),
		getBuilds: () => electron.ipcRenderer.invoke("builds:get"),
		onBuilds: (cb) => subscribe("builds:state", cb),
		selectPlayer: (index) => electron.ipcRenderer.invoke("builds:select", index),
		chooseRune: (index, keystone) => electron.ipcRenderer.invoke("builds:chooseRune", index, keystone),
		getSelectedPlayer: () => electron.ipcRenderer.invoke("builds:getSelected"),
		importBuild: () => electron.ipcRenderer.invoke("builds:import"),
		chooseStyle: (id, remember) => electron.ipcRenderer.invoke("builds:chooseStyle", id, remember),
		toggleFavorite: (index) => electron.ipcRenderer.invoke("builds:toggleFavorite", index)
	},
	overlay: {
		getState: () => electron.ipcRenderer.invoke("overlay:getState"),
		onState: (cb) => subscribe("overlay:state", cb),
		setCompact: (compact) => electron.ipcRenderer.invoke("overlay:setCompact", compact),
		cyclePlayer: (delta) => electron.ipcRenderer.invoke("overlay:cyclePlayer", delta),
		toggleSwap: (itemId) => electron.ipcRenderer.invoke("overlay:toggleSwap", itemId),
		hide: () => electron.ipcRenderer.invoke("overlay:hide"),
		setInteractive: (interactive) => electron.ipcRenderer.send("overlay:interactive", interactive),
		onCursor: (cb) => subscribe("overlay:cursor", cb),
		dragStart: () => electron.ipcRenderer.send("overlay:dragStart"),
		dragEnd: () => electron.ipcRenderer.send("overlay:dragEnd"),
		setEditing: (editing) => electron.ipcRenderer.send("overlay:editing", editing),
		saveNote: (text) => electron.ipcRenderer.invoke("overlay:saveNote", text),
		toggle: () => electron.ipcRenderer.invoke("overlay:toggle"),
		zoom: (delta) => electron.ipcRenderer.invoke("overlay:zoom", delta),
		saveProfile: () => electron.ipcRenderer.invoke("overlay:saveProfile"),
		removeProfile: (key) => electron.ipcRenderer.invoke("overlay:removeProfile", key),
		getGameStatus: () => electron.ipcRenderer.invoke("game:getStatus"),
		onGameStatus: (cb) => subscribe("game:status", cb),
		onMatchEnded: (cb) => subscribe("game:ended", cb)
	},
	match: {
		getDetail: (rec) => electron.ipcRenderer.invoke("match:getDetail", rec),
		openReplay: (gameId, second) => electron.ipcRenderer.invoke("match:openReplay", gameId, second),
		onReplay: (cb) => subscribe("match:replay", cb),
		replayApiEnabled: () => electron.ipcRenderer.invoke("match:replayApiEnabled"),
		enableReplayApi: () => electron.ipcRenderer.invoke("match:enableReplayApi")
	},
	stats: { getPoolReference: () => electron.ipcRenderer.invoke("stats:getPoolReference") },
	champ: {
		getPage: (key, lane) => electron.ipcRenderer.invoke("champ:getPage", key, lane),
		getIndex: () => electron.ipcRenderer.invoke("champ:getIndex"),
		importFavorite: (key) => electron.ipcRenderer.invoke("champ:importFavorite", key)
	},
	system: {
		getStatus: () => electron.ipcRenderer.invoke("system:getStatus"),
		onStatus: (cb) => subscribe("system:status", cb),
		enableAdmin: () => electron.ipcRenderer.invoke("system:enableAdmin")
	},
	updates: {
		getStatus: () => electron.ipcRenderer.invoke("updates:getStatus"),
		onStatus: (cb) => subscribe("updates:status", cb),
		check: () => electron.ipcRenderer.invoke("updates:check"),
		restart: () => electron.ipcRenderer.invoke("updates:restart")
	},
	data: {
		getPatchReport: () => electron.ipcRenderer.invoke("data:getPatchReport"),
		getStatus: () => electron.ipcRenderer.invoke("data:getStatus"),
		onStatus: (cb) => subscribe("data:status", cb),
		getChampions: () => electron.ipcRenderer.invoke("data:getChampions"),
		getStatic: () => electron.ipcRenderer.invoke("data:getStatic"),
		refresh: () => electron.ipcRenderer.invoke("data:refresh")
	}
});
