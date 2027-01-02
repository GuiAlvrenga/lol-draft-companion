import __shims_module__, { createRequire } from "node:module";
import { BrowserWindow, Menu, Tray, app, globalShortcut, ipcMain, nativeImage, net, protocol, screen, shell } from "electron";
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, normalize as normalize$1, sep } from "node:path";
import { createInterface } from "node:readline";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import https from "node:https";
import { createHash } from "node:crypto";
import.meta.filename;
import.meta.dirname;
__shims_module__.createRequire(import.meta.url);
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
// shared/types.ts
var LANES = [
	{
		id: "TOP",
		label: "Top"
	},
	{
		id: "JUNGLE",
		label: "JG"
	},
	{
		id: "MIDDLE",
		label: "Mid"
	},
	{
		id: "BOTTOM",
		label: "ADC"
	},
	{
		id: "UTILITY",
		label: "Sup"
	}
];
var CONDITIONS = [
	{
		id: "VS_FULL_AD",
		label: "Vs Full AD"
	},
	{
		id: "VS_FULL_AP",
		label: "Vs Full AP"
	},
	{
		id: "VS_AP_DIVE",
		label: "Vs AP / Dive"
	},
	{
		id: "VS_TANKS",
		label: "Vs Tanques"
	},
	{
		id: "VS_HEAL",
		label: "Vs Cura Alta"
	},
	{
		id: "TEAM_NEEDS_AP",
		label: "Time precisa de AP"
	},
	{
		id: "TEAM_NEEDS_AD",
		label: "Time precisa de AD"
	},
	{
		id: "TEAM_NEEDS_FRONTLINE",
		label: "Time precisa de Frontline"
	},
	{
		id: "TEAM_NEEDS_CC",
		label: "Time precisa de CC"
	}
];
var DEFAULT_OVERLAY_BLOCKS = {
	build: true,
	shopping: true,
	runes: true,
	skills: true,
	spike: true,
	note: true,
	lane: true,
	cs: true,
	radar: true,
	situational: true,
	teamGold: true,
	resists: true,
	objectives: true,
	lanePlan: true,
	timers: true,
	enemyAdc: true,
	botDuo: true,
	champGuide: true
};
var STATS_TIERS = [
	{
		id: "platinum_plus",
		label: "Platina+"
	},
	{
		id: "emerald_plus",
		label: "Esmeralda+"
	},
	{
		id: "diamond_plus",
		label: "Diamante+"
	},
	{
		id: "master_plus",
		label: "Mestre+"
	}
];
var DEFAULT_SETTINGS = {
	overlayShortcut: "Ctrl+X",
	overlayCycleShortcut: "Ctrl+Z",
	overlayModeShortcut: "Ctrl+B",
	overlayCompactFixed: false,
	autoAccept: true,
	autoAcceptDelayMs: 0,
	autoImportRunes: false,
	itemSetInShop: false,
	dataCacheTtlHours: 24,
	leagueInstallPath: "C:\\Riot Games\\League of Legends",
	statsTier: "emerald_plus",
	overlayAutoOpen: "compact",
	overlayScale: 1,
	overlayOpacity: .9,
	overlayGhost: false,
	overlayDeadMode: "always",
	overlayPhaseLayout: true,
	overlayItemAlerts: false,
	overlayAdaptBuild: true,
	overlayBlocks: DEFAULT_OVERLAY_BLOCKS,
	overlayPositions: {},
	csTarget: 7,
	stackTargets: {},
	flashKey: "D",
	startWithWindows: true,
	showOnLolOpen: true,
	closeToTray: true,
	adminPromptDismissed: false
};
/** Mapa do LoL -> modo do app (11 = Summoner's Rift, 12 = ARAM, 30 = Arena). */
function modeFromMap(mapId) {
	if (mapId === 11 || mapId === void 0 || mapId === null || mapId === 0) return "SR";
	if (mapId === 12) return "ARAM";
	if (mapId === 30) return "ARENA";
	return null;
}
/** Ordena os feitiços [D, F] para o Flash ficar na tecla escolhida. */
function orderSpells(spells, flashKey) {
	const [a, b] = spells;
	if (a === 4 && flashKey === "F") return [b, a];
	if (b === 4 && flashKey === "D") return [b, a];
	return [a, b];
}
// shared/personal.ts
/** Junta as partidas registradas pelo app com as importadas do cliente, sem repetir (a do app tem mais dados). */
function mergeMatches(history, imported) {
	const same = (h, i) => h.championKey === i.championKey && Math.abs(h.at - i.at) < 6e5;
	const extra = imported.filter((i) => !history.some((h) => same(h, i)));
	return [...history.map((h) => {
		const i = imported.find((x) => same(h, x));
		return i ? {
			...h,
			account: h.account ?? i.account,
			gameId: h.gameId ?? i.gameId,
			win: h.win ?? i.win,
			gold: h.gold ?? i.gold,
			damage: i.damage,
			damageShare: i.damageShare,
			killShare: i.killShare,
			vision: i.vision
		} : h;
	}), ...extra].sort((a, b) => b.at - a.at);
}
function avg$1(list, f) {
	const v = list.map(f).filter((x) => typeof x === "number" && Number.isFinite(x));
	return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
}
/** O seu desempenho contra cada campeão na rota (nada sobre os jogadores, só o campeão). */
function personalVs$1(matches) {
	const by = /* @__PURE__ */ new Map();
	for (const m of matches) {
		if (!m.enemyKey || m.win === null || (m.mode ?? "SR") !== "SR") continue;
		by.set(m.enemyKey, [...by.get(m.enemyKey) ?? [], m]);
	}
	const out = {};
	for (const [enemyKey, list] of by) {
		const wins = list.filter((m) => m.win).length;
		out[enemyKey] = {
			enemyKey,
			games: list.length,
			wins,
			deaths10: avg$1(list, (m) => m.deaths10),
			goldDiff10: avg$1(list, (m) => m.goldDiff10),
			cs10: avg$1(list, (m) => m.cs10),
			winBuild: list.find((m) => m.win && m.buildLabel)?.buildLabel ?? null,
			hard: list.length >= 3 && wins / list.length <= .4
		};
	}
	return out;
}
// shared/rank.ts
/**
* Escada de PDL: cada divisão vale 100 PDL e cada elo, 400. Do Mestre para cima
* não existe divisão e o PDL é contínuo. Assim dá para somar ganhos e perdas
* mesmo quando você sobe ou cai de divisão.
*/
var TIERS = [
	"IRON",
	"BRONZE",
	"SILVER",
	"GOLD",
	"PLATINUM",
	"EMERALD",
	"DIAMOND"
];
var APEX = [
	"MASTER",
	"GRANDMASTER",
	"CHALLENGER"
];
var DIVISIONS = {
	IV: 0,
	III: 1,
	II: 2,
	I: 3
};
function ladderValue(s) {
	if (!s) return null;
	const tier = s.tier?.toUpperCase();
	if (APEX.includes(tier)) return TIERS.length * 400 + s.lp;
	const t = TIERS.indexOf(tier);
	const d = DIVISIONS[s.division?.toUpperCase()];
	if (t < 0 || d === void 0) return null;
	return t * 400 + d * 100 + s.lp;
}
function lpDelta(before, after) {
	const a = ladderValue(before);
	const b = ladderValue(after);
	return a === null || b === null ? null : b - a;
}
// electron/icons.ts
var TRAY_ICON_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAHoklEQVR4nLVXa2xU1xH+Zs69d9+2MWCCbUgDNKI8WiFQY/OoRaTSJCVSKF1LbdqmUuI6UZUS+vwR2mWltiJqIWqVqHFIpEap2sorVSGKUJtQsBteDpDETUxogdaGIrB5rdf7vPeeM/2xfmNqKpFPOn/27pnvm5kzZ+YA00AEdCDRZE3+/XjbSvvD3Q3VH7Y3VP9z732Byd8PJJosEdB09v/nH9rb46q5OaWHCcOww+uMYIM2skKM1AGoAgggGQLooq3k7xZbb6XT6Fi/tTM92cb/JWBk44Fnm6oqqsxTWssjjq0+EQ4yeHiXMVI2wgQCYAQougZFV19kpj+6RW/n6ieOXpBEgpFMCgEyrQABCAkQJWG6XlobV0y/CAbUnQSBMWL60545e6FE5wdcSuc0iQAVYSX1NbYsrA1IbbVNSrECCMWSvuJr+ck9LQd/A5TTSTRRBN1IniBKJs07L6/bEbD5R4CAIP77Zwq853Ca3z2dx0Dag+cLRMasWIowq8LCpxeEsbGxUho/FdFEZCnFKLn+bwN911qXJU+6k0XQePKORJNan+z0u3av+X0s4nzF931/YNDn51+7zPtOZOD6gnCAYVtjIR/dLwJPC4quQDGwemkUT26qkQVzHc2srHzR359l9cXLkRovHk+ZERFjAtrjippT+siLa56pijo/dH3tffCvgr39lQvo7XdRFVXwdTnHAMAEBB2emE8CmAgCQSZnMLNCYdvXarFuedSzLGUP5tw/NLYc+uoI16iAkQPX9eKaTcGg9Scm8brP5q3vPHeeXE8QCTKKnkHtTAd1s+zyYSsZnDpfnOr8AgCUIriugacFO1rqce+KmEfEdibrPdXYeuhXI5w0Uqtdv/5sTML2qXBA3XF50JPWXee4/5qHUKDs5fWsjycfqsG3H6pBwRX0XizikWd6byoAAJgBzxcEbMYLW+fLotqgKZSM55NevPrRI+ewPUHcsb1JEUFMyNlaEbbnEkQ//9pl7usvIRxk6JFSQ9lYvmSQLxkU3Rsq6gYYAzgWI5PT2JUaIM83Eg1bQTYqSQTB0pPE65Od+vDOhpCItBBE3jtT4H0nMqiKKPh6Ikk5x+VF095xZWgjiIUVjp3KoaM7qyAiAJq7nmu6g5pTmgEIR3ldJGjVaSPy+uE0lzwDulWGW4BAwAzsOZQm1ze6ImKFEPA2AgADgAbuDwdZ+tOeOXE6j1CAYWT6EN8qjAFCAcbJvgL+fakExyLxDe4fFSCCFUygsxdKNHDdg60It5EfAKCYkMkbfNRbZAAEwTJpjys+3rbSBlAnApwf8MjXuK3hHw8RQd+AS8YIBKj52/VLNeyyHQNQKSJI53yS2+36OBAB6ayGbwREFGEy1awcTRi+Cz5G7lGMcJAIOQ7AV9PXs8TIEBEqwko+rvCPkFdEGIoJBpQX1xrkB7acKYngIhFQP9sRxcCtpkExTbn4Jj4QEeYNcxDhsiXZfmv4wwciWL2wzpGZlRayeQ1WU40PYzAGSGf9Kb10bEIowBNSaky5pyyeHxQQgYBTq1pPeMOznvlLwTWP11Y79JkFYex7N4OKMEPfJBJaC6qiCo8/OHuiKCl3yFPnCujsziLglMuZGcgXDZbdFcaiuoD4voCAtwDAAgBV1PuH4F+dEbWqH2yoNPvfz/AUvMMeETwtqIwotE4SoI2gKmKjvfMa3jw+hFCg7ASD4PmCjQ2VEnKUSud8D8bfAwB8INFkNWx5J8NMrwqIGpZEzJqlUQzmfCg1MZmWIgSd8rItQsGViaskKLgGnm9GewUzkC1qLL0rhC+simkQkRjZ2/hEV297e1xZHeg0IqCjLzk7snn3m6EgV2z5Uo3p6S1wvmhg22NhvJ71cfpCCZm8DzVFtWgRXBvSuDLojzYsrcvCv7t5joQCinJFbRThaQEohUkDydHda78VDVltgPE6u4fsH7T9B7ZFcKyxtnyrYC4f1ExO48dfn4vNn5sxMpD8vLH10NOjA8lofkdGsra1r1TG7G/4vvY6uofsn/7uIjI5jVi43Emn0zEyluWKGpYifC8+B5vWzvCY2c4W9F/veeztz6dScW5uThkAMvbiiadMe3tcxXp6WrLzq+dFQ/b6e1fEvPrZjrUrdYmO/SMHpnJ5qZsUujaCQsnA18CSO4PY+uU5surusC9gu1DSPQZeMwD09KQEmDSUAuW5HQQc2dkQtGdYu0OO9bCvDbQ2fkd3Vu05lKaT5wrI5DRExpqWiAAERIMKn6wPYGNDlWxYGTPBgGLbYiq65s3M1dzD679/4koiAU4mYUYjNtmL8XP7sZfXbiWiZDCgYiSCkmd076USPuorUt+AS+mshgCoCDPmzXZk8fygLKoLSCigLIBQKGlPRH75xrmD25JJGEmAaRw5MHwPTMqhiICwPUH0aPLZg22rXxfINtG0ORJWseULIli+MAKjBf7wgShfwSBQud6H8n5JMb9RMvSzNY+9/d7w4HsD+ZQRGI/xD8vuV5vqtWfu8wUbtJblRlADSKz8NkUOoKtK4aSteJ/47t6VLUfPTLYxFaZtfYkEePvSONE4I3Kgyerpxays0dUOAFLOYKTGuXL3A38ujRcf71kilEze4PV4/Bd6iPHvlY20iwAAAABJRU5ErkJggg==";
var APP_ICON_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAAJJklEQVR4nO3d25UdRRIF0GDWuIIPfGABfmAEFmAEfmABH/iAMczP1FKrpdt9H/mIyNjbgNatrDynIuuqpQgAAAAAAAAA4BQ/7P4AzPH3Hz//O/pn/vTrX/bLYdzQomYE/FUKoh43LLmMQX+UYsjLjUnmhMB/RiHk4UZs1iHwn1EI+1j4DYT+NmWwlsVeROgfpwzms8ATCf04ymAOizqY0M+nDMaxkIMI/nqK4HUW8AVCn4cyeI5Fe4Lg56UIHmOxHiD4dSiC+1ikOwh+XYrgYxbnA4J/DkXwff/Z/QGyEv6zuJ/fpxXfsVHOZxr4wkL8n+D3owgUgODTughavwMQfiJ674OWzdfhhv/y2z/Df+afv/84/Gdm020aaHWxEWeFf0bIn3VSOXQqgTYXGlE7/JnCfq/KpdClBFpcZMXgVwz8ZyoWwulFcPTFRdQK/4mhv6VSGZxcAsdeWESN8HcK/S0VyuDUEjjyorIHX+hvy14GpxXBURcTkTf8Qv+4rGVwUgkccyEROcMv+K/LWASnlMARFxGRL/yCP162IjihBMpfQESu8Av+fJmKoHoJlP7wgt+bInhdyQ8dkSf8gr9fliKoWALlPnBEjvALfj4ZiqBaCZT6sBH7wy/4+e0ugkolUOrfAxB+7rH7Pu3ep48o01Q7F3X3huJ5O6eBCpNAiQlA+HnWzvtXYRJI31C7FlHwz7NrGsg8CaSeAISfkXbd18yTQOoC2EH4z+b+fi3taLK6NW2MflYfCTIeBVJOAMLPCqvve8ajQLoCEH5W6l4CqQpA+NmhcwmkOZOsXBTB55aV7wUyvBNINQGsIPx8pNv+SFEAq57+3W4uz1m1TzIcBbYXgPCTUZcS2FoAwk9mHUpg+wQwm/DzitP3z7YCWNF6p9881lixj3ZNAVsKQPip5tQSWF4Awk9VJ5bAf1f+Yaz9iyaKkM8snQA8/anutClgWQEIP6c4qQSO+RpQ+FnplP22pABmt9kpN4NaZu+7FVPAMRMA8LjpBeDpz8mqTwGlJwDhJ4PK+3BqAcxsr8qLznlm7seZOZpWALt/zRFOMitPJY8Anv5kVHFfTikAoz9dVTsKlJwAgDGGF4CnP91VmgLKTADCTyVV9uvQAvDmH+YbmbMSE0CVNoW3KuzbYQXg6Q/rjMpb+gmgQovCLdn3b/oCAOYZUgCzxv/s7Qn3mLWPR+TOBACNvVwAnv7wuaxTgAkAGktZAJ7+nCjjvn6pAHz3D/u9ksN0E0DGloRRsu3vdAUArPN0AcwY/7O1I8wwY58/m0cTADSmAKCxpwrA+A+vyXIMMAFAYwoAGnu4AIz/MEaGY4AJABpTANDY9gIw/tPZ7v3/UAH45R/I75Gcbp8AgH22FsDu8Qcy2JkDEwA0dncBOP9DHffm1QQAjW0rAOd/+GJXHkwA0JgCgMYUADR2VwH4BgDquSe3WyYALwDhWzty4QgAjSkAaEwBQGMKABpTANCYAoDGPi2A0X8HwFeAcNvofHyWXxMANKYAoDEFAI0pAGhMAUBjCgAaUwDQmAKAxhQANKYAoDEFAI0pAGhMAUBjCgAaUwDQmAKAxhQANKYAoDEFAI0pAGjs0wL46de/fhj5B/75+48jfxwcZXQ+PsuvCQAaUwDQmAKAxhQANKYAoDEFAI1tKQBfBcK3duTirgIY/XcBgPnuya0jADSmAKAxBQCNbSsALwLhi115MAFAY3cXgG8CoI5782oCgMa2FoD3ALA3ByYAaOyhAvAeAPJ7JKfbJwDHADrbvf+3FwCwjwKAxh4ugBnvAXaPQbDDjH3/aD5NANCYAoDGnh7n//7j539HfpCIiF9++2f0j0zHced1J+yTDON/hAkAWlMA0NjTBeDbAHhOlvE/wgQAraUrAFMAJ8u2v18qAL8cBPu9ksN0E0BEvpaEETLu65QFAKzxcgHMOgZkbEt41qz9/Gr+TADQ2JACMAXAbVmf/hEmAGgtfQGYAqgs+/4dVgD+TgCsMypv6SeAiPwtCt9TYd8OLQBTAMw3MmclJoCIGm0Klyr7dXgBzJwCqiwqvc3cp6PzVWYCAMabUgCmALqq9PSPKDoBKAEyqrgvpxWAbwRgnFl5mjoBOArQRbXR/1LyCHBRAmRQeR9OL4DZR4HKi099s/ff7PyUngCA1yx7UTfjvxJ764T/Lopaqj/9Iw6aABwFWOmU/basAFa02Sk3hdxW7LNVX6MvnQCUANWdFP6Ig44AwOOWF4ApgKpOe/pHbJoAlADVnBj+iI1HACVAFaeGP6LBOwAlwCtO3z9bC2BV651+E5lj1b7Z+Zuz2ycAJUBGHcIfkaAAIpQAuXQJf0SSAlhJCfCRbvtjewO9NfsXht7zC0RcVgc/w9M/ItkEsHpRurU939c1/BHJCiBCCbBW5/BHJCyACCXAGt3DH5HsHcB7q98JRHgv0MGOws8Y/oikE8BOpoGzub9fS10Au1rTJjnTrvua9ekfkfwIcNlxFLg4EtS3s9Azhz8i+QRw2bmIpoHahP9j6T/gWzsngQjTQCW7i7tC+COKTACX3Yu6e1Nxn933afc+fUSZD/rW7kkgwjSQ0e7gR9QKf0TRAojIUQIRiiCDDMGPqBf+iMIFEJGnBCIUwQ5Zgh9RM/wRxQvgogh6EfxxSn/4tzKVQIQimCFT8CPqhz/ioAKIyFcCEYpghGzBjzgj/BGHFUBEzhKIUATPyBj8iHPCH3FgAUTkLYGLMrgta+gvJ4U/4tACuGQvgghlEJE/9BHnBf9y5EW9VaEELp3KoELoL6eGP6JBAUTUKoHLiWVQKfSXk8Mf0aQALhWL4FKxECoG/nJ68C8tLvKtyiXwXqZSqBz297qEP6JhAUScVQK3zCiHk0J+S6fwRzQtgEuHIuA+3YJ/KfXvAYzW9abztc77oO2Fv2ca6Kdz8C/tF+A9RXA+wf/CQtygCM4j+N9q/Q7gIzbLWdzP77ModzAN1CX4H7M4D1AEdQj+fSzSExRBXoL/GIv1AkWQh+A/x6INogzWE/rXWcDBFMF8gj+OhZxIGYwj9HNY1EWUweOEfj4LvIEyuE3o17LYmykDod/JwifToRAEPg83IrkTCkHg83JjispYDIJejxt2qBkFIeAAAAAAAAAA6f0PY/edt1w+av4AAAAASUVORK5CYII=";
// electron/services/keyWatcher.ts
/**
* Segundo caminho para o atalho do overlay no Windows.
*
* Com o jogo em foco, o LoL bloqueia os atalhos globais do Windows
* (RegisterHotKey, que é o que o Electron usa), mesmo com o app como
* administrador. Aqui o estado das teclas é lido direto (GetAsyncKeyState),
* que o jogo não bloqueia.
*
* Sem DLL nem .exe novo (o Controle Inteligente de Aplicativos bloquearia):
* quem lê as teclas é o PowerShell do próprio Windows, assinado pela
* Microsoft, com a função do Windows declarada em memória (Reflection.Emit,
* sem compilar arquivo no disco). Ele só fica rodando durante a partida.
*/
var VK = {
	SPACE: 32,
	TAB: 9,
	ENTER: 13,
	RETURN: 13,
	ESC: 27,
	ESCAPE: 27,
	BACKSPACE: 8,
	INSERT: 45,
	DELETE: 46,
	HOME: 36,
	END: 35,
	PAGEUP: 33,
	PAGEDOWN: 34,
	UP: 38,
	DOWN: 40,
	LEFT: 37,
	RIGHT: 39,
	PLUS: 187,
	"=": 187,
	MINUS: 189,
	"-": 189,
	",": 188,
	".": 190,
	"/": 191,
	";": 186,
	"'": 222,
	"[": 219,
	"]": 221,
	"\\": 220,
	"`": 192
};
var MOD = {
	CTRL: 17,
	CONTROL: 17,
	COMMANDORCONTROL: 17,
	CMDORCTRL: 17,
	SHIFT: 16,
	ALT: 18,
	OPTION: 18,
	ALTGR: 18,
	SUPER: 91,
	META: 91,
	CMD: 91,
	COMMAND: 91
};
/** "Ctrl+Shift+X" -> teclas virtuais do Windows. null se não der para ler. */
function parseAccelerator(accel) {
	const parts = accel.split("+").map((p) => p.trim()).filter(Boolean);
	if (!parts.length) return null;
	const mods = [];
	let key = null;
	for (const raw of parts) {
		const p = raw.toUpperCase();
		if (MOD[p] !== void 0) {
			if (!mods.includes(MOD[p])) mods.push(MOD[p]);
			continue;
		}
		if (key !== null) return null;
		if (/^[A-Z0-9]$/.test(p)) key = p.charCodeAt(0);
		else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(p)) key = 111 + Number(p.slice(1));
		else if (/^NUM([0-9])$/.test(p)) key = 96 + Number(p.slice(3));
		else if (VK[p] !== void 0) key = VK[p];
		else return null;
	}
	return key === null ? null : {
		mods,
		key
	};
}
/** Script do PowerShell que avisa "hit <id>" a cada aperto de um dos atalhos. */
function watcherScript(bindings, parentPid) {
	return [
		"$ErrorActionPreference = 'Stop'",
		"[Console]::Out.WriteLine('mode ' + $ExecutionContext.SessionState.LanguageMode)",
		"$name = New-Object System.Reflection.AssemblyName(\"DcKeys\")",
		"$asm = [System.Reflection.Emit.AssemblyBuilder]::DefineDynamicAssembly($name, [System.Reflection.Emit.AssemblyBuilderAccess]::Run)",
		"$mod = $asm.DefineDynamicModule(\"DcKeys\")",
		"$tb = $mod.DefineType(\"DcKeys.U\", [System.Reflection.TypeAttributes]\"Public, Class\")",
		"$m = $tb.DefinePInvokeMethod(\"GetAsyncKeyState\", \"user32.dll\", [System.Reflection.MethodAttributes]\"Public, Static, PinvokeImpl\", [System.Reflection.CallingConventions]::Standard, [Int16], [Type[]]@([Int32]), [System.Runtime.InteropServices.CallingConvention]::Winapi, [System.Runtime.InteropServices.CharSet]::Auto)",
		"$m.SetImplementationFlags([System.Reflection.MethodImplAttributes]::PreserveSig)",
		"$u = $tb.CreateType()",
		`$binds = @(${bindings.filter((b) => /^[a-z0-9]+$/i.test(b.id)).map((b) => `@{ id = '${b.id}'; key = ${Math.trunc(b.key)}; mods = @(${b.mods.map((m) => Math.trunc(m)).join(",")}); was = $false }`).join(", ")})`,
		`$parent = ${parentPid}`,
		"[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()",
		"$n = 0",
		"while ($true) {",
		"  foreach ($b in $binds) {",
		"    $down = ($u::GetAsyncKeyState($b.key) -band 0x8000) -ne 0",
		"    if ($down -and -not $b.was) {",
		"      $ok = $true",
		"      foreach ($v in $b.mods) { if (($u::GetAsyncKeyState($v) -band 0x8000) -eq 0) { $ok = $false } }",
		"      if ($ok) { [Console]::Out.WriteLine('hit ' + $b.id); [Console]::Out.Flush() }",
		"    }",
		"    $b.was = $down",
		"  }",
		"  Start-Sleep -Milliseconds 25",
		"  $n++",
		"  if ($n -ge 80) { $n = 0; if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { exit 0 } }",
		"}"
	].join("\n");
}
function encodePowerShell(script) {
	return Buffer.from(script, "utf16le").toString("base64");
}
var KeyWatcher = class {
	onHit;
	log;
	spawner;
	platform;
	child = null;
	/** Atalhos do processo atual (chave estável para não reabrir à toa). */
	sig = null;
	restarts = 0;
	/** Atalhos que devem estar ativos (null = parado de propósito). */
	wanted = null;
	constructor(onHit, log = () => {}, spawner = (file, args) => spawn(file, args, {
		windowsHide: true,
		stdio: [
			"ignore",
			"pipe",
			"pipe"
		]
	}), platform = process.platform) {
		this.onHit = onHit;
		this.log = log;
		this.spawner = spawner;
		this.platform = platform;
	}
	get running() {
		return this.child !== null;
	}
	/** Começa a ler as teclas dos atalhos dados (id -> atalho no formato do Electron). */
	start(bindings) {
		if (this.platform !== "win32") return;
		const list = bindings.filter((b) => b.accel);
		const sig = JSON.stringify(list);
		if (this.child && this.sig === sig) return;
		this.stop();
		if (!list.length) return;
		this.wanted = list;
		this.spawnWatcher(list);
	}
	spawnWatcher(list) {
		const parsed = [];
		for (const b of list) {
			const p = parseAccelerator(b.accel);
			if (p) parsed.push({
				id: b.id,
				...p
			});
			else this.log(`leitor de teclas: não entendi o atalho "${b.accel}"`);
		}
		if (!parsed.length) return;
		const sig = JSON.stringify(list);
		this.sig = sig;
		const label = list.map((b) => b.accel).join(", ");
		const script = watcherScript(parsed, process.pid);
		let child;
		try {
			child = this.spawner("powershell.exe", [
				"-NoProfile",
				"-NonInteractive",
				"-ExecutionPolicy",
				"Bypass",
				"-WindowStyle",
				"Hidden",
				"-EncodedCommand",
				encodePowerShell(script)
			]);
		} catch (e) {
			this.log(`leitor de teclas não abriu: ${e.message}`);
			return;
		}
		this.child = child;
		if (child.stdout) createInterface({ input: child.stdout }).on("line", (line) => {
			const l = line.trim();
			if (l === "hit") this.onHit(list[0].id);
			else if (l.startsWith("hit ")) this.onHit(l.slice(4));
			else if (l === "ready") {
				this.restarts = 0;
				this.log(`leitor de teclas pronto (${label})`);
			} else if (l.startsWith("mode ")) this.log(`leitor de teclas: PowerShell em ${l.slice(5)}`);
		});
		if (child.stderr) createInterface({ input: child.stderr }).on("line", (line) => {
			if (line.trim()) this.log(`leitor de teclas (erro): ${line.trim().slice(0, 300)}`);
		});
		child.on("error", (e) => this.log(`leitor de teclas: ${e.message}`));
		child.on("exit", (code) => {
			if (this.child !== child) return;
			this.child = null;
			this.log(`leitor de teclas saiu (código ${code})`);
			this.sig = null;
			if (this.wanted && JSON.stringify(this.wanted) === sig && this.restarts < 3) {
				this.restarts++;
				setTimeout(() => {
					if (this.wanted && JSON.stringify(this.wanted) === sig && !this.child) this.spawnWatcher(this.wanted);
				}, 2e3);
			}
		});
	}
	stop() {
		const c = this.child;
		this.child = null;
		this.sig = null;
		this.wanted = null;
		this.restarts = 0;
		if (c && !c.killed) try {
			c.kill();
		} catch {}
	}
};
// electron/overlayWindow.ts
var FULL = {
	width: 980,
	height: 640
};
var COMPACT = {
	width: 600,
	height: 64
};
var OverlayWindow = class {
	getSettings;
	getProfilePositions;
	savePosition;
	onModeChange;
	log;
	onCycleBuild;
	win = null;
	mode = "hidden";
	shortcuts = [];
	inGame = false;
	dead = false;
	champion = null;
	moveTimer = null;
	dragging = false;
	dragTimer = null;
	applying = false;
	topTimer = null;
	cursorTimer = null;
	/** A janela está pegando o mouse agora (senão, ele passa para o jogo). */
	catching = false;
	cursorInside = false;
	/** false quando outro programa já usa o atalho (o Windows não deixa registrar). */
	shortcutOk = true;
	/** Lê as teclas direto (o LoL bloqueia o atalho global com o jogo em foco). */
	keys = new KeyWatcher((id) => this.onShortcut(id, "teclado"), (m) => this.log(m));
	lastShortcutAt = {};
	constructor(getSettings, getProfilePositions, savePosition, onModeChange, log = () => {}, onCycleBuild = () => {}) {
		this.getSettings = getSettings;
		this.getProfilePositions = getProfilePositions;
		this.savePosition = savePosition;
		this.onModeChange = onModeChange;
		this.log = log;
		this.onCycleBuild = onCycleBuild;
	}
	getMode() {
		return this.mode;
	}
	/** Partida começou/terminou (Live Client Data API). */
	setInGame(inGame) {
		if (inGame === this.inGame) return;
		this.inGame = inGame;
		if (inGame) {
			this.registerShortcut();
			const s = this.getSettings();
			const auto = s.overlayAutoOpen !== "off" ? s.overlayAutoOpen : s.overlayCompactFixed ? "compact" : "hidden";
			this.setMode(auto);
		} else {
			this.unregisterShortcut();
			this.dead = false;
			this.setMode("hidden");
		}
	}
	/** Campeão atual (para usar a posição do perfil dele). */
	setChampion(key) {
		if (key === this.champion) return;
		this.champion = key;
		if (this.mode !== "hidden") this.apply();
	}
	/** Você morreu/reviveu: aplica "esconder quando morto" / "só quando morto". */
	setDead(dead) {
		if (dead === this.dead) return;
		this.dead = dead;
		this.apply();
	}
	/** Atalho global: mostra o painel completo ou volta para o modo de partida. */
	toggle() {
		if (this.mode === "full") {
			const s = this.getSettings();
			this.setMode(s.overlayAutoOpen === "compact" || s.overlayCompactFixed ? "compact" : "hidden");
		} else this.setMode("full");
	}
	/** Atalho "faixa/painel": alterna entre a faixa fina e o painel completo. */
	toggleCompact() {
		this.setMode(this.mode === "compact" ? "full" : "compact");
	}
	setMode(mode) {
		this.mode = mode;
		this.apply();
		this.onModeChange(mode);
	}
	/** Configurações mudaram (tamanho, fantasma, modo morto). */
	refreshSettings() {
		if (this.mode !== "hidden" && !this.dragging) this.apply();
	}
	visible() {
		if (this.mode === "hidden") return false;
		const dm = this.getSettings().overlayDeadMode;
		if (dm === "hideWhenDead" && this.dead) return false;
		if (dm === "onlyWhenDead" && !this.dead) return false;
		return true;
	}
	positionFor(mode) {
		const saved = (this.champion ? this.getProfilePositions(this.champion)?.[mode] : null) ?? this.getSettings().overlayPositions[mode];
		const onScreen = (p) => screen.getAllDisplays().some((d) => p.x >= d.bounds.x - 50 && p.x < d.bounds.x + d.bounds.width - 50 && p.y >= d.bounds.y - 20 && p.y < d.bounds.y + d.bounds.height - 40);
		if (saved && onScreen(saved)) return saved;
		const area = screen.getPrimaryDisplay().bounds;
		return {
			x: area.x + 12,
			y: area.y + 12
		};
	}
	guideExtra = 0;
	/** Espaço extra na faixa para a evolução da Kai'Sa / meta de acúmulos (só nesses campeões). */
	setGuideExtra(px) {
		if (px === this.guideExtra) return;
		this.guideExtra = px;
		if (this.win && this.visible() && !this.dragging) this.apply();
	}
	apply() {
		this.keepOnTop(false);
		this.watchCursor(false);
		if (!this.visible()) {
			this.win?.hide();
			return;
		}
		const mode = this.mode;
		const win = this.ensure();
		const scale = this.getSettings().overlayScale;
		const blocks = this.getSettings().overlayBlocks;
		const extra = (blocks?.enemyAdc === false ? 0 : 210) + (blocks?.champGuide === false ? 0 : this.guideExtra);
		const base = mode === "full" ? FULL : {
			...COMPACT,
			width: COMPACT.width + extra
		};
		const size = {
			width: Math.round(base.width * scale),
			height: Math.round(base.height * scale)
		};
		const pos = this.positionFor(mode);
		this.applying = true;
		win.setBounds({
			...pos,
			...size
		});
		win.webContents.setZoomFactor(scale);
		setTimeout(() => this.applying = false, 300);
		this.setCatching(false);
		win.showInactive();
		win.setAlwaysOnTop(true, "screen-saver");
		win.moveTop();
		this.keepOnTop(true);
		this.watchCursor(true);
		this.log(`overlay ${mode} em ${JSON.stringify(win.getBounds())}`);
	}
	/**
	* O jogo, ao ganhar foco, pode passar na frente de janelas "sempre no topo".
	* Enquanto o overlay está visível, reafirma a posição no topo a cada segundo.
	*/
	keepOnTop(on) {
		if (this.topTimer) clearInterval(this.topTimer);
		this.topTimer = null;
		if (!on) return;
		this.topTimer = setInterval(() => {
			const w = this.win;
			if (!w || w.isDestroyed() || !w.isVisible()) return;
			w.setAlwaysOnTop(true, "screen-saver", 1);
			w.moveTop();
		}, 1e3);
	}
	/**
	* Diz ao painel onde está o cursor. Sem isso ele dependia só dos movimentos
	* que o Windows repassa: depois de abrir ou redimensionar o painel com o mouse
	* parado em cima, a janela seguia deixando a rodinha passar para o jogo.
	*/
	watchCursor(on) {
		if (this.cursorTimer) clearInterval(this.cursorTimer);
		this.cursorTimer = null;
		this.cursorInside = false;
		if (!on) return;
		this.cursorTimer = setInterval(() => {
			const w = this.win;
			if (!w || w.isDestroyed() || !w.isVisible() || this.dragging) return;
			const c = screen.getCursorScreenPoint();
			const b = w.getBounds();
			const inside = c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height;
			if (!inside && !this.cursorInside && !this.catching) return;
			this.cursorInside = inside;
			const zoom = w.webContents.getZoomFactor();
			w.webContents.send("overlay:cursor", {
				inside,
				x: (c.x - b.x) / zoom,
				y: (c.y - b.y) / zoom,
				catching: this.catching
			});
		}, 80);
	}
	setCatching(on) {
		this.catching = on;
		if (on) this.win?.setIgnoreMouseEvents(false);
		else this.win?.setIgnoreMouseEvents(true, { forward: true });
	}
	/**
	* Arrastar pela alça. A janela é transparente e deixa o clique passar para o
	* jogo; a região de arrasto do Windows ("app-region: drag") não funciona
	* direito assim. Então o main segue o cursor enquanto o botão está apertado.
	*/
	dragStart() {
		const win = this.win;
		if (!win || win.isDestroyed() || this.mode === "hidden") return;
		this.dragEnd(false);
		const start = screen.getCursorScreenPoint();
		const [wx, wy] = win.getPosition();
		this.dragging = true;
		this.setCatching(true);
		const began = Date.now();
		this.dragTimer = setInterval(() => {
			if (!this.win || this.win.isDestroyed()) return this.dragEnd(false);
			if (Date.now() - began > 2e4) return this.dragEnd();
			const c = screen.getCursorScreenPoint();
			const x = wx + c.x - start.x;
			const y = wy + c.y - start.y;
			const [cx, cy] = this.win.getPosition();
			if (cx !== x || cy !== y) this.win.setPosition(x, y);
		}, 12);
	}
	dragEnd(save = true) {
		if (this.dragTimer) clearInterval(this.dragTimer);
		this.dragTimer = null;
		if (!this.dragging) return;
		this.dragging = false;
		const win = this.win;
		if (!win || win.isDestroyed() || this.mode === "hidden" || !save) return;
		const [x, y] = win.getPosition();
		this.savePosition(this.champion, this.mode, {
			x,
			y
		});
		this.log(`overlay ${this.mode} arrastado para ${JSON.stringify({
			x,
			y
		})}`);
	}
	/** O mouse está sobre uma área clicável do painel (no modo fantasma, nada pega o clique). */
	setInteractive(interactive) {
		if (!this.win || this.dragging) return;
		const on = interactive && !this.getSettings().overlayGhost;
		if (on !== this.catching) this.setCatching(on);
	}
	/** Editar a nota precisa de teclado: ganha foco e devolve depois. */
	setEditing(editing) {
		if (!this.win) return;
		this.win.setFocusable(editing);
		if (editing) {
			this.setCatching(true);
			this.win.focus();
		} else this.win.blur();
	}
	/** O atalho mudou nas configurações. */
	updateShortcut() {
		if (!this.inGame) return;
		this.unregisterShortcut();
		this.registerShortcut();
	}
	destroy() {
		this.dragEnd(false);
		this.keepOnTop(false);
		this.watchCursor(false);
		this.unregisterShortcut();
		this.win?.destroy();
		this.win = null;
	}
	bindings() {
		const s = this.getSettings();
		const list = [
			{
				id: "toggle",
				accel: s.overlayShortcut
			},
			{
				id: "cycle",
				accel: s.overlayCycleShortcut
			},
			{
				id: "mode",
				accel: s.overlayModeShortcut
			}
		];
		const seen = /* @__PURE__ */ new Set();
		return list.filter((b) => {
			const k = b.accel?.trim().toLowerCase();
			if (!k || seen.has(k)) return false;
			seen.add(k);
			return true;
		});
	}
	registerShortcut() {
		const list = this.bindings();
		let mainOk = false;
		for (const b of list) {
			let ok = false;
			try {
				ok = globalShortcut.register(b.accel, () => this.onShortcut(b.id, "atalho do Windows"));
			} catch (e) {
				this.log(`atalho inválido "${b.accel}": ${e.message}`);
			}
			if (ok) this.shortcuts.push(b.accel);
			if (b.id === "toggle") mainOk = ok;
			this.log(ok ? `atalho ${b.accel} registrado (${b.id})` : `não consegui registrar o atalho ${b.accel} (outro programa usa?)`);
		}
		this.shortcutOk = mainOk;
		this.keys.start(list);
		if (!this.shortcutOk && this.keys.running) this.shortcutOk = true;
	}
	/** Os dois caminhos podem pegar o mesmo aperto: só vale um a cada 350 ms por atalho. */
	onShortcut(id, via) {
		const now = Date.now();
		if (now - (this.lastShortcutAt[id] ?? 0) < 350) return;
		this.lastShortcutAt[id] = now;
		this.log(`atalho pressionado (${id}, ${via})`);
		if (id === "cycle") {
			this.onCycleBuild();
			if (this.mode === "hidden") this.setMode("compact");
		} else if (id === "mode") this.toggleCompact();
		else this.toggle();
	}
	unregisterShortcut() {
		for (const a of this.shortcuts) globalShortcut.unregister(a);
		this.shortcuts = [];
		this.keys.stop();
	}
	ensure() {
		if (this.win && !this.win.isDestroyed()) return this.win;
		const win = new BrowserWindow({
			...FULL,
			show: false,
			frame: false,
			transparent: true,
			backgroundColor: "#00000000",
			resizable: false,
			movable: true,
			minimizable: false,
			maximizable: false,
			fullscreenable: false,
			skipTaskbar: true,
			focusable: false,
			hasShadow: false,
			alwaysOnTop: true,
			title: "LoL Draft Companion • Overlay",
			webPreferences: {
				preload: join(import.meta.dirname, "../preload/preload.cjs"),
				contextIsolation: true,
				sandbox: true,
				nodeIntegration: false
			}
		});
		win.setAlwaysOnTop(true, "screen-saver");
		win.setVisibleOnAllWorkspaces(true);
		win.webContents.on("will-navigate", (e) => e.preventDefault());
		win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
		win.on("moved", () => {
			if (this.applying || this.dragging || this.mode === "hidden") return;
			if (this.moveTimer) clearTimeout(this.moveTimer);
			this.moveTimer = setTimeout(() => {
				const b = win.getBounds();
				this.savePosition(this.champion, this.mode, {
					x: b.x,
					y: b.y
				});
			}, 400);
		});
		if (process.env.ELECTRON_RENDERER_URL) win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#overlay`);
		else win.loadFile(join(import.meta.dirname, "../renderer/index.html"), { hash: "overlay" });
		win.on("closed", () => this.win = null);
		this.win = win;
		return win;
	}
};
// shared/buildReasons.ts
var isPlayerBuild = (p) => Boolean(p.tier);
/** A Riot proíbe mostrar taxa de vitória de itens da Arena. */
var isArenaBuild = (p) => p.region === "Arena";
/** A "Mais popular" dos Monos e os estilos juntam os itens mais usados: não existe ordem de compra. */
var hasItemOrder = (p) => p.id !== "popular" && p.kind !== "Estilo" && !isArenaBuild(p);
// electron/services/championTraits.ts
var CURATED = Object.fromEntries(`
Aatrox AD 2 1 1 heal,dive
Ahri AP 0 2 1 pick
Akali AP 0 0 1 dive
Akshan AD 0 0 1 -
Alistar AP 3 3 1 engage
Ambessa AD 1 1 1 dive
Amumu AP 3 3 1 engage
Anivia AP 0 2 2 -
Annie AP 0 2 1 engage
Aphelios AD 0 1 3 -
Ashe AD 0 2 1 engage,pick
AurelionSol AP 0 1 3 -
Aurora AP 0 2 1 -
Azir AP 0 2 3 -
Bard AP 0 2 1 pick
Belveth AD 1 1 2 dive
Blitzcrank AP 2 3 0 pick,engage
Brand AP 0 1 1 poke
Braum AP 3 2 1 -
Briar AD 1 1 0 dive,heal
Caitlyn AD 0 1 1 poke
Camille AD 1 2 2 dive,pick
Cassiopeia AP 0 2 2 -
Chogath AP 3 2 2 -
Corki MX 0 0 2 poke
Darius AD 2 1 1 -
Diana AP 1 2 1 dive,engage
DrMundo AD 3 0 2 heal
Draven AD 0 1 0 -
Ekko AP 0 1 1 dive
Elise AP 0 1 0 dive,pick
Evelynn AP 0 1 1 pick
Ezreal AD 0 0 1 poke
Fiddlesticks AP 0 2 1 engage
Fiora AD 1 1 2 heal
Fizz AP 0 1 1 dive
Galio AP 3 3 1 engage
Gangplank AD 0 1 2 -
Garen AD 2 1 1 -
Gnar AD 2 2 1 engage
Gragas AP 2 2 1 engage
Graves AD 1 0 1 -
Gwen AP 1 0 2 heal
Hecarim AD 2 2 1 dive,engage
Heimerdinger AP 0 1 1 poke
Hwei AP 0 2 2 poke
Illaoi AD 2 1 1 heal
Irelia AD 1 1 1 dive
Ivern AP 0 1 1 -
Janna AP 0 2 1 -
JarvanIV AD 2 2 0 engage,dive
Jax MX 2 1 2 dive
Jayce AD 0 1 0 poke
Jhin AD 0 1 1 pick,poke
Jinx AD 0 1 3 -
KSante AD 3 2 1 engage
Kaisa MX 0 0 2 dive
Kalista AD 0 2 0 -
Karma AP 0 1 1 poke
Karthus AP 0 0 2 -
Kassadin AP 0 0 3 dive
Katarina AP 0 0 1 dive
Kayle MX 0 0 3 -
Kayn AD 1 1 2 dive,heal
Kennen AP 1 3 1 engage
Khazix AD 0 0 1 pick
Kindred AD 0 1 2 -
Kled AD 2 1 0 dive,engage
KogMaw MX 0 0 3 -
Leblanc AP 0 1 0 pick
LeeSin AD 1 1 0 dive,pick
Leona AP 3 3 1 engage
Lillia AP 1 2 1 -
Lissandra AP 1 3 1 engage
Lucian AD 0 0 0 -
Lulu AP 0 2 1 -
Lux AP 0 2 1 poke,pick
Malphite AP 3 3 1 engage
Malzahar AP 0 2 2 pick
Maokai AP 3 3 1 engage
MasterYi AD 0 0 2 heal
Mel AP 0 1 2 poke
Milio AP 0 1 1 heal
MissFortune AD 0 0 1 -
MonkeyKing AD 2 2 1 engage,dive
Mordekaiser AP 2 1 1 heal
Morgana AP 0 2 1 pick
Naafiri AD 0 0 0 dive
Nami AP 0 2 1 heal
Nasus AD 2 1 3 -
Nautilus AP 3 3 1 engage,pick
Neeko AP 0 3 1 engage
Nidalee AP 0 0 0 poke,heal
Nilah AD 0 1 2 heal
Nocturne AD 1 1 1 dive
Nunu AP 3 2 1 engage
Olaf AD 2 0 0 heal,dive
Orianna AP 0 3 2 -
Ornn AP 3 3 2 engage
Pantheon AD 1 1 0 dive
Poppy AD 3 2 1 engage
Pyke AD 0 2 0 pick
Qiyana AD 0 2 1 engage
Quinn AD 0 0 0 -
Rakan AP 1 3 1 engage
Rammus AP 3 2 1 engage
RekSai AD 2 1 0 dive
Rell AP 3 3 1 engage
Renata AP 0 2 1 -
Renekton AD 2 1 0 dive,heal
Rengar AD 0 1 1 pick,dive
Riven AD 1 1 1 dive
Rumble AP 1 1 1 -
Ryze AP 0 1 2 -
Samira AD 0 1 1 dive,heal
Sejuani AP 3 3 1 engage
Senna AD 0 1 3 heal,poke
Seraphine AP 0 2 1 heal,poke
Sett AD 2 2 1 engage
Shaco AD 0 1 1 pick
Shen AP 3 2 1 dive,engage
Shyvana MX 2 0 2 -
Singed AP 2 2 1 -
Sion AD 3 3 1 engage
Sivir AD 0 0 2 -
Skarner AD 3 3 1 engage,pick
Smolder MX 0 0 3 poke
Sona AP 0 2 2 heal
Soraka AP 0 1 1 heal
Swain AP 2 2 1 heal
Sylas AP 1 1 1 heal,dive
Syndra AP 0 2 1 pick
TahmKench AP 3 1 1 -
Taliyah AP 0 2 1 -
Talon AD 0 0 0 dive
Taric AP 2 2 1 heal
Teemo AP 0 1 1 poke
Thresh AP 2 3 1 pick,engage
Tristana AD 0 1 3 -
Trundle AD 2 1 1 heal
Tryndamere AD 0 0 2 -
TwistedFate AP 0 2 1 pick
Twitch MX 0 0 3 -
Udyr MX 2 1 1 -
Urgot AD 2 1 1 -
Varus MX 0 2 1 poke,pick
Vayne AD 0 1 3 -
Veigar AP 0 2 3 -
Velkoz AP 0 1 1 poke
Vex AP 0 2 1 -
Vi AD 1 2 1 dive,engage,pick
Viego AD 1 1 1 heal,dive
Viktor AP 0 1 2 poke
Vladimir AP 0 0 3 heal
Volibear MX 3 2 1 dive
Warwick AD 2 2 0 heal,dive
Xayah AD 0 1 2 -
Xerath AP 0 1 1 poke
XinZhao AD 1 1 0 dive
Yasuo AD 0 1 2 -
Yone AD 0 1 2 dive
Yorick AD 1 0 2 -
Yuumi AP 0 1 2 heal
Zac AP 3 3 1 engage,heal
Zed AD 0 0 1 dive,pick
Zeri AD 0 0 3 -
Ziggs AP 0 1 1 poke
Zilean AP 0 1 2 -
Zoe AP 0 1 1 poke,pick
Zyra AP 0 2 1 poke
`.trim().split("\n").map((line) => {
	const [id, dmg, front, cc, late, flags] = line.trim().split(/\s+/);
	return [id, {
		dmg,
		front: Number(front),
		cc: Number(cc),
		late: Number(late),
		flags: flags === "-" ? [] : flags.split(",")
	}];
}));
/** Perfil de um campeão: tabela curada ou, se não houver, heurística do Data Dragon. */
function traitsFor(champ) {
	const curated = CURATED[champ.id];
	if (curated) return curated;
	const { attack, magic, defense } = champ.info;
	const dmg = magic >= attack + 2 ? "AP" : attack >= magic + 2 ? "AD" : "MX";
	const tank = champ.tags.includes("Tank");
	const fighter = champ.tags.includes("Fighter");
	const front = tank ? 3 : fighter && defense >= 6 ? 2 : fighter ? 1 : 0;
	const cc = tank || champ.tags.includes("Support") ? 2 : 1;
	const flags = [];
	if (tank) flags.push("engage");
	if (champ.tags.includes("Assassin")) flags.push("dive");
	return {
		dmg,
		front,
		cc,
		late: 1,
		flags
	};
}
// electron/services/buildVariants.ts
/**
* Monta a lista de builds mostrada no Draft e no overlay:
*   Favorita (sua) → Mais popular (agregada) → Maior WR → players (Mono/Main/Especialista)
* e marca qual delas encaixa melhor contra a comp inimiga.
*/
function mode(entries, key) {
	const acc = /* @__PURE__ */ new Map();
	for (const e of entries) {
		const k = key(e.value);
		const cur = acc.get(k);
		if (cur) cur.weight += e.weight;
		else acc.set(k, {
			value: e.value,
			weight: e.weight
		});
	}
	let best = null;
	for (const v of acc.values()) if (!best || v.weight > best.weight) best = v;
	return best?.value ?? null;
}
function rankItems(lists, exclude, limit) {
	const counts = /* @__PURE__ */ new Map();
	for (const l of lists) for (const id of l.items) if (!exclude.has(id)) counts.set(id, (counts.get(id) ?? 0) + l.weight);
	return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
}
/** Build "Mais popular": o que mais aparece entre os players, pesado pelas partidas de cada um. */
function popularBuild(players) {
	const withBuild = players.filter((p) => p.build);
	if (withBuild.length < 2) return null;
	const w = (p) => p.build.games || p.games || 1;
	const builds = withBuild.map((p) => ({
		b: p.build,
		weight: w(p)
	}));
	const runes = mode(builds.filter((x) => x.b.runes).map((x) => ({
		value: x.b.runes,
		weight: x.weight
	})), (r) => r.selectedPerkIds.join(","));
	const spells = mode(builds.filter((x) => x.b.spells).map((x) => ({
		value: x.b.spells,
		weight: x.weight
	})), (s) => [...s].sort().join(","));
	const start = mode(builds.filter((x) => x.b.startItems.length).map((x) => ({
		value: x.b.startItems,
		weight: x.weight
	})), (s) => [...s].sort().join(","));
	const boots = mode(builds.filter((x) => x.b.boots).map((x) => ({
		value: x.b.boots,
		weight: x.weight
	})), String);
	const coreLen = Math.round(builds.reduce((a, x) => a + x.b.coreItems.length, 0) / builds.length) || 3;
	const core = rankItems(builds.map((x) => ({
		items: x.b.coreItems,
		weight: x.weight
	})), new Set(boots ? [boots] : []), coreLen);
	const position = (id) => {
		const at = builds.flatMap((x) => x.b.coreItems.includes(id) ? [{
			i: x.b.coreItems.indexOf(id),
			w: x.weight
		}] : []);
		return at.reduce((a, x) => a + x.i * x.w, 0) / (at.reduce((a, x) => a + x.w, 0) || 1);
	};
	core.sort((a, b) => position(a) - position(b));
	const situational = rankItems(builds.map((x) => ({
		items: [...x.b.coreItems, ...x.b.situational],
		weight: x.weight
	})), /* @__PURE__ */ new Set([...core, ...boots ? [boots] : []]), 8);
	const shared = (b) => b.coreItems.filter((id) => core.includes(id)).length;
	const withSkills = builds.filter((x) => x.b.skillPriority.length && x.b.skillOrder.length);
	const alike = withSkills.filter((x) => shared(x.b) > 0);
	const skills = (alike.length ? alike : withSkills).map((x) => ({
		b: x.b,
		weight: x.weight * Math.max(1, shared(x.b))
	}));
	const priority = mode(skills.map((x) => ({
		value: x.b.skillPriority,
		weight: x.weight
	})), (s) => s.join(""));
	const orders = skills.filter((x) => x.b.skillPriority.join("") === priority?.join("")).map((x) => ({
		value: x.b.skillOrder,
		weight: x.weight
	}));
	const start3 = mode(orders, (s) => s.slice(0, 3).join(""))?.slice(0, 3).join("");
	const order = mode(orders.filter((o) => o.value.slice(0, 3).join("") === start3), (s) => s.join(""));
	const games = withBuild.reduce((a, p) => a + p.games, 0);
	const wins = withBuild.reduce((a, p) => a + p.games * p.winRate / 100, 0);
	const build = {
		games,
		winRate: games ? Math.round(wins / games * 1e3) / 10 : null,
		runes,
		spells,
		startItems: start ?? [],
		boots,
		coreItems: core,
		situational,
		skillPriority: priority ?? [],
		skillOrder: order ?? []
	};
	return {
		id: "popular",
		kind: "Mais popular",
		playRate: null,
		proStreamer: null,
		vsComp: null,
		name: "Mais popular",
		tag: "",
		alias: null,
		region: `${withBuild.length} Monos`,
		tier: "",
		lp: 0,
		games,
		winRate: build.winRate ?? 0,
		rank: 0,
		build
	};
}
/** "Mais popular" de cada runa principal: quem usa aquela runa, com os itens feitos com ela. */
function popularRunes(players) {
	const ks = (b) => b.runes.selectedPerkIds[0];
	const all = players.flatMap((p) => (p.runeOptions ?? []).map((build) => ({
		...p,
		build,
		games: build.games,
		winRate: build.winRate ?? 50
	})));
	return [...new Set(all.map((p) => ks(p.build)))].flatMap((id) => popularBuild(all.filter((p) => ks(p.build) === id))?.build ?? []).sort((a, b) => b.games - a.games);
}
/** Player com maior win rate (com amostra mínima), puxando para 50% quem tem poucas partidas. */
function bestWinRate(players) {
	const adj = (p) => (p.winRate * p.games + 1500) / (p.games + 30);
	const pool = players.filter((p) => p.build && p.games >= 30);
	if (pool.length < 2) return null;
	const best = pool.reduce((a, b) => adj(b) > adj(a) ? b : a);
	return {
		...best,
		id: `bestwr-${best.id}`,
		kind: "Maior WR"
	};
}
function favoriteEntry(fav) {
	return {
		id: "favorite",
		kind: "Favorita",
		playRate: null,
		proStreamer: null,
		vsComp: null,
		name: fav.label,
		tag: "",
		alias: null,
		region: "Sua build",
		tier: "",
		lp: 0,
		games: fav.build.games,
		winRate: fav.build.winRate ?? 0,
		rank: 0,
		build: fav.build
	};
}
function compNeeds(enemies) {
	const needs = {
		armor: 0,
		mr: 0,
		antiheal: 0,
		armorpen: 0,
		magicpen: 0,
		label: null
	};
	if (!enemies.length) return needs;
	let ad = 0;
	let ap = 0;
	let tanks = 0;
	let heal = 0;
	for (const c of enemies) {
		const t = traitsFor(c);
		if (t.dmg === "AD") ad += 1;
		else if (t.dmg === "AP") ap += 1;
		else {
			ad += .5;
			ap += .5;
		}
		if (t.front >= 3) tanks += 1;
		if (t.flags.includes("heal")) heal += 1;
	}
	needs.armor = Math.max(0, ad - 2);
	needs.mr = Math.max(0, ap - 2);
	needs.antiheal = heal >= 2 ? heal : 0;
	needs.armorpen = tanks >= 2 ? tanks : 0;
	needs.magicpen = tanks >= 2 ? tanks : 0;
	const labels = [];
	if (ad >= 4) labels.push("muito AD");
	else if (ap >= 4) labels.push("muito AP");
	if (tanks >= 2) labels.push(`${tanks} tanques`);
	if (heal >= 2) labels.push("cura alta");
	needs.label = labels.join(", ") || null;
	return needs;
}
/** Marca a build que mais responde ao que a comp inimiga pede (itens defensivos/penetração/anti-cura). */
function markBestVsComp(entries, enemies, sd) {
	const needs = compNeeds(enemies);
	if (!sd || !needs.label) return entries.map((e) => ({
		...e,
		vsComp: null
	}));
	const score = (b) => {
		let s = 0;
		for (const id of [...b.coreItems, ...b.situational.slice(0, 4)]) {
			const tags = sd.items[String(id)]?.tags ?? [];
			if (tags.includes("Armor")) s += needs.armor;
			if (tags.includes("SpellBlock")) s += needs.mr;
			if (tags.includes("AntiHeal")) s += needs.antiheal * 1.5;
			if (tags.includes("ArmorPenetration")) s += needs.armorpen;
			if (tags.includes("MagicPenetration")) s += needs.magicpen;
		}
		return s;
	};
	let bestIdx = -1;
	let bestScore = 0;
	entries.forEach((e, i) => {
		if (!e.build || e.kind === "Favorita") return;
		const s = score(e.build);
		if (s > bestScore) {
			bestScore = s;
			bestIdx = i;
		}
	});
	return entries.map((e, i) => ({
		...e,
		vsComp: i === bestIdx ? `Melhor vs ${needs.label}` : null
	}));
}
/** Lista final, na ordem em que aparece para você. */
function assembleBuilds(players, favorite, enemies, sd) {
	const list = [];
	if (favorite) list.push(favoriteEntry(favorite));
	const popular = popularBuild(players);
	if (popular) list.push({
		...popular,
		runeOptions: popularRunes(players)
	});
	const best = bestWinRate(players);
	if (best) list.push(best);
	list.push(...players.filter((p) => p.build));
	return markBestVsComp(list, enemies, sd);
}
// electron/services/buildStyles.ts
/**
* Estilos de build (ex.: Kayn vermelho/azul, Cho'Gath tanque/AP): agrupa as
* builds que os Monos jogaram pelo tipo dos itens e soma as partidas de cada grupo.
*/
var LABEL = {
	ap: {
		label: "AP",
		sub: "Dano mágico",
		color: "#a78bfa"
	},
	tank: {
		label: "Tanque",
		sub: "Vida e resistências",
		color: "#34d399"
	},
	lethality: {
		label: "Letalidade",
		sub: "Assassino",
		color: "#60a5fa"
	},
	crit: {
		label: "Crítico",
		sub: "Dano contínuo",
		color: "#fbbf24"
	},
	onhit: {
		label: "Ao contato",
		sub: "Velocidade de ataque",
		color: "#22d3ee"
	},
	fighter: {
		label: "Lutador",
		sub: "Dano e vida",
		color: "#f87171"
	}
};
/** Nomes próprios de quem muda de forma. */
var CUSTOM = { Kayn: {
	fighter: {
		label: "Kayn vermelho",
		sub: "Rhaast • lutador",
		color: "#ef4444"
	},
	lethality: {
		label: "Kayn azul",
		sub: "Assassino",
		color: "#60a5fa"
	}
} };
function itemStyle(id, sd) {
	const it = sd.items[String(id)];
	if (!it || it.tags.includes("Boots")) return null;
	const has = (t) => it.tags.includes(t);
	if (has("CriticalStrike")) return "crit";
	if (has("Lethality")) return "lethality";
	if (has("OnHit") && has("AttackSpeed")) return "onhit";
	if (has("SpellDamage")) return "ap";
	if (has("Damage")) return "fighter";
	if (has("Health") || has("Armor") || has("SpellBlock")) return "tank";
	return null;
}
/** Estilo de uma build: o tipo da maioria dos itens principais. Sem maioria, não classifica. */
function styleOf(core, sd) {
	const count = /* @__PURE__ */ new Map();
	for (const id of core.slice(0, 3)) {
		const s = itemStyle(id, sd);
		if (s) count.set(s, (count.get(s) ?? 0) + 1);
	}
	const best = [...count].sort((a, b) => b[1] - a[1])[0];
	return best && best[1] >= 2 ? best[0] : null;
}
var MIN_GAMES$2 = 25;
var MIN_SHARE = .12;
function buildStyles(players, champ, sd) {
	const none = {
		styles: [],
		players: []
	};
	if (!sd) return none;
	const groups = /* @__PURE__ */ new Map();
	let total = 0;
	for (const p of players) for (const v of p.variants ?? []) {
		const s = styleOf(v.coreItems, sd);
		if (!s || !v.games) continue;
		total += v.games;
		groups.set(s, [...groups.get(s) ?? [], {
			...p,
			build: v,
			games: v.games,
			winRate: v.winRate ?? 50
		}]);
	}
	const kept = [...groups].map(([id, list]) => ({
		id,
		list,
		games: list.reduce((a, p) => a + p.games, 0)
	})).filter((g) => g.games >= MIN_GAMES$2 && g.games / total >= MIN_SHARE).sort((a, b) => b.games - a.games).slice(0, 3);
	if (kept.length < 2) return none;
	const keptGames = kept.reduce((a, g) => a + g.games, 0);
	const out = kept.map((g) => {
		const meta = CUSTOM[champ.id]?.[g.id] ?? LABEL[g.id];
		const wins = g.list.reduce((a, p) => a + p.games * p.winRate / 100, 0);
		const winRate = Math.round(wins / g.games * 1e3) / 10;
		const build = {
			...popularBuild(g.list)?.build ?? g.list[0].build,
			games: g.games,
			winRate
		};
		const style = {
			id: g.id,
			playerId: `style-${g.id}`,
			...meta,
			winRate,
			games: g.games,
			share: Math.round(g.games / keptGames * 100),
			hint: null,
			recommended: false
		};
		return {
			style,
			player: {
				id: style.playerId,
				kind: "Estilo",
				playRate: null,
				proStreamer: null,
				vsComp: null,
				name: meta.label,
				tag: "",
				alias: null,
				region: "Monos",
				tier: "",
				lp: 0,
				games: g.games,
				winRate,
				rank: 0,
				build
			}
		};
	});
	return {
		styles: out.map((o) => o.style),
		players: out.map((o) => o.player)
	};
}
var GOOD_VS = {
	fighter: {
		front: true,
		hint: "Melhor contra times que lutam de perto"
	},
	onhit: {
		front: true,
		hint: "Melhor contra times com muita vida"
	},
	crit: {
		front: true,
		hint: "Melhor em lutas longas"
	},
	lethality: {
		squishy: true,
		hint: "Melhor contra times frágeis"
	},
	ap: {
		squishy: true,
		hint: "Melhor contra times frágeis"
	},
	tank: { hint: "Melhor quando falta linha de frente no seu time" }
};
/** Marca o estilo que encaixa melhor contra o time inimigo (com 3+ inimigos revelados). */
function adviseStyles(styles, enemies) {
	const front = enemies.filter((c) => traitsFor(c).front >= 2).length;
	const squishy = enemies.filter((c) => traitsFor(c).front === 0).length;
	const want = enemies.length >= 3 ? front >= 3 ? "front" : squishy >= 3 ? "squishy" : null : null;
	const fits = want ? styles.filter((s) => GOOD_VS[s.id][want]) : [];
	return styles.map((s) => {
		const recommended = fits.length === 1 && fits[0].id === s.id;
		return {
			...s,
			recommended,
			hint: recommended ? want === "front" ? `o time inimigo tem ${front} campeões que lutam na frente` : `o time inimigo tem ${squishy} campeões frágeis` : GOOD_VS[s.id].hint
		};
	});
}
// shared/skills.ts
/** Regras do jogo para subir habilidade: básica até a metade do nível (arredondada para cima), ult nos níveis 6, 11 e 16. */
var ULT_LEVELS = [
	6,
	11,
	16
];
/** Quantos pontos a habilidade pode ter nesse nível. */
function maxRank(skill, level) {
	return skill === "R" ? ULT_LEVELS.filter((l) => level >= l).length : Math.min(5, Math.ceil(level / 2));
}
/**
* Compara a ordem da build com os pontos que você já colocou. Olha cada
* habilidade, e não só quantos pontos foram gastos: se você upou algo fora da
* ordem, a próxima indicação é o ponto da build que ficou faltando.
*/
function skillProgress(order, levels, level) {
	const left = { ...levels };
	const done = order.map((s) => {
		if (!(left[s] > 0)) return false;
		left[s] -= 1;
		return true;
	});
	const spent = Object.values(levels).reduce((a, b) => a + b, 0);
	const at = Math.max(level, spent + 1);
	const can = (s) => (levels[s] ?? 0) < maxRank(s, at);
	const ult = order.findIndex((s, i) => s === "R" && !done[i]);
	if (ult >= 0 && ult < at && can("R")) return {
		done,
		next: ult
	};
	const next = order.findIndex((s, i) => !done[i] && can(s));
	return {
		done,
		next: next >= 0 ? next : null
	};
}
// electron/services/providers/otpBuilds.ts
var BASE$5 = "https://b2c-api-cdn.deeplol.gg/champion";
var RANK_TTL_H = 12;
var BUILD_TTL_H = 12;
var PROFILE_TTL_H = 168;
var PROFILE_WAIT_MS = 2500;
var DEEPLOL_LANE = {
	TOP: "Top",
	JUNGLE: "Jungle",
	MIDDLE: "Middle",
	BOTTOM: "Bot",
	UTILITY: "Supporter"
};
/** Regiões consultadas. A do jogador (quando conhecida) entra primeiro. */
var DEFAULT_REGIONS = [
	"KR",
	"EUW1",
	"NA1",
	"BR1"
];
var REGION_FROM_CLIENT = {
	BR: "BR1",
	BR1: "BR1",
	EUW: "EUW1",
	EUW1: "EUW1",
	EUNE: "EUN1",
	EUN1: "EUN1",
	NA: "NA1",
	NA1: "NA1",
	KR: "KR",
	LAN: "LA1",
	LA1: "LA1",
	LAS: "LA2",
	LA2: "LA2",
	OCE: "OC1",
	OC1: "OC1",
	TR: "TR1",
	TR1: "TR1",
	RU: "RU",
	JP: "JP1",
	JP1: "JP1"
};
var TIER_ORDER = {
	CHALLENGER: 0,
	GRANDMASTER: 1,
	MASTER: 2,
	DIAMOND: 3,
	EMERALD: 4,
	PLATINUM: 5,
	GOLD: 6
};
var SKILLS = [
	"",
	"Q",
	"W",
	"E",
	"R"
];
var OtpBuilds = class {
	cacheDir;
	fetcher;
	lastError = null;
	memory = /* @__PURE__ */ new Map();
	constructor(cacheDir, fetcher) {
		this.cacheDir = cacheDir;
		this.fetcher = fetcher;
	}
	/** Top players do campeão na rota, já com a build de cada um. */
	async topPlayers(championKey, lane, clientRegion, limit = 10) {
		const regions = [...new Set([REGION_FROM_CLIENT[clientRegion?.toUpperCase() ?? ""], ...DEFAULT_REGIONS].filter(Boolean))];
		const laneParam = lane ? DEEPLOL_LANE[lane] : "All";
		let rows = (await Promise.all(regions.map((r) => this.ranking(championKey, laneParam, r)))).flat();
		if (rows.length === 0 && laneParam !== "All") rows = (await Promise.all(regions.map((r) => this.ranking(championKey, "All", r)))).flat();
		const picked = rankRows(rows).slice(0, limit);
		const photo = (r) => Promise.race([this.profile(r).catch(() => null), new Promise((res) => setTimeout(() => res(null), PROFILE_WAIT_MS))]);
		const [builds, profiles] = await Promise.all([Promise.all(picked.map((r) => this.build(r.puu_id, r.platform_id, championKey, laneParam))), Promise.all(picked.map(photo))]);
		return picked.map((r, i) => ({
			id: r.puu_id,
			iconId: profiles[i]?.iconId ?? null,
			team: profiles[i]?.team ?? null,
			kda: typeof r.kda === "number" ? r.kda : null,
			damageShare: typeof r.ds === "number" ? r.ds : null,
			kind: playerKind(r.play_rate),
			playRate: typeof r.play_rate === "number" ? r.play_rate : null,
			proStreamer: r.pro_streamer && r.pro_streamer !== "-" ? r.pro_streamer : null,
			vsComp: null,
			name: r.riot_id_name || "Desconhecido",
			tag: r.riot_id_tag_line || "",
			alias: r.name && r.name !== "-" ? r.name : null,
			region: r.platform_id.replace(/\d+$/, ""),
			tier: r.tier,
			lp: r.lp,
			games: r.games,
			winRate: toPct(r.win_rate),
			rank: r.rank,
			build: builds[i]?.runes[0] ?? builds[i]?.main ?? null,
			runeOptions: builds[i]?.runes ?? [],
			variants: builds[i]?.variants ?? []
		}));
	}
	async ranking(championKey, lane, region) {
		const url = `${BASE$5}/mastery_rank?platform_id=${region}&lane=${lane}&champion_id=${championKey}&cnt=10`;
		const raw = await this.cached(`rank_${championKey}_${lane}_${region}`, url, RANK_TTL_H);
		return Array.isArray(raw?.data_list) ? raw.data_list.filter((r) => r.puu_id) : [];
	}
	/** Ícone de perfil e time (se for pro) do player. */
	async profile(r) {
		const q = `riot_id_name=${encodeURIComponent(r.riot_id_name)}&riot_id_tag_line=${encodeURIComponent(r.riot_id_tag_line)}&platform_id=${r.platform_id}`;
		const i = (await this.cached(`profile_${r.puu_id.slice(0, 32)}_${r.platform_id}`, `${BASE$5.replace("/champion", "")}/summoner/summoner?${q}`, PROFILE_TTL_H))?.summoner_basic_info_dict;
		const team = i?.pro_streamer_info_dict?.pro_team_al;
		return i ? {
			iconId: i.profile_id ?? null,
			team: team && team !== "-" ? team : null
		} : null;
	}
	async build(puuid, region, championKey, lane) {
		const url = `${BASE$5}/master_build?puu_id=${encodeURIComponent(puuid)}&platform_id=${region}`;
		const raw = await this.cached(`build_${puuid.slice(0, 32)}_${region}`, url, BUILD_TTL_H);
		return raw ? {
			main: parseMasterBuild(raw, championKey, lane),
			variants: parseBuildVariants(raw, championKey, lane),
			runes: parseRuneOptions(raw, championKey, lane)
		} : null;
	}
	cached(name, url, ttlHours) {
		const hit = this.memory.get(name);
		if (hit) return hit;
		const p = (async () => {
			const file = join(this.cacheDir, `${name.replace(/[^\w.-]/g, "_")}.json`);
			let stale = null;
			try {
				const disk = JSON.parse(await readFile(file, "utf8"));
				if (Date.now() - disk.at < ttlHours * 36e5) return disk.raw;
				stale = disk.raw;
			} catch {}
			try {
				const res = await this.fetcher(url);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const raw = await res.json();
				await mkdir(dirname(file), { recursive: true });
				await writeFile(`${file}.tmp`, JSON.stringify({
					at: Date.now(),
					raw
				}), "utf8");
				await rename(`${file}.tmp`, file);
				this.lastError = null;
				return raw;
			} catch (e) {
				this.lastError = `DeepLoL: ${e.message}`;
				this.memory.delete(name);
				return stale;
			}
		})();
		this.memory.set(name, p);
		return p;
	}
};
/** Mono: joga quase só esse campeão; Main: é o campeão principal; Especialista: joga bem, mas varia. */
function playerKind(playRate) {
	if (typeof playRate !== "number") return "Especialista";
	if (playRate >= .6) return "Mono";
	if (playRate >= .3) return "Main";
	return "Especialista";
}
/** O DeepLoL manda win rate como fração (0.54); a interface usa porcentagem. */
function toPct(v) {
	return Math.round((v <= 1 ? v * 100 : v) * 10) / 10;
}
/** Ordena por elo (Desafiante > GM > Mestre...) e PDL; desempate por jogos. */
function rankRows(rows) {
	return [...rows].filter((r) => r.games >= 20).sort((a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9) || b.lp - a.lp || b.games - a.games);
}
/** Resumos por build (runa + primeiro item) do player na rota pedida. */
function buildDetails(raw, championKey, lane, strict) {
	const data = raw?.data;
	if (!Array.isArray(data)) return null;
	const champ = data.find((d) => String(d.champion_id) === championKey) ?? data[0];
	if (!champ) return null;
	const entries = champ.data_list.filter((e) => e.version === "All");
	const exact = entries.find((e) => e.lane === lane);
	if (strict && !exact) return null;
	const entry = exact ?? entries.find((e) => e.lane === "All") ?? champ.data_list[0];
	return entry?.build_detail?.length ? entry.build_detail : null;
}
/** Cada build diferente que o player jogou na rota, com partidas e win rate próprios. */
function parseBuildVariants(raw, championKey, lane) {
	return (buildDetails(raw, championKey, lane, true) ?? []).filter((b) => !(b.rune_main === 0 && b.core_item === 0) && (b.item_build_3?.length ?? 0) > 0).map(toBuild);
}
/**
* Uma build por runa principal, da mais jogada para a menos. Runa e itens saem da mesma
* build: o resumo do DeepLoL conta cada coisa à parte e pode juntar a runa de uma com os itens de outra.
*/
function parseRuneOptions(raw, championKey, lane) {
	const groups = /* @__PURE__ */ new Map();
	for (const b of buildDetails(raw, championKey, lane, true) ?? []) if (b.rune_main && b.rune && b.games) groups.set(b.rune_main, [...groups.get(b.rune_main) ?? [], b]);
	return [...groups.values()].map((list) => {
		const games = list.reduce((a, b) => a + b.games, 0);
		const wins = list.reduce((a, b) => a + b.games * b.win_rate, 0);
		const built = list.map((b) => ({
			n: b.games,
			full: Boolean(b.item_build_3?.length),
			b: toBuild(b)
		})).sort((a, b) => Number(b.full) - Number(a.full) || b.n - a.n);
		const best = built[0].b;
		const others = built.flatMap((x) => [...x.b.coreItems, ...x.b.situational]);
		const situational = [.../* @__PURE__ */ new Set([...best.situational, ...others])].filter((id) => !best.coreItems.includes(id) && id !== best.boots).slice(0, 8);
		return {
			...best,
			games,
			winRate: toPct(wins / games),
			situational
		};
	}).filter((b) => b.runes && b.coreItems.length > 0).sort((a, b) => b.games - a.games);
}
/** Lê a resposta de master_build e escolhe a build do player na rota pedida. */
function parseMasterBuild(raw, championKey, lane) {
	const details = buildDetails(raw, championKey, lane, false);
	if (!details) return null;
	return toBuild(details.find((b) => b.rune_main === 0 && b.core_item === 0) ?? [...details].sort((a, b) => b.games - a.games)[0]);
}
function toBuild(main) {
	const top = (list) => (list ?? []).slice().sort((a, b) => b.games - a.games)[0];
	const runes = main.rune ? toRunePage(main.rune) : null;
	const spellPair = top(main.spell)?.spell;
	const boots = top(main.boots)?.boots ?? null;
	const core = (top(main.item_build_3)?.items ?? top(main.item_build_2)?.items ?? []).filter((i) => i !== boots);
	const counts = /* @__PURE__ */ new Map();
	for (const key of [
		"item_build_2",
		"item_build_3",
		"item_build_4",
		"item_build_5"
	]) for (const b of main[key] ?? []) for (const id of b.items) if (!core.includes(id) && id !== boots) counts.set(id, (counts.get(id) ?? 0) + b.games);
	const situational = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 8);
	const priority = (top(main.skill_master_seq)?.skill ?? []).map((s) => SKILLS[s]).filter(Boolean);
	const orders = [...main.skill_build ?? []].sort((a, b) => b.games - a.games).map((o) => o.skill.map((s) => SKILLS[s]).filter(Boolean));
	const early = orders.find((o) => followsPriority(o, priority)) ?? (orders[0] ?? []).slice(0, 3);
	return {
		games: main.games,
		winRate: typeof main.win_rate === "number" ? toPct(main.win_rate) : null,
		runes,
		spells: spellPair && spellPair.length >= 2 ? [spellPair[0], spellPair[1]] : null,
		startItems: top(main.start_item)?.start_item ?? [],
		boots,
		coreItems: core,
		situational,
		skillPriority: priority,
		skillOrder: completeSkillOrder(early, priority)
	};
}
/**
* Fragmentos: o cliente espera [ataque, flex, defesa]. O DeepLoL às vezes manda em outra ordem,
* então escolhe a permutação que encaixa cada fragmento na sua linha.
*/
var SHARD_ROWS = [
	/* @__PURE__ */ new Set([
		5008,
		5005,
		5007
	]),
	/* @__PURE__ */ new Set([
		5008,
		5010,
		5001
	]),
	/* @__PURE__ */ new Set([
		5011,
		5013,
		5001
	])
];
function orderShards(stats) {
	if (stats.length !== 3) return stats;
	for (const p of [
		[
			2,
			1,
			0
		],
		[
			0,
			1,
			2
		],
		[
			0,
			2,
			1
		],
		[
			1,
			0,
			2
		],
		[
			1,
			2,
			0
		],
		[
			2,
			0,
			1
		]
	]) {
		const cand = p.map((i) => stats[i]);
		if (cand.every((v, row) => SHARD_ROWS[row].has(v))) return cand;
	}
	return stats;
}
function toRunePage(r) {
	if (r.rune_main.length < 5 || r.rune_sub.length < 3) return null;
	return {
		primaryStyleId: r.rune_main[0],
		subStyleId: r.rune_sub[0],
		selectedPerkIds: [
			...r.rune_main.slice(1, 5),
			...r.rune_sub.slice(1, 3),
			...orderShards(r.rune_stat)
		]
	};
}
function followsPriority(order, priority) {
	const count = (s) => order.filter((x) => x === s).length;
	return priority.slice(1).every((s) => count(priority[0]) >= count(s));
}
/** Completa a ordem de skills até o nível 18 usando a prioridade de maximização. Sem dados, fica vazia (nada de ordem inventada). */
function completeSkillOrder(early, priority) {
	if (!early.length && !priority.length) return [];
	const order = early.slice(0, 18);
	const count = (s) => order.filter((x) => x === s).length;
	const basics = [.../* @__PURE__ */ new Set([
		...priority,
		"Q",
		"W",
		"E"
	])];
	while (order.length < 18) {
		const level = order.length + 1;
		if (count("R") < maxRank("R", level)) {
			order.push("R");
			continue;
		}
		const next = (level <= 3 ? basics.find((s) => count(s) === 0) : void 0) ?? basics.find((s) => count(s) < maxRank(s, level));
		if (!next) break;
		order.push(next);
	}
	return order;
}
// electron/services/lolaBuild.ts
/**
* Converte as páginas do Lolalytics (matchup, ARAM e Arena) para o formato de
* build do app e monta o plano da lane a partir do win rate por duração.
*/
/** Ordem das árvores no Lolalytics (page.pri/page.sec), usada se o Data Dragon não tiver a runa. */
var STYLE_BY_INDEX = [
	8e3,
	8100,
	8200,
	8400,
	8300
];
var SKILL_BY_DIGIT = {
	"1": "Q",
	"2": "W",
	"3": "E",
	"4": "R"
};
function summaryToBuild(sum, page, sd) {
	if (!sum) return null;
	const isBoots = (id) => Boolean(sd?.items[String(id)]?.tags.includes("Boots"));
	let runes = null;
	const r = sum.runes;
	if (r?.set?.pri?.length === 4 && r.set.sec?.length === 2) {
		const styleOf = (perk, idx) => sd?.runeStyle?.[String(perk)] ?? STYLE_BY_INDEX[idx] ?? 8e3;
		runes = {
			primaryStyleId: styleOf(r.set.pri[0], r.page?.pri),
			subStyleId: styleOf(r.set.sec[0], r.page?.sec),
			selectedPerkIds: [
				...r.set.pri,
				...r.set.sec,
				...orderShards(r.set.mod ?? [])
			]
		};
	}
	const items = sum.items ?? {};
	const main = [
		items.item1?.id,
		items.item2?.id,
		items.item3?.id
	].filter((id) => typeof id === "number" && id > 0);
	const later = [
		...items.item4 ?? [],
		...items.item5 ?? [],
		...items.item6 ?? []
	].map((x) => x.id).filter((id) => id > 0);
	const boots = [...main, ...later].find(isBoots) ?? null;
	const core = main.filter((id) => !isBoots(id));
	for (const id of later) {
		if (core.length >= 3) break;
		if (!isBoots(id) && !core.includes(id)) core.push(id);
	}
	const situational = [...new Set(later)].filter((id) => !core.includes(id) && id !== boots && !isBoots(id)).slice(0, 6);
	const priority = (sum.skillpriority?.id ?? "").split("").filter((c) => "QWE".includes(c));
	const early = String(sum.skillorder?.id ?? "").split("").map((d) => SKILL_BY_DIGIT[d]).filter(Boolean);
	return {
		games: page.n,
		winRate: Number.isFinite(page.wr) && page.wr > 0 ? Math.round(page.wr * 10) / 10 : null,
		runes,
		spells: sum.sums?.ids?.length === 2 ? [sum.sums.ids[0], sum.sums.ids[1]] : null,
		startItems: items.start?.set ?? [],
		boots,
		coreItems: core,
		situational,
		skillPriority: priority,
		skillOrder: early.length ? completeSkillOrder(early, priority) : []
	};
}
function aggregatePlayer(id, kind, name, region, build) {
	return {
		id,
		kind,
		playRate: null,
		proStreamer: null,
		vsComp: null,
		name,
		tag: "",
		alias: null,
		region,
		tier: "",
		lp: 0,
		games: build.games,
		winRate: build.winRate ?? 0,
		rank: 0,
		build
	};
}
/** ARAM: a build mais jogada e a de maior WR. */
function aramPlayers(page, sd) {
	if (!page) return [];
	const out = [];
	const pick = summaryToBuild(page.pick, page, sd);
	if (pick) out.push(aggregatePlayer("aram-pick", "Mais popular", "Mais popular", "ARAM", pick));
	const win = summaryToBuild(page.win, page, sd);
	if (win && JSON.stringify(win.coreItems) !== JSON.stringify(pick?.coreItems)) out.push(aggregatePlayer("aram-win", "Maior WR", "Maior WR", "ARAM", {
		...win,
		winRate: page.win?.items?.item1?.wr ?? win.winRate
	}));
	return out;
}
/** Arena: os conjuntos de itens mais usados. A Riot proíbe mostrar taxa de vitória de itens da Arena, então ela nem sai daqui. */
function arenaPlayers(arena) {
	if (!arena?.sets.length) return [];
	const toBuild = (s) => ({
		games: s.games,
		winRate: null,
		runes: null,
		spells: null,
		startItems: [],
		boots: null,
		coreItems: s.items,
		situational: [],
		skillPriority: [],
		skillOrder: []
	});
	const [first, second] = [...arena.sets].sort((a, b) => b.games - a.games);
	const out = [aggregatePlayer("arena-pick", "Mais popular", "Mais popular", "Arena", toBuild(first))];
	if (second) out.push(aggregatePlayer("arena-second", "Mais popular", "2ª mais usada", "Arena", toBuild(second)));
	return out;
}
/** Faixas de duração do Lolalytics: 1 = até 15 min, 2 = 15–20 … 6 = 35–40, 7 = 40+. */
var PHASES = [
	{
		id: "early",
		label: "Cedo (até 25 min)",
		buckets: [
			"1",
			"2",
			"3"
		]
	},
	{
		id: "mid",
		label: "Meio (25–35 min)",
		buckets: ["4", "5"]
	},
	{
		id: "late",
		label: "Tarde (35+ min)",
		buckets: ["6", "7"]
	}
];
var MIN_PHASE_GAMES = 60;
/**
* Plano da lane. Os WRs por fase ficam na mesma escala do resto do app:
* o WR geral da matchup que o app mostra (já normalizado) mais a diferença
* de cada fase em relação ao WR geral da página de matchup.
*/
function buildLanePlan(args) {
	const { mine, theirs, sd } = args;
	const base = args.matchupWr ?? mine.wr;
	const phases = PHASES.map((p) => {
		let games = 0;
		let wins = 0;
		for (const b of p.buckets) {
			games += mine.time[b]?.games ?? 0;
			wins += mine.time[b]?.wins ?? 0;
		}
		if (games < MIN_PHASE_GAMES) return {
			id: p.id,
			label: p.label,
			wr: null,
			games,
			edge: null
		};
		const wr = Math.round((base + (wins / games * 100 - mine.wr)) * 10) / 10;
		const edge = wr >= 51.5 ? "me" : wr <= 48.5 ? "enemy" : "even";
		return {
			id: p.id,
			label: p.label,
			wr,
			games,
			edge
		};
	});
	const itemName = (id) => id ? sd?.items[String(id)]?.name ?? null : null;
	const spikesFor = (build, traits) => {
		const out = ["Nível 6 (ult)"];
		const first = itemName(build?.coreItems[0]);
		const second = itemName(build?.coreItems[1]);
		if (first) out.push(`1º item: ${first}`);
		if (second) out.push(`2 itens: + ${second}`);
		if (traits) out.push(traits.late >= 3 ? "Escala muito no fim" : traits.late === 0 ? "Forte cedo, cai no fim" : "Escala normal");
		return out;
	};
	const theirBuild = theirs ? summaryToBuild(theirs.pick, theirs, sd) : null;
	return {
		enemyKey: args.enemyKey,
		games: mine.n,
		phases,
		spikes: {
			me: spikesFor(args.myBuild, args.myTraits),
			enemy: spikesFor(theirBuild, args.enemyTraits)
		},
		tip: laneTip(phases, args.enemyName)
	};
}
function laneTip(phases, enemy) {
	const [early, mid, late] = phases.map((p) => p.edge);
	if (!phases.some((p) => p.edge)) return `Poucos jogos dessa matchup para dizer quem é mais forte em cada fase.`;
	const mine = phases.filter((p) => p.edge === "me").length;
	const theirs = phases.filter((p) => p.edge === "enemy").length;
	if (early === "enemy" && (late === "me" || mid === "me")) return `Jogue seguro no começo e farme: ${enemy} é mais forte cedo, e você fica mais forte depois.`;
	if (early === "me" && (late === "enemy" || mid === "enemy")) return `Pressione cedo e tente abrir vantagem: ${enemy} fica mais forte com o tempo.`;
	if (theirs && !mine) {
		if (late === "enemy" && (early === "enemy" || mid === "enemy")) return `${enemy} é mais forte na maior parte do jogo: jogue pelo seu time e evite trocas longas.`;
		if (late === "enemy") return `Equilibrado no começo, mas ${enemy} fica mais forte no fim: tente decidir a partida antes.`;
		return `${enemy} é mais forte ${mid === "enemy" ? "até o meio do jogo" : "no começo"}: segure a lane sem arriscar; depois fica equilibrado.`;
	}
	if (mine && !theirs) {
		if (late === "me" && (early === "me" || mid === "me")) return `Matchup boa na maior parte do jogo: jogue agressivo contra ${enemy}.`;
		if (late === "me") return `Equilibrado no começo; você ganha força no fim. Não force lutas cedo.`;
		return `Você é mais forte ${mid === "me" ? "até o meio do jogo" : "no começo"}: use essa janela para abrir vantagem contra ${enemy}.`;
	}
	return `Matchup equilibrada: quem jogar melhor a lane ganha.`;
}
// electron/services/monoPick.ts
/** Pesos do voto (escolhidos testando se acertam o que o Mono fez em partidas deixadas de fora). */
var WEIGHTS$1 = {
	base: .3,
	opponent: 4,
	kind: 2,
	support: 1,
	supportKind: .7,
	comp: 1
};
/** Abaixo disso não dá para dizer o que eles fazem. */
var MIN_GAMES$1 = 15;
var MIN_EXACT = 5;
var KIND_LABEL = {
	mage: "magos",
	tank: "tanques",
	poke: "campeões de poke",
	enchanter: "suportes de proteção",
	fighter: "lutadores",
	assassin: "assassinos",
	marksman: "atiradores"
};
/** Tipo do campeão na rota: é o que junta partidas parecidas quando faltam jogos contra ele mesmo. */
function laneKind(c, lane) {
	const t = traitsFor(c);
	if (t.front >= 3 || lane === "UTILITY" && t.flags.includes("engage")) return "tank";
	if (lane === "UTILITY") return t.flags.includes("poke") ? "poke" : "enchanter";
	if (c.tags[0] === "Marksman") return "marksman";
	if (c.tags[0] === "Assassin") return "assassin";
	if (t.dmg === "AP" && t.front <= 1) return "mage";
	if (c.tags[0] === "Fighter" || t.front >= 1) return "fighter";
	return "mage";
}
function compOf(keys, champ) {
	const t = keys.map(champ).filter((c) => !!c).map(traitsFor);
	if (t.length < 4) return null;
	const avg = (f) => t.reduce((a, x) => a + f(x), 0) / t.length;
	return {
		ap: avg((x) => x.dmg === "AP" ? 1 : x.dmg === "MX" ? .5 : 0),
		front: avg((x) => x.front >= 2 ? 1 : 0),
		cc: avg((x) => x.cc / 3),
		heal: avg((x) => x.flags.includes("heal") ? 1 : 0)
	};
}
/** Quanto a partida se parece com a situação. */
function gameWeight(g, s, champ, w = WEIGHTS$1) {
	let out = w.base;
	const same = (lane, exact, kind) => {
		const theirs = g.enemies[lane];
		const mine = lane === s.lane ? s.opponentKey : s.enemies[lane];
		if (!theirs || !mine) return;
		if (theirs === mine) out += exact;
		const a = champ(theirs);
		const b = champ(mine);
		if (a && b && laneKind(a, lane) === laneKind(b, lane)) out += kind;
	};
	same(s.lane, w.opponent, w.kind);
	if (s.lane === "BOTTOM") same("UTILITY", w.support, w.supportKind);
	const a = compOf(Object.values(g.enemies), champ);
	const b = compOf(Object.values({
		...s.enemies,
		[s.lane]: s.opponentKey
	}), champ);
	if (a && b) {
		const dist = Math.abs(a.ap - b.ap) + Math.abs(a.front - b.front) + Math.abs(a.cc - b.cc) + Math.abs(a.heal - b.heal);
		out += w.comp * Math.max(0, 1 - dist);
	}
	return out;
}
var isBoots = (id, sd) => sd.items[String(id)]?.tags.includes("Boots") ?? false;
/** Item pronto (não é peça, bota nem consumível). */
var isFinished = (id, sd) => {
	const it = sd.items[String(id)];
	return !!it && it.gold >= 2e3 && !it.tags.includes("Boots") && !it.tags.includes("Consumable");
};
/** Itens prontos de uma partida, na ordem de compra. */
function finishedItems(g, sd) {
	return [...new Set(g.buys.map(([id]) => id).filter((id) => isFinished(id, sd)))];
}
var bootsOf = (g, sd) => g.buys.map(([id]) => id).find((id) => id !== 1001 && isBoots(id, sd)) ?? null;
/** Compra inicial: até 500 de ouro no primeiro minuto, sem o amuleto grátis. */
function startOf(g, sd) {
	const out = [];
	let gold = 0;
	for (const [id, minute] of g.buys) {
		const cost = sd.items[String(id)]?.gold ?? 0;
		if (minute > 1 || !cost || gold + cost > 500) continue;
		gold += cost;
		out.push(id);
	}
	return out.sort((a, b) => a - b);
}
/**
* Quando os Monos concordam contra o seu oponente (6+ jogos de 4+ players, 60% igual),
* vale o que eles fazem ali, mesmo que no geral façam outra coisa. Com menos que isso é acaso.
*/
function clearVs(votes, pick, key) {
	const count = /* @__PURE__ */ new Map();
	const who = /* @__PURE__ */ new Set();
	let n = 0;
	for (const { g, vs } of votes) {
		const v = vs ? pick(g) : null;
		if (v === null) continue;
		n++;
		who.add(vs);
		count.set(key(v), (count.get(key(v)) ?? 0) + 1);
	}
	if (n < 6 || who.size < 4) return null;
	const top = [...count].sort((a, b) => b[1] - a[1])[0];
	return top[1] / n >= .6 ? top[0] : null;
}
function vote(votes, pick, key = String) {
	const acc = /* @__PURE__ */ new Map();
	for (const { g, w } of votes) {
		const v = pick(g);
		if (v === null) continue;
		const k = key(v);
		const cur = acc.get(k);
		if (cur) cur.w += w;
		else acc.set(k, {
			v,
			w
		});
	}
	const clear = clearVs(votes, pick, key);
	if (clear !== null) return acc.get(clear).v;
	return [...acc.values()].sort((a, b) => b.w - a.w)[0]?.v ?? null;
}
var keystone = (r) => r.selectedPerkIds[0];
var spellKey$1 = (s) => [...s].sort((a, b) => a - b).join(",");
var list$1 = (v) => v.join(",");
/** A habilidade que chega primeiro ao nível 5, depois a segunda. */
function priorityOf(skills) {
	const basic = [
		"Q",
		"W",
		"E"
	];
	const at = (s) => {
		let n = 0;
		for (let i = 0; i < skills.length; i++) if (skills[i] === s && ++n === 5) return i;
		return 100 - n;
	};
	return skills.length >= 9 ? basic.sort((a, b) => at(a) - at(b)) : [];
}
/** A build votada. Os itens saem só das partidas com a runa escolhida, para não misturar duas builds. */
function voteBuild(votes, sd) {
	const ks = vote(votes, (g) => keystone(g.runes));
	if (ks === null) return null;
	const withRune = votes.filter((v) => keystone(v.g.runes) === ks);
	const perks = (r) => list$1(r.selectedPerkIds.slice(0, 6));
	const page = vote(withRune, (g) => g.runes, perks);
	const runes = vote(withRune.filter((v) => perks(v.g.runes) === perks(page)), (g) => g.runes, (r) => list$1(r.selectedPerkIds));
	const core = [];
	let pool = withRune;
	for (let i = 0; i < 3; i++) {
		const next = vote(pool, (g) => finishedItems(g, sd).filter((id) => !core.includes(id))[0] ?? null);
		if (next === null) break;
		core.push(next);
		const same = withRune.filter((v) => core.every((id) => finishedItems(v.g, sd).includes(id)));
		pool = same.filter((v) => finishedItems(v.g, sd).length > core.length).length >= 4 ? same : withRune;
	}
	const extra = /* @__PURE__ */ new Map();
	for (const { g, w } of withRune) for (const id of finishedItems(g, sd)) if (!core.includes(id)) extra.set(id, (extra.get(id) ?? 0) + w);
	const first = core[0];
	const alike = withRune.filter((v) => finishedItems(v.g, sd)[0] === first);
	const skillPool = alike.length >= 4 ? alike : withRune;
	const priority = vote(skillPool, (g) => {
		const p = priorityOf(g.skills);
		return p.length ? p : null;
	}, (p) => p.join("")) ?? [];
	const early = vote(skillPool.filter((v) => v.g.skills.length >= 6 && (!priority.length || priorityOf(v.g.skills).join("") === priority.join(""))), (g) => g.skills.slice(0, 6)) ?? "";
	return {
		games: withRune.length,
		winRate: Math.round(withRune.filter((v) => v.g.win).length / withRune.length * 1e3) / 10,
		runes,
		spells: vote(votes, (g) => g.spells, spellKey$1),
		startItems: vote(withRune, (g) => {
			const s = startOf(g, sd);
			return s.length ? s : null;
		}, list$1) ?? [],
		boots: vote(withRune, (g) => bootsOf(g, sd)),
		coreItems: core,
		situational: [...extra].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id),
		skillPriority: priority,
		skillOrder: early ? completeSkillOrder([...early], priority) : []
	};
}
/** Recomendação para a situação, com a conta que a explica. */
function monoPick(samples, s, champions, sd) {
	const byKey = new Map(champions.map((c) => [c.key, c]));
	const champ = (k) => byKey.get(k);
	const mine = samples.map((x) => ({
		...x,
		games: x.games.filter((g) => g.lane === s.lane)
	})).filter((x) => x.games.length);
	const all = mine.flatMap((x) => x.games);
	if (all.length < MIN_GAMES$1) return null;
	const votes = mine.flatMap((x) => x.games.map((g) => ({
		g,
		w: gameWeight(g, s, champ),
		vs: g.enemies[s.lane] === s.opponentKey ? x.player.id : void 0
	})));
	const build = voteBuild(votes, sd);
	if (!build?.runes || !build.spells) return null;
	const opp = champ(s.opponentKey);
	const kind = opp ? laneKind(opp, s.lane) : null;
	const exact = (g) => g.enemies[s.lane] === s.opponentKey;
	const sameKind = (g) => {
		const e = champ(g.enemies[s.lane] ?? "");
		return !!e && laneKind(e, s.lane) === kind;
	};
	const nExact = all.filter(exact).length;
	const scope = nExact >= MIN_EXACT ? "opponent" : all.filter(sameKind).length >= MIN_EXACT ? "kind" : "all";
	const inScope = scope === "opponent" ? exact : scope === "kind" ? sameKind : () => true;
	const ks = keystone(build.runes);
	const sp = spellKey$1(build.spells);
	const item = build.coreItems[0] ?? null;
	const count = (games) => ({
		games: games.length,
		rune: games.filter((g) => keystone(g.runes) === ks).length,
		spells: games.filter((g) => spellKey$1(g.spells) === sp).length,
		/** Jogos que acabaram antes do primeiro item não contam para o item. */
		itemGames: games.filter((g) => finishedItems(g, sd).length).length,
		item: games.filter((g) => finishedItems(g, sd)[0] === item).length
	});
	const scoped = all.filter(inScope);
	const runes = /* @__PURE__ */ new Map();
	for (const g of scoped) runes.set(keystone(g.runes), (runes.get(keystone(g.runes)) ?? 0) + 1);
	const options = [...runes].sort((a, b) => b[1] - a[1]).slice(0, 4);
	if (!options.some(([id]) => id === ks)) options.push([ks, 0]);
	return {
		build,
		runeOptions: options.flatMap(([id, games]) => {
			const b = id === ks ? build : voteBuild(votes.filter((v) => keystone(v.g.runes) === id), sd);
			return b ? [{
				...b,
				games
			}] : [];
		}),
		inScope,
		evidence: {
			scope,
			kindLabel: kind ? KIND_LABEL[kind] : null,
			pick: {
				rune: ks,
				spells: build.spells,
				item
			},
			opponentGames: nExact,
			here: count(scoped),
			overall: count(all),
			runes: [...runes].sort((a, b) => b[1] - a[1]).map(([id, games]) => ({
				id,
				games
			})),
			players: mine.map((x) => ({
				name: x.player.alias ?? x.player.name,
				tier: x.player.tier,
				lp: x.player.lp,
				...count(x.games.filter(inScope))
			})).filter((p) => p.games > 0)
		}
	};
}
// electron/services/monoStats.ts
/** Contas que o detalhe da build mostra no Draft, tiradas das partidas dos Monos. */
var spellKey = (s) => [...s].sort((a, b) => a - b).join(",");
function tally(values, key = String) {
	const acc = /* @__PURE__ */ new Map();
	for (const value of values) {
		const cur = acc.get(key(value));
		if (cur) cur.games++;
		else acc.set(key(value), {
			value,
			games: 1
		});
	}
	return [...acc.values()].sort((a, b) => b.games - a.games);
}
var minuteOf = (g, id) => g.buys.find(([x]) => x === id)?.[1] ?? null;
/** Minuto do meio (mediana) em que o item é fechado. Com menos de 3 jogos não diz nada. */
function usualMinute(games, id) {
	const m = games.map((g) => minuteOf(g, id)).filter((x) => x !== null).sort((a, b) => a - b);
	if (m.length < 3) return null;
	const half = m.length >> 1;
	return Math.round(m.length % 2 ? m[half] : (m[half - 1] + m[half]) / 2);
}
/**
* Conta dos itens da build. `games` é o recorte mostrado; `wide` são todas as partidas
* da rota, usadas para o minuto (precisa de mais jogos).
* Com ordem: cada item conta só nas partidas que seguiram os anteriores e chegaram até ele.
*/
function buildStats(build, games, wide, ordered, sd) {
	const ks = build.runes ? keystone(build.runes) : null;
	const same = (list) => list.filter((g) => keystone(g.runes) === ks);
	const wider = same(wide).length >= 3 ? same(wide) : wide;
	const pool = same(games).length >= 3 ? same(games) : wider;
	const any = (id, list) => ({
		id,
		minute: usualMinute(wider, id),
		games: list.filter((g) => minuteOf(g, id) !== null).length,
		of: list.length
	});
	let path = pool;
	const core = build.coreItems.map((id, i) => {
		if (!ordered) return any(id, pool);
		const reached = path.filter((g) => finishedItems(g, sd).length > i);
		path = reached.filter((g) => finishedItems(g, sd)[i] === id);
		return {
			id,
			minute: usualMinute(wider, id),
			games: path.length,
			of: reached.length
		};
	});
	const next = ordered && core.length ? tally(wider.flatMap((g) => finishedItems(g, sd).slice(core.length, core.length + 1)).filter((id) => !build.coreItems.includes(id)))[0] : void 0;
	return {
		games: games.length,
		wins: games.filter((g) => g.win).length,
		runeGames: games.filter((g) => keystone(g.runes) === ks).length,
		spells: tally(games.map((g) => g.spells), spellKey).slice(0, 4).map(({ value, games: n }) => ({
			ids: value,
			games: n
		})),
		core,
		boots: build.boots ? any(build.boots, wider) : null,
		next: next && next.games >= 3 ? any(next.value, wider) : null
	};
}
/** O que cada Mono fez no recorte: resultado, runa, feitiços e a sequência de itens mais comum. */
function monoSummaries(samples, lane, inScope, sd) {
	return samples.flatMap(({ player, games: all }) => {
		const games = all.filter((g) => g.lane === lane && inScope(g));
		if (!games.length) return [];
		const items = [];
		let pool = games;
		for (let i = 0; i < 4; i++) {
			const top = tally(pool.flatMap((g) => finishedItems(g, sd).slice(i, i + 1)))[0];
			if (!top) break;
			items.push(top.value);
			pool = pool.filter((g) => finishedItems(g, sd)[i] === top.value);
		}
		const wins = games.filter((g) => g.win).length;
		return [{
			id: player.id,
			name: player.alias ?? player.name,
			iconId: player.iconId ?? null,
			wins,
			losses: games.length - wins,
			rune: tally(games.map((g) => keystone(g.runes)))[0].value,
			spells: tally(games.map((g) => g.spells), spellKey)[0].value,
			items
		}];
	}).sort((a, b) => b.wins + b.losses - (a.wins + a.losses) || b.wins - a.wins);
}
var names$1 = (c) => c.length < 2 ? c[0]?.name ?? "" : `${c.slice(0, -1).map((x) => x.name).join(", ")} e ${c[c.length - 1].name}`;
/** Para que serve cada item situacional, e se o time inimigo desta partida pede por ele. */
function situationalHints(ids, enemies, sd) {
	const t = enemies.map((c) => ({
		c,
		t: traitsFor(c)
	}));
	const who = (f) => t.filter((x) => f(x.t)).map((x) => x.c);
	const hint = (id, why, found, min, verb) => found.length >= min ? {
		id,
		hot: true,
		why: `Nesta partida: ${names$1(found)} ${verb[found.length > 1 ? 1 : 0]}`
	} : {
		id,
		hot: false,
		why
	};
	const out = ids.map((id) => {
		const tags = sd.items[String(id)]?.tags ?? [];
		if (tags.includes("AntiHeal")) return hint(id, "contra cura", who((x) => x.flags.includes("heal")), 1, ["cura", "curam"]);
		if (tags.includes("ArmorPenetration")) return hint(id, "contra muita armadura", who((x) => x.front >= 2), 2, ["é tanque", "são tanques"]);
		if (tags.includes("MagicPenetration")) return hint(id, "contra resistência mágica", who((x) => x.front >= 2), 2, ["é tanque", "são tanques"]);
		if (tags.includes("SpellBlock")) return hint(id, "contra dano mágico", who((x) => x.dmg === "AP"), 3, ["causa dano mágico", "causam dano mágico"]);
		if (tags.includes("Armor")) return hint(id, "contra quem pula em você", who((x) => x.flags.includes("dive")), 2, ["pula em você", "pulam em você"]);
		return {
			id,
			hot: false,
			why: null
		};
	});
	return [...out.filter((x) => x.hot), ...out.filter((x) => !x.hot)].slice(0, 4);
}
// electron/services/providers/matchupStats.ts
var BASE$4 = "https://a1.lolalytics.com/mega/";
/** Servidor do Lolalytics que responde as páginas de matchup ("vs"). */
var BASE_VS = "https://a3.lolalytics.com/mega/";
var MAX_CONCURRENT$1 = 4;
var LOLALYTICS_LANE = {
	TOP: "top",
	JUNGLE: "jungle",
	MIDDLE: "middle",
	BOTTOM: "bottom",
	UTILITY: "support"
};
/** Slug usado pelo Lolalytics a partir do id do Data Dragon (ex.: "MonkeyKing" -> "wukong"). */
function lolalyticsSlug(ddragonId) {
	if (ddragonId === "MonkeyKing") return "wukong";
	return ddragonId.toLowerCase();
}
/** Normaliza para a escala "50% = equilibrado", descontando a média do elo (no Esmeralda+ ela fica em ~51,6%). */
function normalizeWr(wr, avgWr) {
	return wr - (avgWr - 50);
}
var NoDataError = class extends Error {};
function timeOf(r) {
	const t = r.sidebar?.time;
	const time = {};
	for (const [k, games] of Object.entries(t?.time ?? {})) time[k] = {
		games: Number(games) || 0,
		wins: Number(t?.timeWin?.[k]) || 0
	};
	return time;
}
function coreOf(sum) {
	const c = sum?.items?.core;
	if (!c || !Array.isArray(c.set)) return null;
	return {
		set: c.set.map(Number).filter((n) => n > 0),
		wr: Number(c.wr) || 0,
		n: Number(c.n) || 0
	};
}
function parseOverview(r) {
	const page = parseBuildPage(r);
	const stats = {};
	for (const row of r.sidebar?.stats?.stats ?? []) if (Array.isArray(row) && typeof row[0] === "string") stats[row[0]] = Number(row[2]) || 0;
	const slots = [];
	for (let slot = 1; slot <= 5; slot++) {
		const rows = r[`item${slot}`];
		if (!Array.isArray(rows)) continue;
		for (const row of rows.slice(0, 3)) {
			if (!Array.isArray(row)) continue;
			const [id, wr, pr, n] = row.map(Number);
			if (id > 0) slots.push({
				slot,
				id,
				wr,
				pr,
				n
			});
		}
	}
	return {
		...page,
		time: timeOf(r),
		avgWr: Number(r.avgWr) || 50,
		stats,
		slots,
		core: coreOf(r.summary?.pick),
		winCore: coreOf(r.summary?.win)
	};
}
function parseBuildPage(r) {
	if (!r?.header || !r.summary) throw new Error("resposta sem \"summary\"");
	return {
		wr: Number(r.header.wr) || 0,
		n: Number(r.header.n) || 0,
		pick: r.summary.pick ?? null,
		win: r.summary.win ?? null
	};
}
var MatchupStats = class {
	cacheDir;
	fetcher;
	getTier;
	getTtlHours;
	memory = /* @__PURE__ */ new Map();
	active = 0;
	queue = [];
	lastError = null;
	constructor(cacheDir, fetcher, getTier, getTtlHours) {
		this.cacheDir = cacheDir;
		this.fetcher = fetcher;
		this.getTier = getTier;
		this.getTtlHours = getTtlHours;
	}
	/** Lista da rota: base para "Meta Geral", WR de referência e inferência de rotas. */
	laneList(lane) {
		return this.cached(`list_${LOLALYTICS_LANE[lane]}`, {
			ep: "list",
			lane: LOLALYTICS_LANE[lane]
		}, (raw) => {
			const r = raw;
			if (!r?.cid) throw new Error("resposta sem \"cid\"");
			const champions = {};
			for (const [cid, e] of Object.entries(r.cid)) champions[cid] = {
				wr: Number(e.wr),
				pr: Number(e.pr),
				pctLane: Number(e.pctLane),
				games: Number(e.games)
			};
			return {
				avgWr: Number(r.avgWr) || 50,
				champions
			};
		});
	}
	/** Win rate de `slug` jogando em `lane` contra cada campeão da rota inimiga `vsLane`. */
	counters(slug, lane, vsLane) {
		const l = LOLALYTICS_LANE[lane];
		const v = LOLALYTICS_LANE[vsLane];
		return this.cached(`counter_${slug}_${l}_${v}`, {
			ep: "counter",
			c: slug,
			lane: l,
			vslane: v
		}, (raw) => {
			const r = raw;
			if (!r?.stats || !Array.isArray(r.counters)) throw new Error("resposta sem \"counters\"");
			const vs = {};
			for (const c of r.counters) vs[String(c.cid)] = {
				vsWr: Number(c.vsWr),
				n: Number(c.n)
			};
			return {
				avgWr: Number(r.stats.avgWr) || 50,
				wr: Number(r.stats.wr),
				vs
			};
		});
	}
	/** Sinergia: win rate de `slug` em `lane` jogando com cada aliado, por rota do aliado. */
	team(slug, lane) {
		const l = LOLALYTICS_LANE[lane];
		return this.cached(`team_${slug}_${l}`, {
			ep: "build-team",
			c: slug,
			lane: l
		}, (raw) => {
			const r = raw;
			if (!r?.team) throw new Error("resposta sem \"team\"");
			const h = r.team_h ?? [
				"id",
				"wr",
				"d1",
				"d2",
				"pr",
				"n"
			];
			const iId = h.indexOf("id");
			const iWr = h.indexOf("wr");
			const iN = h.indexOf("n");
			const byLane = {};
			for (const [lane, lolaLane] of Object.entries(LOLALYTICS_LANE)) {
				const rows = r.team[lolaLane];
				if (!Array.isArray(rows)) continue;
				const map = {};
				for (const row of rows) map[String(row[iId])] = {
					vsWr: Number(row[iWr]),
					n: Number(row[iN])
				};
				byLane[lane] = map;
			}
			return { byLane };
		});
	}
	/** Build e duração de `slug` (na `lane`) contra `vsSlug` na mesma rota (servidor de matchups). */
	matchup(slug, lane, vsSlug) {
		const l = LOLALYTICS_LANE[lane];
		return this.cached(`vs_${slug}_${l}_${vsSlug}`, {
			__host: BASE_VS,
			ep: "build-full",
			c: slug,
			lane: l,
			vs: vsSlug,
			vslane: l
		}, (raw) => {
			const r = raw;
			return {
				...parseBuildPage(r),
				time: timeOf(r)
			};
		});
	}
	/** Página geral de `slug` na `lane` (sem oponente). */
	overview(slug, lane) {
		const l = LOLALYTICS_LANE[lane];
		return this.cached(`overview_${slug}_${l}`, {
			ep: "build-full",
			c: slug,
			lane: l
		}, (raw) => parseOverview(raw));
	}
	/** Build de ARAM (sem rota; todos os elos). */
	aram(slug) {
		return this.cached(`aram_${slug}`, {
			ep: "build-full",
			c: slug,
			queue: "aram",
			tier: "all"
		}, (raw) => parseBuildPage(raw));
	}
	/** Conjuntos de itens da Arena (todos os elos). */
	arena(slug) {
		return this.cached(`arena_${slug}`, {
			ep: "arena-itemset",
			c: slug,
			queue: "arena",
			tier: "all"
		}, (raw) => {
			const r = raw;
			if (!r?.itemSets) throw new Error("resposta sem \"itemSets\"");
			return { sets: (r.itemSets.itemSet4 ?? Object.values(r.itemSets).flat()).filter((row) => Array.isArray(row) && typeof row[0] === "string").map(([ids, games, wins]) => ({
				items: ids.split("_").map(Number).filter((n) => n > 0),
				games: Number(games) || 0,
				wins: Number(wins) || 0
			})).sort((a, b) => b.games - a.games) };
		});
	}
	/** Distribuição de rotas de todos os campeões (0-1), a partir das 5 listas. */
	async laneDistribution() {
		const lanes = Object.keys(LOLALYTICS_LANE);
		const lists = await Promise.all(lanes.map((l) => this.laneList(l)));
		const dist = {};
		lists.forEach((list, i) => {
			if (!list) return;
			for (const [cid, e] of Object.entries(list.champions)) (dist[cid] ??= {})[lanes[i]] = e.pctLane / 100;
		});
		return dist;
	}
	cached(name, params, parse) {
		const tier = params.tier ?? this.getTier();
		const key = `${tier}/${name}`;
		const hit = this.memory.get(key);
		if (hit) return hit;
		const p = (async () => {
			const file = join(this.cacheDir, tier, `${name}.json`);
			const ttl = this.getTtlHours() * 36e5;
			let stale = void 0;
			try {
				const disk = JSON.parse(await readFile(file, "utf8"));
				if (Date.now() - disk.at < ttl) return parse(disk.raw);
				stale = disk.raw;
			} catch {}
			try {
				const raw = await this.limit(() => this.fetchJson({
					tier,
					...params
				}));
				const parsed = parse(raw);
				await this.writeCache(file, raw);
				this.lastError = null;
				return parsed;
			} catch (e) {
				if (e instanceof NoDataError) return null;
				this.lastError = `Lolalytics: ${e.message}`;
				this.memory.delete(key);
				if (stale !== void 0) try {
					return parse(stale);
				} catch {
					return null;
				}
				return null;
			}
		})();
		this.memory.set(key, p);
		return p;
	}
	/** Esquece o cache em memória (ex.: ao trocar o elo ou apertar "Atualizar"). */
	clearMemory() {
		this.memory.clear();
	}
	async fetchJson(params) {
		const { __host, ...rest } = params;
		const q = new URLSearchParams({
			v: "1",
			queue: "ranked",
			region: "all",
			...rest
		});
		const res = await this.fetcher(`${__host ?? BASE$4}?${q.toString()}`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const json = await res.json();
		if (json && typeof json === "object" && "status" in json && json.status === 404) throw new NoDataError();
		return json;
	}
	async writeCache(file, raw) {
		try {
			await mkdir(dirname(file), { recursive: true });
			const tmp = `${file}.tmp`;
			await writeFile(tmp, JSON.stringify({
				at: Date.now(),
				raw
			}), "utf8");
			await rename(tmp, file);
		} catch {}
	}
	limit(fn) {
		return new Promise((resolve, reject) => {
			const run = () => {
				this.active++;
				fn().then(resolve, reject).finally(() => {
					this.active--;
					this.queue.shift()?.();
				});
			};
			if (this.active < MAX_CONCURRENT$1) run();
			else this.queue.push(run);
		});
	}
};
// electron/services/buildService.ts
/** Quanto a importação automática espera pelas partidas dos Monos. */
var MONO_WAIT_MS = 1e4;
var MAP_OF_MODE = {
	SR: 11,
	ARAM: 12,
	ARENA: 30
};
/**
* Acompanha o campeão em foco no Draft (o seu pick ou o hover/recomendação),
* busca os Top Monos dele e cuida da importação de runas, feitiços e Item Set.
*/
var BuildService = class {
	otp;
	lcu;
	getChampions;
	getSettings;
	onBuilds;
	getFavorite;
	getStatic;
	lola;
	getStyle;
	monos;
	current = null;
	selected = 0;
	/**
	* A build que você escolheu (ou que já foi importada para o jogo) neste campeão.
	* Enquanto ela existir, nada troca a seleção sozinho: nem a build "Vs oponente"
	* que chega depois, nem recarregar as builds na partida.
	*/
	pinned = null;
	inDraft = false;
	wanted = null;
	autoImported = /* @__PURE__ */ new Set();
	inflight = null;
	/** Players crus do DeepLoL (antes de juntar favorita/popular/maior WR). */
	raw = [];
	enemyKeys = [];
	sd = null;
	/** Último campeão travado na Seleção (o overlay usa no jogo). */
	lastLocked = null;
	/** Modo da Seleção/partida atual (ARAM e Arena usam builds próprias). */
	mode = "SR";
	/** Partidas dos Monos já lidas, na ordem dos players. */
	samples = [];
	monosReady = Promise.resolve();
	monosLeft = 0;
	enemyLanes = {};
	/** Runa trocada por você em cada build (id da build -> runa principal). */
	runeChoice = /* @__PURE__ */ new Map();
	/** Oponente de rota, a build dos Monos contra ele e o que veio da página de matchup. */
	opponent = null;
	vsPlayer = null;
	/** Partidas que contam para a recomendada (contra o oponente, contra o mesmo tipo ou todas). */
	vsScope = () => true;
	matchupData = null;
	lanePlan = null;
	matchupWanted = null;
	styles = [];
	/** Seleção de verdade acontecendo agora (não simulada). */
	selecting = false;
	constructor(otp, lcu, getChampions, getSettings, onBuilds, getFavorite = () => null, getStatic = async () => null, lola = null, getStyle = () => null, monos = null) {
		this.otp = otp;
		this.lcu = lcu;
		this.getChampions = getChampions;
		this.getSettings = getSettings;
		this.onBuilds = onBuilds;
		this.getFavorite = getFavorite;
		this.getStatic = getStatic;
		this.lola = lola;
		this.getStyle = getStyle;
		this.monos = monos;
	}
	/** Modo da partida (vem do mapa da Seleção/partida). Trocar de modo recarrega as builds. */
	setMode(mode) {
		if (mode === this.mode) return;
		this.mode = mode;
		this.wanted = null;
		this.setOpponent(null);
	}
	getMode() {
		return this.mode;
	}
	/** Oponente de rota (Seleção ou partida): habilita a build "Vs oponente" e o plano da lane. */
	setOpponent(enemyKey) {
		const key = this.mode === "SR" ? enemyKey : null;
		if (key === this.opponent) return;
		this.opponent = key;
		this.runeChoice.delete("vs");
		this.vsPlayer = this.pickFromMonos();
		this.matchupData = null;
		this.lanePlan = null;
		this.matchupWanted = null;
		if (this.current) {
			this.current = {
				...this.current,
				opponentKey: key,
				lanePlan: null,
				monoProgress: this.progress()
			};
			this.reassemble(true);
		}
		this.loadMatchup();
	}
	async loadMatchup() {
		const cur = this.current;
		const enemyKey = this.opponent;
		if (!this.lola || !cur || !enemyKey || !cur.lane || this.mode !== "SR") return;
		const champs = this.getChampions();
		const me = champs.find((c) => c.key === cur.championKey);
		const enemy = champs.find((c) => c.key === enemyKey);
		if (!me || !enemy) return;
		const id = `${me.key}:${enemy.key}:${cur.lane}`;
		if (this.matchupWanted === id) return;
		this.matchupWanted = id;
		const lane = cur.lane;
		const [mine, theirs, table, sd] = await Promise.all([
			this.lola.matchup(lolalyticsSlug(me.id), lane, lolalyticsSlug(enemy.id)).catch(() => null),
			this.lola.matchup(lolalyticsSlug(enemy.id), lane, lolalyticsSlug(me.id)).catch(() => null),
			this.lola.counters(lolalyticsSlug(me.id), lane, lane).catch(() => null),
			this.getStatic().catch(() => null)
		]);
		if (this.matchupWanted !== id || !this.current || this.current.championKey !== me.key) return;
		if (sd) this.sd = sd;
		const e = table?.vs[enemy.key];
		const matchupWr = table && e ? Math.round(normalizeWr(e.vsWr, table.avgWr) * 10) / 10 : null;
		this.matchupData = mine ? {
			mine,
			theirs,
			wr: matchupWr
		} : null;
		this.refreshPlan(me, enemy);
		this.reassemble(true);
	}
	refreshPlan(me, enemy) {
		const d = this.matchupData;
		this.lanePlan = d ? buildLanePlan({
			enemyKey: enemy.key,
			enemyName: enemy.name,
			mine: d.mine,
			theirs: d.theirs,
			matchupWr: d.wr,
			myBuild: this.vsPlayer?.build ?? this.raw[0]?.build ?? null,
			myTraits: traitsFor(me),
			enemyTraits: traitsFor(enemy),
			sd: this.sd
		}) : null;
		if (this.current) this.current = {
			...this.current,
			opponentKey: enemy.key,
			lanePlan: this.lanePlan
		};
	}
	/** Lê as partidas dos Monos (as novas; o resto está em disco). A build contra o oponente melhora conforme chegam. */
	loadMonos(id, championKey, players) {
		this.samples = [];
		this.monosLeft = this.monos ? players.length : 0;
		if (!this.monos) return;
		this.monosReady = Promise.all(players.map(async (player, i) => {
			const games = await this.monos.games(player, championKey).catch(() => []);
			if (this.wanted !== id) return;
			this.samples[i] = {
				player,
				games
			};
			this.monosLeft--;
			this.refreshMonos();
		})).then(() => void 0);
	}
	refreshMonos() {
		if (!this.current) return;
		if (!this.opponent) return this.reassemble();
		const champs = this.getChampions();
		const me = champs.find((c) => c.key === this.current.championKey);
		const enemy = champs.find((c) => c.key === this.opponent);
		this.vsPlayer = this.pickFromMonos();
		if (me && enemy) this.refreshPlan(me, enemy);
		this.current = {
			...this.current,
			monoProgress: this.progress()
		};
		this.reassemble(true);
	}
	progress() {
		const total = this.monos ? this.raw.length : 0;
		return this.opponent && this.monosLeft > 0 ? {
			done: total - this.monosLeft,
			total
		} : null;
	}
	/** O que os Monos fazem contra o oponente de agora, com o que já foi lido. */
	pickFromMonos() {
		const cur = this.current;
		if (!cur?.lane || !this.opponent || !this.sd || this.mode !== "SR") return null;
		const champs = this.getChampions();
		const enemy = champs.find((c) => c.key === this.opponent);
		const samples = this.samples.filter(Boolean);
		const pick = enemy && monoPick(samples, {
			lane: cur.lane,
			opponentKey: this.opponent,
			enemies: this.enemyLanes
		}, champs, this.sd);
		if (!pick) return null;
		this.vsScope = pick.inScope;
		return {
			id: "vs",
			kind: "Vs oponente",
			playRate: null,
			proStreamer: null,
			vsComp: null,
			name: `Monos vs ${enemy.name}`,
			tag: "",
			alias: null,
			region: `${pick.evidence.players.length} Monos`,
			tier: "",
			lp: 0,
			games: pick.build.games,
			winRate: pick.build.winRate ?? 0,
			rank: 0,
			build: pick.build,
			runeOptions: pick.runeOptions,
			evidence: pick.evidence,
			monos: monoSummaries(samples, cur.lane, pick.inScope, this.sd)
		};
	}
	/** Inimigos atuais (Draft ou partida): a build "Melhor vs comp" depende deles. */
	setEnemies(keys, lanes = {}) {
		const sorted = [...keys].filter(Boolean).sort();
		if (sorted.join(",") === this.enemyKeys.join(",") && JSON.stringify(lanes) === JSON.stringify(this.enemyLanes)) return;
		this.enemyKeys = sorted;
		this.enemyLanes = lanes;
		if (this.opponent && this.samples.length) this.refreshMonos();
		else this.reassemble();
	}
	/**
	* A favorita (ou a build vs oponente) mudou: monta a lista de novo, mantendo a
	* build selecionada. Com `preferVs`, a build "Vs oponente" que acabou de chegar
	* vira a selecionada se você ainda não escolheu nem importou nenhuma.
	*/
	reassemble(preferVs = false) {
		if (!this.current || this.current.loading) return;
		const prevIdx = this.selected;
		const prevId = this.selectedPlayer()?.id;
		const players = this.assemble(this.current.championKey);
		this.current = {
			...this.current,
			players,
			styles: this.styles
		};
		const pin = this.pinnedIndex(this.current.championKey, players);
		const idx = players.findIndex((p) => p.id === prevId);
		const vsIdx = players.findIndex((p) => p.id === "vs");
		this.selected = pin >= 0 ? pin : preferVs && vsIdx >= 0 && prevIdx === 0 && prevId !== "favorite" ? vsIdx : idx >= 0 ? idx : 0;
		this.onBuilds(this.current);
	}
	pinnedIndex(championKey, players) {
		return this.pinned?.championKey === championKey ? players.findIndex((p) => p.id === this.pinned.player.id) : -1;
	}
	pin(championKey, player) {
		if (player) this.pinned = {
			championKey,
			player
		};
	}
	assemble(championKey) {
		const list = this.assembleList(championKey).map((p) => {
			const b = p.runeOptions?.find((o) => o.runes && keystone(o.runes) === this.runeChoice.get(p.id));
			return b ? {
				...p,
				build: b
			} : p;
		});
		const pin = this.pinned?.championKey === championKey ? this.pinned.player : null;
		if (pin && this.mode === "SR" && ![
			"Favorita",
			"Vs oponente",
			"Estilo"
		].includes(pin.kind) && !list.some((p) => p.id === pin.id)) list.push(pin);
		return list.map((p) => this.withStats(p));
	}
	/** Contas do detalhe. Na recomendada já escolhida ficam as do momento da escolha, como a build. */
	withStats(p, fresh = false) {
		const { sd, mode } = this;
		const lane = this.current?.lane;
		if (!p.build || !sd || !lane || mode !== "SR") return p;
		const champs = this.getChampions();
		const enemies = this.enemyKeys.map((k) => champs.find((c) => c.key === k)).filter((c) => !!c);
		const out = {
			...p,
			hints: situationalHints(p.build.situational, enemies, sd)
		};
		if (p.id === "vs" && p.stats && !fresh) return out;
		const samples = this.samples.filter(Boolean);
		const all = samples.flatMap((s) => s.games).filter((g) => g.lane === lane);
		if (!isPlayerBuild(p)) return all.length ? {
			...out,
			stats: buildStats(p.build, p.id === "vs" ? all.filter(this.vsScope) : all, all, hasItemOrder(p), sd)
		} : out;
		const own = samples.find((s) => s.player.id === p.id.replace(/^bestwr-/, ""))?.games.filter((g) => g.lane === lane) ?? [];
		return {
			...out,
			stats: own.length ? {
				...buildStats(p.build, own, own, true, sd),
				vsGames: own.filter((g) => g.enemies[lane] === this.opponent).length
			} : void 0
		};
	}
	assembleList(championKey) {
		this.styles = [];
		const champs = this.getChampions();
		const fav = this.getFavorite(championKey);
		if (this.mode !== "SR") return [...assembleBuilds([], fav, [], this.sd), ...this.raw];
		const enemies = this.enemyKeys.map((k) => champs.find((c) => c.key === k)).filter((c) => !!c);
		const list = assembleBuilds(this.raw, fav, enemies, this.sd);
		if (this.vsPlayer) {
			const pin = this.pinned?.championKey === championKey && this.pinned.player.id === "vs" && this.pinned.player.name === this.vsPlayer.name ? this.pinned.player : null;
			list.splice(fav ? 1 : 0, 0, pin ?? this.vsPlayer);
		}
		const champ = champs.find((c) => c.key === championKey);
		const found = champ ? buildStyles(this.raw, champ, this.sd) : {
			styles: [],
			players: []
		};
		this.styles = adviseStyles(found.styles, enemies);
		list.push(...found.players);
		return list.map(({ variants: _v, ...p }) => p);
	}
	/** Salva (ou remove, se já for) a build da posição como favorita do campeão. */
	favoritePayload(index) {
		const b = this.current;
		const p = b?.players[index];
		if (!b || !p?.build) return null;
		if (p.kind === "Favorita") return {
			championKey: b.championKey,
			fav: null
		};
		const label = p.kind === "Mais popular" || p.kind === "Maior WR" ? `${p.kind}${p.kind === "Maior WR" ? ` (${p.alias ?? p.name})` : ""}` : p.alias ?? p.name;
		return {
			championKey: b.championKey,
			fav: {
				label,
				build: p.build,
				savedAt: Date.now()
			}
		};
	}
	getBuilds() {
		return this.current;
	}
	getSelected() {
		return this.selected;
	}
	selectPlayer(index) {
		const n = this.current?.players.length ?? 0;
		if (n === 0) return;
		this.selected = (index % n + n) % n;
		this.pin(this.current.championKey, this.selectedPlayer());
		this.onBuilds(this.current);
	}
	/** Troca a runa da build por outra que os Monos também usam; os itens acompanham. */
	chooseRune(index, rune) {
		const p = this.current?.players[index];
		const build = p?.runeOptions?.find((o) => o.runes && keystone(o.runes) === rune);
		if (!p || !build) return;
		this.runeChoice.set(p.id, rune);
		const next = this.withStats({
			...p,
			build
		}, true);
		if (this.pinned?.championKey === this.current.championKey && this.pinned.player.id === p.id) this.pin(this.current.championKey, next);
		this.current = {
			...this.current,
			players: this.current.players.map((x, i) => i === index ? next : x)
		};
		this.onBuilds(this.current);
	}
	selectedPlayer() {
		return this.current?.players[this.selected] ?? null;
	}
	/** Escolhe o estilo. Se o campeão já está travado, runas e loja acompanham (se a importação automática estiver ligada). */
	async chooseStyle(id) {
		const cur = this.current;
		const idx = cur?.players.findIndex((p) => p.id === `style-${id}`) ?? -1;
		if (!cur || idx < 0) return;
		this.selectPlayer(idx);
		const s = this.getSettings();
		if (this.selecting && this.lcu.connected && this.lastLocked?.championKey === cur.championKey && (s.autoImportRunes || s.itemSetInShop)) await this.autoApply(cur.championKey, cur.players[idx]);
	}
	/** Chamado a cada atualização do Draft. */
	onDraft(state) {
		if (!state) {
			this.wanted = null;
			this.selecting = false;
			this.inDraft = false;
			this.autoImported.clear();
			return;
		}
		if (!this.inDraft) {
			this.pinned = null;
			this.runeChoice.clear();
		}
		this.inDraft = true;
		this.selecting = !state.demo;
		this.setEnemies((state.enemies ?? []).map((e) => e.championKey ?? "").filter(Boolean), Object.fromEntries((state.enemies ?? []).filter((e) => e.championKey && e.lane).map((e) => [e.lane, e.championKey])));
		if (state.mode) this.setMode(state.mode);
		const key = state.myChampionKey ?? state.focus?.allyKey ?? null;
		const lane = state.myLane;
		if (key) this.load(key, lane);
		const opp = (state.enemies ?? []).find((e) => e.isLaneOpponent && e.championKey && !e.hover);
		this.setOpponent(opp?.championKey ?? null);
		const me = state.allies.find((a) => a.isMe);
		if (me?.championKey && !me.hover && !state.demo) {
			this.lastLocked = {
				championKey: me.championKey,
				lane
			};
			this.maybeAutoImport(me.championKey, lane);
		}
	}
	/** Carrega (ou reaproveita) os Monos de um campeão. Chamadas simultâneas dividem a mesma busca. */
	load(championKey, lane) {
		const mode = this.mode;
		if (mode !== "SR") lane = null;
		const id = `${mode}:${championKey}:${lane ?? ""}`;
		if (this.inflight?.id === id) return this.inflight.promise;
		if (this.current && this.wanted === id && !this.current.loading && this.current.players.length) return Promise.resolve(this.current);
		this.wanted = id;
		this.selected = 0;
		this.raw = [];
		this.samples = [];
		this.monosLeft = 0;
		this.styles = [];
		if (this.current?.championKey !== championKey) this.runeChoice.clear();
		this.vsPlayer = null;
		this.matchupData = null;
		this.lanePlan = null;
		this.matchupWanted = null;
		const fav = this.getFavorite(championKey);
		this.current = {
			championKey,
			lane,
			players: fav ? this.assemble(championKey) : [],
			loading: true,
			error: null,
			mode,
			opponentKey: this.opponent,
			lanePlan: null
		};
		this.onBuilds(this.current);
		const promise = (async () => {
			const sd = await this.getStatic().catch(() => null);
			if (sd) this.sd = sd;
			const withBuild = (await this.fetchPlayers(championKey, lane, mode)).filter((p) => p.build);
			if (this.wanted === id) this.raw = withBuild;
			const list = this.wanted === id ? this.assemble(championKey) : withBuild;
			const empty = mode === "SR" ? "Nenhum Mono encontrado para este campeão." : `Sem build de ${mode === "ARAM" ? "ARAM" : "Arena"} para este campeão.`;
			const result = {
				championKey,
				lane,
				players: list,
				loading: false,
				error: list.length ? null : (mode === "SR" ? this.otp.lastError : null) ?? empty,
				mode,
				opponentKey: this.opponent,
				lanePlan: this.lanePlan,
				styles: this.wanted === id ? this.styles : []
			};
			if (this.wanted === id) {
				const style = this.getStyle(championKey);
				const styleIdx = style ? list.findIndex((p) => p.id === `style-${style}`) : -1;
				const pin = this.pinnedIndex(championKey, list);
				if (pin >= 0) this.selected = pin;
				else if (styleIdx >= 0) this.selected = styleIdx;
				this.current = result;
				this.onBuilds(result);
				if (mode === "SR") this.loadMonos(id, championKey, withBuild);
				this.loadMatchup();
			}
			return result;
		})().finally(() => {
			if (this.inflight?.id === id) this.inflight = null;
		});
		this.inflight = {
			id,
			promise
		};
		return promise;
	}
	async fetchPlayers(championKey, lane, mode) {
		if (mode !== "SR") {
			const champ = this.getChampions().find((c) => c.key === championKey);
			if (!champ || !this.lola) return [];
			const slug = lolalyticsSlug(champ.id);
			if (mode === "ARAM") return aramPlayers(await this.lola.aram(slug).catch(() => null), this.sd);
			return arenaPlayers(await this.lola.arena(slug).catch(() => null));
		}
		const region = this.lcu.connected ? await this.lcu.getRegion().catch(() => null) : null;
		return this.otp.topPlayers(championKey, lane, region, 10).catch(() => []);
	}
	/** Importa runas + feitiços (+ Item Set, se ativado) do player selecionado. */
	async importSelected(options = {}) {
		const builds = this.current;
		const player = this.selectedPlayer();
		if (!builds || !player?.build) return {
			ok: false,
			applied: [],
			message: "Nenhuma build carregada."
		};
		if (!this.lcu.connected) return {
			ok: false,
			applied: [],
			message: "O cliente do LoL não está conectado."
		};
		this.pin(builds.championKey, player);
		return this.apply(builds.championKey, player, options.itemSet ?? true);
	}
	/** Importa a sua build favorita do campeão (página do campeão no Hub). */
	async importFavorite(championKey) {
		const fav = this.getFavorite(championKey);
		if (!fav) return {
			ok: false,
			applied: [],
			message: "Nenhuma build favorita salva para esse campeão."
		};
		if (!this.lcu.connected) return {
			ok: false,
			applied: [],
			message: "O cliente do LoL não está conectado."
		};
		const player = {
			id: "favorite",
			kind: "Favorita",
			name: fav.label,
			build: fav.build
		};
		return this.apply(championKey, player, true);
	}
	async apply(championKey, player, itemSet) {
		const build = player.build;
		const champName = this.getChampions().find((c) => c.key === championKey)?.name ?? championKey;
		const applied = [];
		const errors = [];
		if (build.runes) await this.lcu.importRunePage(`DRAFT: ${champName}`, build.runes).then(() => applied.push("Runas")).catch((e) => errors.push(`Runas (${e.message})`));
		if (build.spells) {
			const [d, f] = orderSpells(build.spells, this.getSettings().flashKey);
			await this.lcu.setSpells(d, f).then(() => applied.push("Feitiços")).catch(() => void 0);
		}
		if (itemSet) await this.lcu.writeItemSet(championKey, `${champName} • ${player.name} (Draft Companion)`, itemSetBlocks(build), MAP_OF_MODE[this.mode]).then(() => applied.push("Item Set")).catch((e) => errors.push(`Item Set (${e.message})`));
		const ok = applied.length > 0;
		return {
			ok,
			applied,
			message: ok ? `${applied.join(", ")} de ${player.name} aplicados.${errors.length ? ` Falhou: ${errors.join("; ")}.` : ""}` : `Não foi possível importar: ${errors.join("; ") || "nada para aplicar"}.`
		};
	}
	async maybeAutoImport(championKey, lane) {
		const s = this.getSettings();
		if (!s.autoImportRunes && !s.itemSetInShop) return;
		const id = `${championKey}:${lane ?? ""}`;
		if (this.autoImported.has(id)) return;
		this.autoImported.add(id);
		const builds = await this.load(championKey, lane);
		if (this.opponent && this.monosLeft > 0) await Promise.race([this.monosReady, new Promise((r) => setTimeout(r, MONO_WAIT_MS))]);
		if (this.current?.championKey !== championKey) return;
		const player = this.selectedPlayer() ?? builds.players[0];
		if (!player?.build) return;
		this.pin(championKey, player);
		await this.autoApply(championKey, player);
	}
	/** Aplica só o que está ligado nas configurações (runas e/ou loja). */
	async autoApply(championKey, player) {
		const s = this.getSettings();
		if (!player.build) return;
		if (s.autoImportRunes) await this.apply(championKey, player, s.itemSetInShop);
		else await this.lcu.writeItemSet(championKey, `${championKey} • ${player.name}`, itemSetBlocks(player.build), MAP_OF_MODE[this.mode]).catch(() => void 0);
	}
	/** Nova Seleção de Campeões: libera a importação automática de novo. */
	resetAuto() {
		this.autoImported.clear();
	}
};
function itemSetBlocks(b) {
	return [
		{
			type: "Início",
			items: b.startItems
		},
		{
			type: "Core",
			items: [...b.boots ? [b.boots] : [], ...b.coreItems]
		},
		{
			type: "Situacionais",
			items: b.situational
		}
	].filter((blk) => blk.items.length);
}
// electron/services/dataDragon.ts
/**
* Download e cache local do Riot Data Dragon, por patch.
*
* Estrutura em disco (userData/ddragon):
*   meta.json                       -> { version, lastSync }
*   <versão>/data/<arquivo>.json    -> champion, item, runesReforged, summoner
*   cdn/<caminho>                   -> imagens servidas pelo protocolo dd://
*/
var BASE$3 = "https://ddragon.leagueoflegends.com";
var LANGUAGE = "pt_BR";
var DATA_FILES = [
	"champion",
	"item",
	"runesReforged",
	"summoner"
];
/** Atributos que o Data Dragon só traz no texto do item. */
function describedStats(description) {
	const block = (description.split("</stats>")[0] ?? "").replace(/<[^>]+>/g, "");
	const n = (re) => Number(block.match(re)?.[1] ?? 0);
	const haste = n(/(\d+)\s+de Acelera[çc][ãa]o de Habilidade/i);
	const lethality = n(/(\d+)\s+de Letalidade/i);
	const armorPen = n(/(\d+)%\s+de Penetra[çc][ãa]o de Armadura/i);
	const magicPen = n(/(\d+)%\s+de Penetra[çc][ãa]o M[áa]gica/i);
	return {
		...haste ? { haste } : {},
		...lethality ? { lethality } : {},
		...armorPen ? { armorPen } : {},
		...magicPen ? { magicPen } : {}
	};
}
var DataDragon = class {
	fetcher;
	getTtlHours;
	onStatus;
	root;
	status = {
		version: null,
		language: LANGUAGE,
		lastSync: null,
		syncing: false,
		error: null,
		championCount: 0,
		itemCount: 0,
		cacheBytes: 0
	};
	champions = [];
	syncing = null;
	constructor(userDataDir, fetcher, getTtlHours, onStatus = () => {}) {
		this.fetcher = fetcher;
		this.getTtlHours = getTtlHours;
		this.onStatus = onStatus;
		this.root = join(userDataDir, "ddragon");
	}
	getStatus() {
		return this.status;
	}
	getChampions() {
		return this.champions;
	}
	setStatus(patch) {
		this.status = {
			...this.status,
			...patch
		};
		this.onStatus(this.status);
	}
	/** Carrega do cache e só baixa de novo se o TTL venceu (ou se `force`). */
	sync(force = false) {
		this.syncing ??= this.doSync(force).finally(() => {
			this.syncing = null;
		});
		return this.syncing;
	}
	async doSync(force) {
		this.setStatus({
			syncing: true,
			error: null
		});
		const meta = await this.readMeta();
		try {
			if (meta && await this.hasAllFiles(meta.version)) {
				await this.loadFromDisk(meta);
				if (Date.now() - meta.lastSync < this.getTtlHours() * 36e5 && !force) return this.finish();
			}
			const latest = (await this.fetchJson(`${BASE$3}/api/versions.json`))[0];
			if (!latest) throw new Error("Lista de versões vazia");
			if (!meta || meta.version !== latest || !await this.hasAllFiles(latest)) await this.downloadVersion(latest);
			const newMeta = {
				version: latest,
				lastSync: Date.now()
			};
			await this.writeJson(join(this.root, "meta.json"), newMeta);
			await this.loadFromDisk(newMeta);
			await this.pruneOldVersions(latest);
			return this.finish();
		} catch (e) {
			const msg = this.champions.length ? `Sem atualização (usando cache): ${e.message}` : `Falha ao baixar dados do patch: ${e.message}`;
			return this.finish(msg);
		}
	}
	async finish(error = null) {
		this.setStatus({
			syncing: false,
			error,
			cacheBytes: await dirSize(this.root)
		});
		return this.status;
	}
	async downloadVersion(version) {
		const dir = join(this.root, version, "data");
		await mkdir(dir, { recursive: true });
		await Promise.all(DATA_FILES.map(async (f) => {
			const json = await this.fetchJson(`${BASE$3}/cdn/${version}/data/${LANGUAGE}/${f}.json`);
			await this.writeJson(join(dir, `${f}.json`), json);
		}));
	}
	async loadFromDisk(meta) {
		const champ = await this.readData(meta.version, "champion");
		const items = await this.readData(meta.version, "item");
		this.champions = Object.values(champ.data).map((c) => ({
			id: c.id,
			key: c.key,
			name: c.name,
			title: c.title,
			tags: c.tags,
			image: c.image.full,
			info: c.info
		})).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
		this.setStatus({
			version: meta.version,
			lastSync: meta.lastSync,
			championCount: this.champions.length,
			itemCount: Object.keys(items.data).length
		});
	}
	staticCache = null;
	/** Itens, feitiços e runas do patch atual, enxutos para a interface e os motores. */
	async getStatic() {
		const version = this.status.version;
		if (!version) return null;
		if (this.staticCache?.version === version) return this.staticCache;
		try {
			const [items, spells, runes, champs] = await Promise.all([
				this.readData(version, "item"),
				this.readData(version, "summoner"),
				this.readData(version, "runesReforged"),
				this.readData(version, "champion").catch(() => null)
			]);
			const out = {
				version,
				items: {},
				spells: {},
				runes: {},
				abilities: {},
				runeStyle: {},
				champStats: {}
			};
			for (const c of Object.values(champs?.data ?? {})) {
				const st = c.stats;
				if (!st) continue;
				out.champStats[c.key] = {
					range: Number(st.attackrange) || 0,
					ad: Number(st.attackdamage) || 0,
					adPerLevel: Number(st.attackdamageperlevel) || 0,
					as: Number(st.attackspeed) || 0,
					asPerLevel: Number(st.attackspeedperlevel) || 0
				};
			}
			for (const [id, it] of Object.entries(items.data)) {
				const tags = [...it.tags];
				if (/Feridas? Dolorosas?|Ferimentos?|Grievous/i.test(it.description)) tags.push("AntiHeal");
				if (/Letalidade|Lethality/i.test(it.description)) tags.push("Lethality");
				const st = it.stats ?? {};
				const stats = {
					...st.FlatPhysicalDamageMod ? { ad: st.FlatPhysicalDamageMod } : {},
					...st.FlatMagicDamageMod ? { ap: st.FlatMagicDamageMod } : {},
					...st.PercentAttackSpeedMod ? { as: Math.round(st.PercentAttackSpeedMod * 100) } : {},
					...st.FlatCritChanceMod ? { crit: Math.round(st.FlatCritChanceMod * 100) } : {},
					...st.FlatHPPoolMod ? { hp: st.FlatHPPoolMod } : {},
					...st.FlatMPPoolMod ? { mana: st.FlatMPPoolMod } : {},
					...st.FlatArmorMod ? { armor: st.FlatArmorMod } : {},
					...st.FlatSpellBlockMod ? { mr: st.FlatSpellBlockMod } : {},
					...st.PercentLifeStealMod ? { lifesteal: Math.round(st.PercentLifeStealMod * 100) } : {},
					...describedStats(it.description)
				};
				out.items[id] = {
					name: it.name,
					gold: it.gold.total,
					image: it.image.full,
					tags,
					from: (it.from ?? []).map(Number),
					stats,
					sr: it.gold.purchasable !== false && it.maps?.["11"] !== false
				};
			}
			for (const sp of Object.values(spells.data)) out.spells[sp.key] = {
				name: sp.name,
				image: sp.image.full
			};
			for (const style of Array.isArray(runes) ? runes : []) {
				out.runes[style.id] = {
					name: style.name,
					icon: style.icon
				};
				for (const slot of style.slots) for (const r of slot.runes) {
					out.runes[r.id] = {
						name: r.name,
						icon: r.icon
					};
					out.runeStyle[r.id] = style.id;
				}
			}
			this.staticCache = out;
			return out;
		} catch {
			return null;
		}
	}
	champFiles = /* @__PURE__ */ new Map();
	/** Arquivo completo de um campeão (baixado sob demanda e guardado no cache do patch). */
	championFile(championId) {
		const version = this.status.version;
		if (!version || !/^[A-Za-z0-9]+$/.test(championId)) return Promise.resolve(null);
		const cacheKey = `${version}/${championId}`;
		let p = this.champFiles.get(cacheKey);
		if (!p) {
			p = (async () => {
				const file = join(this.root, version, "champion", `${championId}.json`);
				let json;
				try {
					json = JSON.parse(await readFile(file, "utf8"));
				} catch {
					json = await this.fetchJson(`${BASE$3}/cdn/${version}/data/${LANGUAGE}/champion/${championId}.json`);
					await this.writeJson(file, json);
				}
				return json;
			})().catch(() => {
				this.champFiles.delete(cacheKey);
				return null;
			});
			this.champFiles.set(cacheKey, p);
		}
		return p;
	}
	/** Habilidades (Q, W, E, R) de um campeão, baixadas sob demanda e guardadas no cache do patch. */
	async abilities(championId) {
		return ((await this.championFile(championId))?.data[championId]?.spells ?? []).slice(0, 4).map((sp, i) => ({
			key: "QWER"[i],
			name: sp.name,
			image: sp.image.full
		}));
	}
	async passive(championId) {
		const p = (await this.championFile(championId))?.data[championId]?.passive;
		return p ? {
			name: p.name,
			image: p.image.full
		} : null;
	}
	/** Valor de um efeito de habilidade no rank 1 (ex.: requisitos de evolução da Kai'Sa). */
	async spellEffect(championId, spell, effect) {
		const v = (await this.championFile(championId))?.data[championId]?.spells?.[spell]?.effect?.[effect]?.[0];
		return typeof v === "number" && Number.isFinite(v) ? v : null;
	}
	/** Lê um arquivo de dados do patch atual (usado pelos motores das próximas fases). */
	async readData(version, file) {
		return JSON.parse(await readFile(join(this.root, version, "data", `${file}.json`), "utf8"));
	}
	async hasAllFiles(version) {
		try {
			await Promise.all(DATA_FILES.map((f) => stat(join(this.root, version, "data", `${f}.json`))));
			return true;
		} catch {
			return false;
		}
	}
	async readMeta() {
		try {
			const m = JSON.parse(await readFile(join(this.root, "meta.json"), "utf8"));
			return typeof m.version === "string" ? m : null;
		} catch {
			return null;
		}
	}
	async pruneOldVersions(keep) {
		const entries = await readdir(this.root, { withFileTypes: true }).catch(() => []);
		for (const e of entries) if (e.isDirectory() && /^\d+\.\d+\.\d+$/.test(e.name) && e.name !== keep) await rm(join(this.root, e.name), {
			recursive: true,
			force: true
		});
	}
	async fetchJson(url) {
		const res = await this.fetcher(url);
		if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
		return res.json();
	}
	async writeJson(file, data) {
		await mkdir(dirname(file), { recursive: true });
		const tmp = `${file}.tmp`;
		await writeFile(tmp, JSON.stringify(data), "utf8");
		await rename(tmp, file);
	}
	/**
	* Serve uma imagem do CDN com cache em disco. `cdnPath` é o caminho depois de /cdn/,
	* ex.: "15.1.1/img/champion/Azir.png" ou "img/perk-images/Styles/Domination/...".
	*/
	async getImage(cdnPath) {
		const safe = sanitizeCdnPath(cdnPath);
		if (!safe) return null;
		const file = join(this.root, "cdn", ...safe.split("/"));
		try {
			return {
				body: await readFile(file),
				type: mimeFor(file)
			};
		} catch {}
		const res = await this.fetcher(`${BASE$3}/cdn/${safe}`);
		if (!res.ok) return null;
		const body = Buffer.from(await res.arrayBuffer());
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, body);
		return {
			body,
			type: mimeFor(file)
		};
	}
};
/** Só aceita caminhos simples de imagem, sem "..", para não sair da pasta de cache. */
function sanitizeCdnPath(p) {
	const decoded = decodeURIComponent(p).replace(/^\/+/, "");
	if (!/^[A-Za-z0-9._\-/ ]+\.(png|jpg|jpeg|webp)$/i.test(decoded)) return null;
	if (decoded.split("/").some((seg) => seg === ".." || seg === "." || seg === "")) return null;
	const n = normalize$1(decoded);
	if (n.startsWith("..") || n.includes(`..${sep}`)) return null;
	return decoded;
}
function mimeFor(file) {
	if (file.endsWith(".jpg") || file.endsWith(".jpeg")) return "image/jpeg";
	if (file.endsWith(".webp")) return "image/webp";
	return "image/png";
}
async function dirSize(dir) {
	let total = 0;
	const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
	for (const e of entries) {
		const p = join(dir, e.name);
		if (e.isDirectory()) total += await dirSize(p);
		else total += (await stat(p).catch(() => ({ size: 0 }))).size;
	}
	return total;
}
// electron/services/draftEngine.ts
/**
* Motor do Draft: funções puras (sem rede), fáceis de testar.
* O DraftService busca os dados e chama estas funções com tudo em memória.
*/
var ALL_LANES$1 = LANES.map((l) => l.id);
var conditionLabel = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label]));
/** Quantos jogos uma estatística precisa para "valer metade". Amostras pequenas puxam para 50%. */
var SHRINK_GAMES = 300;
var POSITION_TO_LANE = {
	top: "TOP",
	jungle: "JUNGLE",
	middle: "MIDDLE",
	mid: "MIDDLE",
	bottom: "BOTTOM",
	bot: "BOTTOM",
	utility: "UTILITY",
	support: "UTILITY"
};
function parseSession(s, now = Date.now()) {
	const actions = (s.actions ?? []).flat();
	const allyCells = new Set(s.myTeam.map((c) => c.cellId));
	const enemyHover = /* @__PURE__ */ new Map();
	for (const a of actions) if (a.type === "pick" && !a.completed && a.isInProgress && a.championId > 0 && !allyCells.has(a.actorCellId)) enemyHover.set(a.actorCellId, a.championId);
	const toSlot = (c, ally) => {
		const locked = c.championId > 0 ? c.championId : 0;
		const hoverId = ally ? c.championPickIntent ?? 0 : enemyHover.get(c.cellId) ?? 0;
		const id = locked || hoverId;
		return {
			cellId: c.cellId,
			championKey: id > 0 ? String(id) : null,
			hover: !locked && hoverId > 0,
			clientLane: POSITION_TO_LANE[(c.assignedPosition ?? "").toLowerCase()] ?? null,
			name: c.gameName || null
		};
	};
	const allyBans = new Set((s.bans?.myTeamBans ?? []).filter((id) => id > 0).map(String));
	const enemyBans = new Set((s.bans?.theirTeamBans ?? []).filter((id) => id > 0).map(String));
	for (const a of actions) {
		if (a.type !== "ban" || !a.completed || a.championId <= 0) continue;
		(a.isAllyAction ?? allyCells.has(a.actorCellId) ? allyBans : enemyBans).add(String(a.championId));
	}
	const phase = s.timer?.phase ?? "";
	const phaseLabel = phase === "PLANNING" ? "Declarando intenção" : phase === "BAN_PICK" ? banOrPickLabel(actions) : phase === "FINALIZATION" ? "Finalização" : "Seleção de Campeões";
	const left = s.timer?.adjustedTimeLeftInPhase;
	return {
		myCellId: s.localPlayerCellId,
		allies: s.myTeam.map((c) => toSlot(c, true)),
		enemies: s.theirTeam.map((c) => toSlot(c, false)),
		allyBans: [...allyBans],
		enemyBans: [...enemyBans],
		phaseLabel,
		timerEndsAt: !s.timer?.isInfinite && typeof left === "number" && left > 0 ? now + left : null
	};
}
function banOrPickLabel(actions) {
	const current = actions.find((a) => a.isInProgress);
	if (!current) return "Picks e Bans";
	return current.type === "ban" ? "Fase de Bans" : "Fase de Picks";
}
/**
* Distribui campeões nas rotas maximizando a chance conjunta (busca exaustiva, no máximo 5! combinações).
* `fixed` tem prioridade (rota do cliente ou troca manual de Flex).
*/
function assignLanes(slots, dist, fixed) {
	const result = /* @__PURE__ */ new Map();
	const used = /* @__PURE__ */ new Set();
	for (const s of slots) {
		const lane = fixed.get(s.cellId);
		if (lane && !used.has(lane)) {
			result.set(s.cellId, lane);
			used.add(lane);
		}
	}
	const free = ALL_LANES$1.filter((l) => !used.has(l));
	const todo = slots.filter((s) => s.championKey && !result.has(s.cellId));
	let best = {
		score: -1e400,
		lanes: []
	};
	const walk = (i, chosen, score) => {
		if (i === todo.length) {
			if (score > best.score) best = {
				score,
				lanes: [...chosen]
			};
			return;
		}
		for (const lane of free) {
			if (chosen.includes(lane)) continue;
			const p = dist[todo[i].championKey]?.[lane] ?? 0;
			chosen.push(lane);
			walk(i + 1, chosen, score + Math.log(p + .005));
			chosen.pop();
		}
	};
	if (todo.length <= free.length) walk(0, [], 0);
	todo.forEach((s, i) => best.lanes[i] && result.set(s.cellId, best.lanes[i]));
	return result;
}
function compXray(keys, champs) {
	const list = keys.map((k) => champs[k]).filter(Boolean);
	const n = list.length;
	if (n === 0) return {
		champions: 0,
		ad: 0,
		ap: 0,
		cc: 0,
		frontline: 0,
		lateGame: 0,
		style: "—",
		alerts: []
	};
	let ad = 0;
	let ap = 0;
	let cc = 0;
	let front = 0;
	let late = 0;
	const flags = {};
	for (const c of list) {
		const t = traitsFor(c);
		const w = t.front >= 3 ? .5 : 1;
		if (t.dmg === "AD") ad += w;
		else if (t.dmg === "AP") ap += w;
		else {
			ad += w / 2;
			ap += w / 2;
		}
		cc += t.cc;
		front += t.front;
		late += t.late;
		for (const f of t.flags) flags[f] = (flags[f] ?? 0) + 1;
	}
	const dmgTotal = ad + ap || 1;
	const adPct = Math.round(ad / dmgTotal * 100);
	const apPct = 100 - adPct;
	const scale = 5 / n;
	const ccPct = clamp$1(Math.round(cc * scale / 12 * 100), 0, 100);
	const frontPct = clamp$1(Math.round(front * scale / 8 * 100), 0, 100);
	const latePct = clamp$1(Math.round(late / n / 3 * 100), 0, 100);
	const alerts = [];
	if (n >= 3 && adPct >= 75) alerts.push("Precisa de AP");
	if (n >= 3 && apPct >= 75) alerts.push("Precisa de AD");
	if (n >= 3 && !list.some((c) => traitsFor(c).front >= 2)) alerts.push("Falta frontline");
	if (n >= 3 && cc / n < 1.4) alerts.push("Pouco controle de grupo");
	return {
		champions: n,
		ad: adPct,
		ap: apPct,
		cc: ccPct,
		frontline: frontPct,
		lateGame: latePct,
		style: compStyle(flags, late / n, cc / n),
		alerts
	};
}
function compStyle(flags, lateAvg, ccAvg) {
	const top = [
		["Dive", flags.dive ?? 0],
		["Pick-off", flags.pick ?? 0],
		["Poke", flags.poke ?? 0],
		["Teamfight", (flags.engage ?? 0) + (ccAvg >= 2 ? 1 : 0)]
	].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s]) => s);
	if (lateAvg >= 2) top.push("Scaling");
	else if (lateAvg <= .7) top.push("Early Game");
	return top.length ? top.slice(0, 2).join(" / ") : "Equilibrada";
}
function conditionMet(cond, allyKeys, enemyKeys, champs) {
	const ally = compXray(allyKeys, champs);
	const enemy = compXray(enemyKeys, champs);
	const enemyTraits = enemyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor);
	const allyTraits = allyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor);
	switch (cond) {
		case "VS_FULL_AD": return enemy.champions >= 3 && enemy.ad >= 70;
		case "VS_FULL_AP": return enemy.champions >= 3 && enemy.ap >= 70;
		case "VS_AP_DIVE": return enemy.champions >= 2 && (enemyTraits.filter((t) => t.flags.includes("dive")).length >= 2 || enemy.champions >= 3 && enemy.ap >= 60);
		case "VS_TANKS": return enemyTraits.filter((t) => t.front >= 2).length >= 2;
		case "VS_HEAL": return enemyTraits.filter((t) => t.flags.includes("heal")).length >= 2;
		case "TEAM_NEEDS_AP": return ally.champions >= 2 && ally.ad >= 70;
		case "TEAM_NEEDS_AD": return ally.champions >= 2 && ally.ap >= 70;
		case "TEAM_NEEDS_FRONTLINE": return ally.champions >= 2 && !allyTraits.some((t) => t.front >= 2);
		case "TEAM_NEEDS_CC": return ally.champions >= 2 && allyTraits.reduce((s, t) => s + t.cc, 0) / allyTraits.length < 1.5;
	}
}
function classifyMatchup(wr) {
	if (wr === null) return "UNKNOWN";
	const r = Math.round(wr * 10) / 10;
	if (r >= 52) return "ALLY";
	if (r <= 48.4) return "ENEMY";
	return "SKILL";
}
function shrink(wrNorm, n) {
	return 50 + (wrNorm - 50) * (n / (n + SHRINK_GAMES));
}
function clamp$1(v, min = 0, max = 100) {
	return Math.min(max, Math.max(min, v));
}
var WEIGHTS = {
	lane: .35,
	vsTeam: .25,
	comp: .25,
	meta: .15,
	enemyPartner: 0,
	myPartner: 0
};
/** Na rota de baixo, os dois suportes (ou ADCs) têm peso próprio. */
var BOT_WEIGHTS = {
	lane: .3,
	vsTeam: .1,
	comp: .15,
	meta: .1,
	enemyPartner: .15,
	myPartner: .2
};
/** Os números que a tela compara entre os campeões da pool. */
function pickSignals(championKey, ctx, stats) {
	const lane = ctx.myLane;
	if (!lane) return [];
	const partner = lane === "BOTTOM" ? "UTILITY" : lane === "UTILITY" ? "BOTTOM" : null;
	const avg = stats.laneList(lane)?.avgWr ?? 50;
	const team = stats.team(championKey, lane);
	const vs = (s) => {
		const table = s.lane ? stats.counters(championKey, lane, s.lane) : null;
		const e = table?.vs[s.championKey];
		return table && e ? {
			wr: normalizeWr(e.vsWr, table.avgWr),
			n: e.n
		} : null;
	};
	const withAlly = (s) => {
		const e = s.lane ? team?.byLane[s.lane]?.[s.championKey] : void 0;
		return e ? {
			wr: normalizeWr(e.vsWr, avg),
			n: e.n
		} : null;
	};
	const signal = (id, slots, read) => {
		const rows = slots.map(read).filter((r) => r !== null && Number.isFinite(r.wr) && r.n >= 30);
		return {
			id,
			keys: slots.map((s) => s.championKey),
			wr: rows.length ? round1$2(rows.reduce((a, r) => a + r.wr, 0) / rows.length) : null,
			games: rows.reduce((a, r) => a + r.n, 0)
		};
	};
	const enemies = ctx.enemies.filter((s) => s.championKey);
	const allies = ctx.allies.filter((s) => s.championKey && !s.isMe);
	return [
		signal("lane", enemies.filter((s) => s.isLaneOpponent), vs),
		...partner ? [signal("enemyPartner", enemies.filter((s) => s.lane === partner), vs), signal("myPartner", allies.filter((s) => s.lane === partner), withAlly)] : [],
		signal("allies", allies.filter((s) => !s.hover), withAlly),
		signal("enemies", enemies, vs)
	];
}
function scoreCandidate(championKey, ctx, stats, entry) {
	const lane = ctx.myLane;
	const champ = ctx.champs[championKey];
	const reasons = [];
	const breakdown = {
		comp: null,
		vsTeam: null,
		lane: null,
		meta: null,
		vsTeamDelta: null,
		laneWr: null,
		laneGames: 0,
		tierBonus: 0
	};
	const allyKeys = ctx.allies.filter((s) => !s.isMe && s.championKey && !s.hover).map((s) => s.championKey);
	const enemyKeys = ctx.enemies.filter((s) => s.championKey).map((s) => s.championKey);
	if (lane) {
		const list = stats.laneList(lane);
		const meta = list?.champions[championKey];
		let ownWr = null;
		if (list && meta) {
			ownWr = meta.wr;
			breakdown.meta = clamp$1(50 + (shrink(normalizeWr(meta.wr, list.avgWr), meta.games) - 50) * 6);
			if (meta.pctLane < 3) {
				breakdown.meta = clamp$1(breakdown.meta - 15);
				reasons.push("Pouco jogado nesta rota");
			}
		}
		const deltas = [];
		for (const enemy of ctx.enemies) {
			if (!enemy.championKey || !enemy.lane) continue;
			const table = stats.counters(championKey, lane, enemy.lane);
			const e = table?.vs[enemy.championKey];
			if (!table || !e) continue;
			const norm = normalizeWr(e.vsWr, table.avgWr);
			const adj = shrink(norm, e.n);
			deltas.push(adj - 50);
			if (enemy.isLaneOpponent) {
				breakdown.laneWr = round1$2(norm);
				breakdown.laneGames = e.n;
				breakdown.lane = clamp$1(50 + (adj - 50) * 5);
				const opp = ctx.champs[enemy.championKey]?.name ?? "oponente";
				if (adj >= 51) reasons.push(`Bom vs ${opp}`);
				else if (adj <= 49) reasons.push(`Sofre vs ${opp}`);
			}
		}
		if (deltas.length) {
			const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
			breakdown.vsTeamDelta = round1$2(avg);
			breakdown.vsTeam = clamp$1(50 + avg * 6);
		}
		const team = stats.team(championKey, lane);
		const syn = [];
		for (const ally of ctx.allies) {
			if (ally.isMe || !ally.championKey || ally.hover || !ally.lane) continue;
			const e = team?.byLane[ally.lane]?.[ally.championKey];
			if (!e || ownWr === null) continue;
			syn.push(shrink(50 + (e.vsWr - ownWr), e.n) - 50);
		}
		const gaps = gapBonus(champ, allyKeys, ctx.champs, reasons);
		if (syn.length || gaps !== 0) {
			const avg = syn.length ? syn.reduce((a, b) => a + b, 0) / syn.length : 0;
			if (avg >= 1) reasons.push("Forte sinergia");
			breakdown.comp = clamp$1(50 + avg * 5 + gaps);
		}
	}
	const signals = pickSignals(championKey, ctx, stats);
	const partnerScore = (id) => {
		const s = signals.find((x) => x.id === id);
		return s && s.wr !== null ? clamp$1(50 + (shrink(s.wr, s.games) - 50) * 5) : null;
	};
	const parts = {
		...breakdown,
		enemyPartner: partnerScore("enemyPartner"),
		myPartner: partnerScore("myPartner")
	};
	const weights = lane === "BOTTOM" || lane === "UTILITY" ? BOT_WEIGHTS : WEIGHTS;
	let total = 0;
	let weight = 0;
	for (const [k, w] of Object.entries(weights)) {
		const v = parts[k];
		if (v === null) continue;
		total += v * w;
		weight += w;
	}
	let score = weight ? total / weight : 50;
	let met = null;
	if (entry) {
		if (entry.tier === 1) breakdown.tierBonus = 8;
		else if (entry.tier === 2) breakdown.tierBonus = 3;
		else {
			const conds = entry.conditions;
			met = conds.length > 0 && conds.some((c) => conditionMet(c, allyKeys, enemyKeys, ctx.champs));
			breakdown.tierBonus = met ? 12 : -8;
			const label = conds.map((c) => conditionLabel[c]).join(" / ");
			if (conds.length) reasons.unshift(met ? `${label} ✓` : `Aguardando: ${label}`);
		}
		score += breakdown.tierBonus;
	}
	return {
		championKey,
		score: Math.round(clamp$1(score)),
		breakdown,
		tier: entry?.tier ?? null,
		reasons: [...new Set(reasons)].slice(0, 3),
		signals,
		conditionMet: met
	};
}
function gapBonus(champ, allyKeys, champs, reasons) {
	if (!champ || allyKeys.length < 2) return 0;
	const ally = compXray(allyKeys, champs);
	const t = traitsFor(champ);
	let bonus = 0;
	if (ally.ad >= 70) {
		if (t.dmg === "AP") bonus += 15, reasons.push("Time precisa de AP");
		else if (t.dmg === "AD" && t.front < 3) bonus -= 8;
	}
	if (ally.ap >= 70) {
		if (t.dmg === "AD") bonus += 15, reasons.push("Time precisa de AD");
		else if (t.dmg === "AP" && t.front < 3) bonus -= 8;
	}
	const allyTraits = allyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor);
	if (!allyTraits.some((a) => a.front >= 2) && t.front >= 2) bonus += 12, reasons.push("Traz frontline");
	if (allyTraits.reduce((s, a) => s + a.cc, 0) / allyTraits.length < 1.5 && t.cc >= 2) bonus += 6, reasons.push("Traz CC");
	return bonus;
}
function round1$2(v) {
	return Math.round(v * 10) / 10;
}
function poolCandidates(pool, lane, unavailable) {
	const free = pool.filter((e) => !unavailable.has(e.championKey));
	if (!lane) return free;
	return free.filter((e) => e.lanes.length === 0 || e.lanes.includes(lane));
}
/** Campeões mais jogados na rota (base da aba Meta Geral). */
function metaCandidates(list, unavailable, limit = 20) {
	if (!list) return [];
	return Object.entries(list.champions).filter(([cid, e]) => e.pctLane >= 10 && e.games >= 1e3 && !unavailable.has(cid)).sort((a, b) => b[1].pr - a[1].pr).slice(0, limit).map(([cid]) => cid);
}
function rank(recs) {
	return [...recs].sort((a, b) => b.score - a.score || (a.tier ?? 9) - (b.tier ?? 9));
}
var TIER_WEIGHT = {
	1: 1,
	2: .6,
	3: .3
};
/** Peso do seu histórico no ban: puxado para 50% com poucos jogos; negativo quando você costuma ganhar. */
function personalPain(p) {
	if (!p) return 0;
	return (50 - (p.wins + 2) / (p.games + 4) * 100) * .4;
}
/** Campeões que mais counteram a sua pool na sua rota, ponderados pelo quanto aparecem. */
function suggestBans(pool, lane, stats, unavailable, champs, limit = 3, personal = {}) {
	if (!lane) return [];
	const list = stats.laneList(lane);
	const mine = pool.filter((e) => e.lanes.length === 0 || e.lanes.includes(lane)).sort((a, b) => a.tier - b.tier).slice(0, 5);
	const poolKeys = new Set(pool.map((e) => e.championKey));
	const threat = /* @__PURE__ */ new Map();
	for (const entry of mine) {
		const table = stats.counters(entry.championKey, lane, lane);
		if (!table) continue;
		for (const [cid, e] of Object.entries(table.vs)) {
			if (unavailable.has(cid) || poolKeys.has(cid)) continue;
			const norm = normalizeWr(e.vsWr, table.avgWr);
			const pain = 50 - shrink(norm, e.n);
			if (pain <= 0) continue;
			const t = threat.get(cid) ?? {
				score: 0,
				worst: null
			};
			t.score += pain * TIER_WEIGHT[entry.tier];
			if (!t.worst || norm < t.worst.wr) t.worst = {
				key: entry.championKey,
				wr: round1$2(norm)
			};
			threat.set(cid, t);
		}
	}
	const pr = (cid) => list?.champions[cid]?.pr ?? .5;
	const own = (cid) => personal[cid] && personal[cid].games >= 3 ? personal[cid] : null;
	for (const cid of Object.keys(personal)) if (own(cid) && !unavailable.has(cid) && !poolKeys.has(cid) && !threat.has(cid)) threat.set(cid, {
		score: 0,
		worst: null
	});
	const ranked = [...threat.entries()].map(([cid, t]) => ({
		cid,
		...t,
		final: (t.score + personalPain(own(cid))) * Math.sqrt(Math.max(pr(cid), .1))
	})).filter((r) => r.final > 0);
	ranked.sort((a, b) => b.final - a.final);
	if (ranked.length === 0 && list) return Object.entries(list.champions).filter(([cid, e]) => !unavailable.has(cid) && e.pctLane >= 10 && e.games >= 1e3).map(([cid, e]) => ({
		cid,
		v: (normalizeWr(e.wr, list.avgWr) - 50) * Math.sqrt(e.pr)
	})).sort((a, b) => b.v - a.v).slice(0, limit).map(({ cid }) => ({
		championKey: cid,
		reason: "Forte no meta da sua rota"
	}));
	return ranked.slice(0, limit).map((r) => ({
		championKey: r.cid,
		personal: personal[r.cid] ? {
			wins: personal[r.cid].wins,
			losses: personal[r.cid].games - personal[r.cid].wins
		} : null,
		reason: own(r.cid)?.hard ? `Te dá trabalho${r.worst ? ` e countera ${champs[r.worst.key]?.name ?? "sua pool"}` : ""}` : r.worst ? `Countera ${champs[r.worst.key]?.name ?? "sua pool"} (${r.worst.wr.toFixed(1).replace(".", ",")}%)` : "Você costuma perder para ele"
	}));
}
function laneMatchups(allies, enemies, stats) {
	return ALL_LANES$1.map((lane) => {
		const ally = allies.find((s) => s.lane === lane && s.championKey);
		const enemy = enemies.find((s) => s.lane === lane && s.championKey);
		const info = {
			lane,
			allyKey: ally?.championKey ?? null,
			enemyKey: enemy?.championKey ?? null,
			wr: null,
			games: 0,
			verdict: "UNKNOWN"
		};
		if (!ally?.championKey || !enemy?.championKey) return info;
		const table = stats.counters(ally.championKey, lane, lane);
		const e = table?.vs[enemy.championKey];
		if (!table || !e) return info;
		info.wr = round1$2(normalizeWr(e.vsWr, table.avgWr));
		info.games = e.n;
		info.verdict = classifyMatchup(info.wr);
		return info;
	});
}
// electron/services/botLane.ts
/**
* Análise 2v2 da rota de baixo: você contra o ADC e o suporte inimigos,
* a sua dupla jogando junta e a dupla deles jogando junta (Lolalytics).
*/
var MIN_GAMES = 30;
var MIN_PICK_GAMES = 2e3;
var round1$1 = (n) => Math.round(n * 10) / 10;
function partnerLane(role) {
	return role === "BOTTOM" ? "UTILITY" : "BOTTOM";
}
/** Campeão de uma rota (travado ou hover). */
function inLane(slots, lane, skipMe = true) {
	return slots.find((s) => s.lane === lane && s.championKey && (!skipMe || !s.isMe)) ?? null;
}
function slugOf$1(champs, key) {
	const c = key ? champs[key] : void 0;
	return c ? lolalyticsSlug(c.id) : null;
}
function entry(table, key, avg) {
	const e = key ? table?.vs[key] : void 0;
	if (!e || !Number.isFinite(e.vsWr) || e.n < MIN_GAMES) return null;
	return {
		wr: round1$1(e.vsWr - (avg - 50)),
		games: e.n
	};
}
function teamEntry(table, lane, key, avg) {
	const e = key ? table?.byLane[lane]?.[key] : void 0;
	if (!e || !Number.isFinite(e.vsWr) || e.n < MIN_GAMES) return null;
	return {
		wr: round1$1(e.vsWr - (avg - 50)),
		games: e.n
	};
}
/** Média das linhas; a sinergia da dupla deles conta a favor de quem está contra. */
function botLaneScore(lines) {
	if (!lines.length) return null;
	const deltas = lines.map((l) => l.id === "theirDuo" ? 50 - l.wr : l.wr - 50);
	return round1$1(50 + deltas.reduce((a, b) => a + b, 0) / deltas.length);
}
/** Dica curta a partir dos números (a linha que mais pesa decide). */
function botLaneTip(lines, champs) {
	if (!lines.length) return null;
	const name = (k) => champs[k]?.name ?? "?";
	const pct = (n) => `${n.toFixed(1).replace(".", ",")}%`;
	const signed = lines.map((l) => ({
		l,
		d: l.id === "theirDuo" ? 50 - l.wr : l.wr - 50
	}));
	if (lines.length >= 3 && signed.every((x) => x.d >= .5)) return "Os números estão a seu favor: bot bom para jogar agressivo cedo.";
	if (lines.length >= 3 && signed.every((x) => x.d <= -.5)) return "Os números estão contra você: farme seguro, jogue pelo seu time e espere o jungle.";
	const worst = [...signed].sort((a, b) => a.d - b.d)[0];
	const best = [...signed].sort((a, b) => b.d - a.d)[0];
	const { l, d } = Math.abs(worst.d) >= Math.abs(best.d) ? worst : best;
	if (Math.abs(d) < 1) return "Bot equilibrado: quem acertar as trocas e o nível 2 sai na frente.";
	if (d < 0) {
		if (l.id === "vsAdc") return `Você perde a lane contra ${name(l.keys[1])} (${pct(l.wr)}): farme seguro e troque só com o seu parceiro por perto.`;
		if (l.id === "vsSup") return `O problema é ${name(l.keys[1])} (${pct(l.wr)}): jogue com cuidado quando estiver na lane.`;
		if (l.id === "duo") return `A sua dupla rende pouco junta (${pct(l.wr)}): joguem com calma e esperem o jungle.`;
		return `A dupla deles funciona bem junta (${pct(l.wr)}): evite brigar 2v2 cedo.`;
	}
	if (l.id === "vsAdc") return `Você ganha a lane contra ${name(l.keys[1])} (${pct(l.wr)}): procure trocas cedo.`;
	if (l.id === "vsSup") return `Você joga bem contra ${name(l.keys[1])} (${pct(l.wr)}): aproveite os erros.`;
	if (l.id === "duo") return `A sua dupla funciona muito bem junta (${pct(l.wr)}): joguem agressivo no 2v2.`;
	return `A dupla deles rende pouco junta (${pct(l.wr)}): pressione cedo.`;
}
function topPicks(map, avg, skip, best, count) {
	if (!map) return [];
	return Object.entries(map).filter(([k, e]) => !skip.has(k) && e.n >= MIN_PICK_GAMES && Number.isFinite(e.vsWr)).map(([k, e]) => ({
		championKey: k,
		wr: round1$1(e.vsWr - (avg - 50)),
		games: e.n
	})).filter((p) => best ? p.wr > 50 : p.wr < 50).sort((a, b) => best ? b.wr - a.wr : a.wr - b.wr).slice(0, count);
}
async function analyzeBotLane(input, stats, champs) {
	const { myLane, myKey, allies, enemies, unavailable } = input;
	if (!myKey || myLane !== "BOTTOM" && myLane !== "UTILITY") return null;
	const role = myLane;
	const other = partnerLane(role);
	const mySlug = slugOf$1(champs, myKey);
	if (!mySlug) return null;
	const partner = inLane(allies, other)?.championKey ?? null;
	const enemyAdc = inLane(enemies, "BOTTOM")?.championKey ?? null;
	const enemySup = inLane(enemies, "UTILITY")?.championKey ?? null;
	const enemyOtherLane = role === "BOTTOM" ? enemySup : enemyAdc;
	const theirAnchor = enemyAdc && enemySup ? enemyAdc : null;
	const [vsSame, vsOther, myTeam, theirTeam] = await Promise.all([
		stats.counters(mySlug, role, role).catch(() => null),
		stats.counters(mySlug, role, other).catch(() => null),
		stats.team(mySlug, role).catch(() => null),
		theirAnchor ? stats.team(slugOf$1(champs, theirAnchor), "BOTTOM").catch(() => null) : Promise.resolve(null)
	]);
	const avg = vsSame?.avgWr ?? vsOther?.avgWr ?? 50;
	const lines = [];
	const adcLine = entry(role === "BOTTOM" ? vsSame : vsOther, enemyAdc, avg);
	if (adcLine && enemyAdc) lines.push({
		id: "vsAdc",
		keys: [myKey, enemyAdc],
		...adcLine
	});
	const supLine = entry(role === "BOTTOM" ? vsOther : vsSame, enemySup, avg);
	if (supLine && enemySup) lines.push({
		id: "vsSup",
		keys: [myKey, enemySup],
		...supLine
	});
	const duo = teamEntry(myTeam, other, partner, avg);
	if (duo && partner) lines.push({
		id: "duo",
		keys: [myKey, partner],
		...duo
	});
	const theirs = enemyAdc && enemySup ? teamEntry(theirTeam, "UTILITY", enemySup, avg) : null;
	if (theirs && enemyAdc && enemySup) lines.push({
		id: "theirDuo",
		keys: [enemyAdc, enemySup],
		...theirs
	});
	const skip = new Set(unavailable);
	for (const s of [...allies, ...enemies]) if (s.championKey) skip.add(s.championKey);
	skip.add(myKey);
	const bestPartners = allies.find((a) => a.lane === other && a.championKey && !a.hover) ? [] : topPicks(myTeam?.byLane[other], avg, skip, true, 4);
	const threats = enemyOtherLane ? [] : topPicks(vsOther?.vs, avg, skip, false, 3);
	const score = botLaneScore(lines);
	return {
		role,
		me: myKey,
		partner,
		enemyAdc,
		enemySup,
		lines,
		score,
		verdict: classifyMatchup(score),
		tip: botLaneTip(lines, champs),
		bestPartners,
		threats
	};
}
// electron/services/draftService.ts
/**
* Liga a sessão da Seleção de Campeões (LCU) ao motor do Draft.
*
* A cada mudança: monta o 5v5 na hora (rotas + Raio-X) e, em seguida, busca as
* estatísticas que faltam e recalcula as recomendações. Atualizações rápidas em
* sequência são agrupadas, e resultados de uma sessão antiga são descartados.
*/
var ALL_LANES = LANES.map((l) => l.id);
var DEBOUNCE_MS = 200;
var DraftService = class {
	stats;
	getChampions;
	getPool;
	onState;
	getMatches;
	session = null;
	demo = false;
	enemyLaneOverrides = /* @__PURE__ */ new Map();
	state = null;
	generation = 0;
	timer = null;
	dist = {};
	mode = "SR";
	constructor(stats, getChampions, getPool, onState, getMatches = () => []) {
		this.stats = stats;
		this.getChampions = getChampions;
		this.getPool = getPool;
		this.onState = onState;
		this.getMatches = getMatches;
	}
	getState() {
		return this.state;
	}
	/** Chamado pela LCU. Durante a simulação, ignora sessões reais vazias. */
	setSession(raw) {
		if (raw && raw.benchEnabled) raw = null;
		if (raw) this.demo = false;
		else if (this.demo) return;
		this.applySession(raw);
	}
	applySession(s) {
		if (!s) {
			this.session = null;
			this.enemyLaneOverrides.clear();
			this.generation++;
			this.state = null;
			this.onState(null);
			return;
		}
		this.session = s;
		this.schedule();
	}
	/** Modo da Seleção (pelo mapa da fila). ARAM e Arena não têm rotas nem matchups. */
	setMode(mode) {
		if (mode === this.mode) return;
		this.mode = mode;
		if (this.session) this.schedule(0);
	}
	setEnemyLane(cellId, lane) {
		if (lane) {
			for (const [cell, l] of this.enemyLaneOverrides) if (l === lane) this.enemyLaneOverrides.delete(cell);
			this.enemyLaneOverrides.set(cellId, lane);
		} else this.enemyLaneOverrides.delete(cellId);
		this.schedule(0);
	}
	/** Recalcula (ex.: a pool ou o elo das estatísticas mudou). */
	refresh() {
		if (this.session) this.schedule(0);
	}
	async startDemo() {
		this.demo = true;
		this.enemyLaneOverrides.clear();
		this.applySession(await this.buildDemoSession());
	}
	stopDemo() {
		if (!this.demo) return;
		this.demo = false;
		this.applySession(null);
	}
	schedule(delay = DEBOUNCE_MS) {
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.compute(), delay);
	}
	async compute() {
		const session = this.session;
		if (!session) return;
		const gen = ++this.generation;
		const champs = byKey(this.getChampions());
		const pool = this.getPool();
		if (this.mode !== "SR" && !this.demo) {
			this.emit(simpleModeState(parseSession(session), this.mode, champs));
			return;
		}
		if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution();
		if (gen !== this.generation) return;
		const parsed = parseSession(session);
		const allyLanes = assignLanes(parsed.allies, this.dist, new Map(parsed.allies.filter((a) => a.clientLane).map((a) => [a.cellId, a.clientLane])));
		const enemyFixed = new Map(parsed.enemies.filter((e) => e.clientLane).map((e) => [e.cellId, e.clientLane]));
		for (const [cell, lane] of this.enemyLaneOverrides) enemyFixed.set(cell, lane);
		const enemyLanes = assignLanes(parsed.enemies, this.dist, enemyFixed);
		const me = parsed.allies.find((a) => a.cellId === parsed.myCellId);
		const myLane = allyLanes.get(parsed.myCellId) ?? null;
		const allies = parsed.allies.map((a) => ({
			cellId: a.cellId,
			championKey: a.championKey,
			hover: a.hover,
			lane: allyLanes.get(a.cellId) ?? null,
			laneFromOverride: false,
			laneFromClient: Boolean(a.clientLane),
			isMe: a.cellId === parsed.myCellId,
			isLaneOpponent: false,
			name: a.name
		}));
		const enemies = parsed.enemies.map((e) => {
			const lane = enemyLanes.get(e.cellId) ?? null;
			return {
				cellId: e.cellId,
				championKey: e.championKey,
				hover: e.hover,
				lane,
				laneFromOverride: this.enemyLaneOverrides.has(e.cellId),
				laneFromClient: Boolean(e.clientLane),
				isMe: false,
				isLaneOpponent: Boolean(myLane && lane === myLane),
				name: e.name
			};
		});
		const unavailable = /* @__PURE__ */ new Set([...parsed.allyBans, ...parsed.enemyBans]);
		for (const s of [...allies, ...enemies]) if (s.championKey && !s.isMe && !(s.hover && enemies.includes(s))) unavailable.add(s.championKey);
		const ctx = {
			myCellId: parsed.myCellId,
			myLane,
			allies,
			enemies,
			unavailable,
			champs
		};
		const lockedAllyKeys = allies.filter((a) => a.championKey && (!a.hover || a.isMe)).map((a) => a.championKey);
		const enemyKeys = enemies.filter((e) => e.championKey).map((e) => e.championKey);
		const personal = personalVs$1(this.getMatches());
		const laner = enemies.find((e) => e.isLaneOpponent && e.championKey && !e.hover);
		const base = {
			opponentRecord: laner ? personal[laner.championKey] ?? null : null,
			botLane: this.state?.botLane && this.state.botLane.me === me?.championKey ? this.state.botLane : null,
			active: true,
			demo: this.demo,
			mode: "SR",
			phaseLabel: parsed.phaseLabel,
			timerEndsAt: parsed.timerEndsAt,
			myLane,
			myChampionKey: me?.championKey ?? null,
			allies,
			enemies,
			allyBans: parsed.allyBans,
			enemyBans: parsed.enemyBans,
			matchups: this.state?.matchups ?? [],
			focus: null,
			pool: this.state?.pool ?? [],
			meta: this.state?.meta ?? [],
			bans: this.state?.bans ?? [],
			xray: {
				ally: compXray(lockedAllyKeys, champs),
				enemy: compXray(enemyKeys, champs)
			},
			loadingStats: true,
			statsError: null,
			updatedAt: Date.now()
		};
		this.emit(base);
		const cache = new StatsCache();
		const poolCands = poolCandidates(pool, myLane, unavailable);
		const metaCands = metaCandidates(myLane ? await this.stats.laneList(myLane) : null, unavailable);
		const enemyLanesPresent = [...new Set(enemies.filter((e) => e.championKey && e.lane).map((e) => e.lane))];
		const hasAllies = allies.some((a) => !a.isMe && a.championKey);
		const jobs = [];
		for (const lane of ALL_LANES) jobs.push(cache.loadList(this.stats, lane));
		const candidates = /* @__PURE__ */ new Set([...poolCands.map((e) => e.championKey), ...metaCands]);
		if (me?.championKey) candidates.add(me.championKey);
		if (myLane) {
			for (const key of candidates) {
				const slug = slugOf(champs, key);
				if (!slug) continue;
				for (const vs of enemyLanesPresent) jobs.push(cache.loadCounters(this.stats, key, slug, myLane, vs));
				if (hasAllies) jobs.push(cache.loadTeam(this.stats, key, slug, myLane));
			}
			for (const e of pool.filter((p) => p.lanes.length === 0 || p.lanes.includes(myLane)).slice(0, 8)) {
				const slug = slugOf(champs, e.championKey);
				if (slug) jobs.push(cache.loadCounters(this.stats, e.championKey, slug, myLane, myLane));
			}
		}
		for (const a of allies) {
			if (!a.championKey || !a.lane) continue;
			const slug = slugOf(champs, a.championKey);
			if (slug) jobs.push(cache.loadCounters(this.stats, a.championKey, slug, a.lane, a.lane));
		}
		const botLaneP = analyzeBotLane({
			myLane,
			myKey: me?.championKey ?? null,
			allies,
			enemies,
			unavailable
		}, this.stats, champs).catch(() => null);
		await Promise.allSettled(jobs);
		const botLane = await botLaneP;
		if (gen !== this.generation) return;
		const view = cache.view();
		const poolByKey = new Map(pool.map((e) => [e.championKey, e]));
		const poolRecs = rank(poolCands.map((e) => scoreCandidate(e.championKey, ctx, view, e)));
		const metaRecs = rank(metaCands.map((k) => scoreCandidate(k, ctx, view, null))).slice(0, 12);
		const matchups = laneMatchups(allies, enemies, view);
		const focusKey = me?.championKey ?? poolRecs[0]?.championKey ?? metaRecs[0]?.championKey ?? null;
		let focus = myLane ? matchups.find((m) => m.lane === myLane) ?? null : null;
		if (focus && focusKey && focus.allyKey !== focusKey) focus = laneMatchups(allies.map((a) => a.isMe ? {
			...a,
			championKey: focusKey
		} : a), enemies, view).find((m) => m.lane === myLane) ?? focus;
		else if (!focus && myLane) focus = {
			lane: myLane,
			allyKey: focusKey,
			enemyKey: null,
			wr: null,
			games: 0,
			verdict: "UNKNOWN"
		};
		if (focus && !focus.allyKey) focus = {
			...focus,
			allyKey: focusKey
		};
		this.emit({
			...base,
			matchups,
			focus,
			pool: poolRecs,
			meta: metaRecs,
			bans: suggestBans([...poolByKey.values()], myLane, view, unavailable, champs, 3, personal),
			botLane,
			loadingStats: false,
			statsError: this.stats.lastError,
			updatedAt: Date.now()
		});
	}
	emit(s) {
		this.state = s;
		this.onState(s);
	}
	/** WR de referência (ajustado) da pool na rota principal de cada campeão. */
	async poolReference() {
		const out = {};
		const pool = this.getPool();
		if (pool.length === 0) return out;
		if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution();
		for (const e of pool) {
			const lane = e.lanes[0] ?? bestLane(this.dist[e.championKey]);
			if (!lane) continue;
			const list = await this.stats.laneList(lane);
			const row = list?.champions[e.championKey];
			if (list && row) out[e.championKey] = {
				lane,
				wr: Math.round(normalizeWr(row.wr, list.avgWr) * 10) / 10,
				games: row.games
			};
		}
		return out;
	}
	/** Simulação para ver a tela de Draft sem estar numa fila. */
	async buildDemoSession() {
		if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution();
		const pool = this.getPool();
		const champs = byKey(this.getChampions());
		const laneCount = /* @__PURE__ */ new Map();
		for (const e of pool) for (const l of e.lanes) laneCount.set(l, (laneCount.get(l) ?? 0) + (e.tier === 1 ? 3 : 1));
		const myLane = [...laneCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "MIDDLE";
		const taken = new Set(pool.map((e) => e.championKey));
		const lists = Object.fromEntries(await Promise.all(ALL_LANES.map(async (l) => [l, await this.stats.laneList(l)])));
		const pick = (lane) => {
			const options = Object.entries(lists[lane]?.champions ?? {}).filter(([cid, e]) => e.pctLane >= 40 && !taken.has(cid) && champs[cid]).sort((a, b) => b[1].pr - a[1].pr).slice(0, 10);
			const chosen = options[Math.floor(Math.random() * options.length)]?.[0] ?? Object.keys(champs).find((k) => !taken.has(k));
			taken.add(chosen);
			return chosen;
		};
		const positions = {
			TOP: "top",
			JUNGLE: "jungle",
			MIDDLE: "middle",
			BOTTOM: "bottom",
			UTILITY: "utility"
		};
		const myCell = ALL_LANES.indexOf(myLane);
		const myHover = pool.filter((e) => e.lanes.includes(myLane)).sort((a, b) => a.tier - b.tier)[0]?.championKey;
		const myTeam = ALL_LANES.map((lane, i) => ({
			cellId: i,
			championId: i === myCell || lane === "UTILITY" ? 0 : Number(pick(lane)),
			championPickIntent: i === myCell ? Number(myHover ?? 0) : lane === "UTILITY" ? Number(pick(lane)) : 0,
			assignedPosition: positions[lane]
		}));
		const theirTeam = [...ALL_LANES].sort(() => Math.random() - .5).map((lane, i) => ({
			cellId: 5 + i,
			championId: lane === "UTILITY" && myLane !== "UTILITY" ? 0 : Number(pick(lane)),
			assignedPosition: ""
		}));
		const banIds = Array.from({ length: 6 }, (_, i) => Number(pick(ALL_LANES[i % 5])));
		return {
			localPlayerCellId: myCell,
			myTeam,
			theirTeam,
			bans: {
				myTeamBans: banIds.slice(0, 3),
				theirTeamBans: banIds.slice(3)
			},
			actions: [[{
				actorCellId: myCell,
				championId: Number(myHover ?? 0),
				completed: false,
				isAllyAction: true,
				isInProgress: true,
				type: "pick"
			}]],
			timer: {
				phase: "BAN_PICK",
				adjustedTimeLeftInPhase: 3e4
			}
		};
	}
};
function byKey(list) {
	return Object.fromEntries(list.map((c) => [c.key, c]));
}
function slugOf(champs, key) {
	const c = champs[key];
	return c ? lolalyticsSlug(c.id) : null;
}
function bestLane(d) {
	if (!d) return null;
	return Object.entries(d).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
/** Guarda as respostas já buscadas para o motor ler de forma síncrona. */
var StatsCache = class {
	lists = /* @__PURE__ */ new Map();
	counters = /* @__PURE__ */ new Map();
	teams = /* @__PURE__ */ new Map();
	async loadList(stats, lane) {
		this.lists.set(lane, await stats.laneList(lane));
	}
	async loadCounters(stats, key, slug, lane, vs) {
		const k = `${key}|${lane}|${vs}`;
		if (this.counters.has(k)) return;
		this.counters.set(k, null);
		this.counters.set(k, await stats.counters(slug, lane, vs));
	}
	async loadTeam(stats, key, slug, lane) {
		const k = `${key}|${lane}`;
		if (this.teams.has(k)) return;
		this.teams.set(k, null);
		this.teams.set(k, await stats.team(slug, lane));
	}
	view() {
		return {
			laneList: (lane) => this.lists.get(lane) ?? null,
			counters: (key, lane, vs) => this.counters.get(`${key}|${lane}|${vs}`) ?? null,
			team: (key, lane) => this.teams.get(`${key}|${lane}`) ?? null
		};
	}
};
/** ARAM/Arena: só os times e o seu campeão (sem rotas, matchups nem recomendações). */
function simpleModeState(parsed, mode, champs) {
	const slot = (a, isMe) => ({
		cellId: a.cellId,
		championKey: a.championKey,
		hover: a.hover,
		lane: null,
		laneFromOverride: false,
		laneFromClient: false,
		isMe,
		isLaneOpponent: false,
		name: a.name
	});
	const allies = parsed.allies.map((a) => slot(a, a.cellId === parsed.myCellId));
	const enemies = parsed.enemies.map((e) => slot(e, false));
	const me = allies.find((a) => a.isMe);
	const lockedAllyKeys = allies.filter((a) => a.championKey && (!a.hover || a.isMe)).map((a) => a.championKey);
	const enemyKeys = enemies.filter((e) => e.championKey).map((e) => e.championKey);
	return {
		active: true,
		demo: false,
		mode,
		phaseLabel: parsed.phaseLabel,
		timerEndsAt: parsed.timerEndsAt,
		myLane: null,
		myChampionKey: me?.championKey ?? null,
		allies,
		enemies,
		allyBans: parsed.allyBans,
		enemyBans: parsed.enemyBans,
		matchups: [],
		focus: null,
		pool: [],
		meta: [],
		bans: [],
		xray: {
			ally: compXray(lockedAllyKeys, champs),
			enemy: compXray(enemyKeys, champs)
		},
		loadingStats: false,
		statsError: null,
		updatedAt: Date.now()
	};
}
// node_modules/ws/lib/constants.js
var require_constants = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var BINARY_TYPES = [
		"nodebuffer",
		"arraybuffer",
		"fragments"
	];
	var hasBlob = typeof Blob !== "undefined";
	if (hasBlob) BINARY_TYPES.push("blob");
	module.exports = {
		BINARY_TYPES,
		CLOSE_TIMEOUT: 3e4,
		EMPTY_BUFFER: Buffer.alloc(0),
		GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
		hasBlob,
		kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
		kListener: Symbol("kListener"),
		kStatusCode: Symbol("status-code"),
		kWebSocket: Symbol("websocket"),
		NOOP: () => {}
	};
}));
// node_modules/ws/lib/buffer-util.js
var require_buffer_util = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { websocketMask, websocketUnmask } = __require("http");
	var { types: { isAnyArrayBuffer } } = __require("util");
	var { EMPTY_BUFFER } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	/**
	* Merges an array of buffers into a new buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
	function concat(list, totalLength) {
		if (list.length === 0) return EMPTY_BUFFER;
		if (list.length === 1) return list[0];
		const target = Buffer.allocUnsafe(totalLength);
		let offset = 0;
		for (let i = 0; i < list.length; i++) {
			const buf = list[i];
			target.set(buf, offset);
			offset += buf.length;
		}
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Merges an array of buffers into a new unpooled buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
	function concatSlow(list, totalLength) {
		if (list.length === 0) return EMPTY_BUFFER;
		if (list.length === 1) {
			const buf = list[0];
			if (buf.length === buf.buffer.byteLength) return buf;
			const target = Buffer.allocUnsafeSlow(buf.length);
			target.set(buf);
			return target;
		}
		const target = Buffer.allocUnsafeSlow(totalLength);
		let offset = 0;
		for (let i = 0; i < list.length; i++) {
			const buf = list[i];
			target.set(buf, offset);
			offset += buf.length;
		}
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Masks a buffer using the given mask.
	*
	* @param {Buffer} source The buffer to mask
	* @param {Buffer} mask The mask to use
	* @param {Buffer} output The buffer where to store the result
	* @param {Number} offset The offset at which to start writing
	* @param {Number} length The number of bytes to mask.
	* @public
	*/
	function _mask(source, mask, output, offset, length) {
		for (let i = 0; i < length; i++) output[offset + i] = source[i] ^ mask[i & 3];
	}
	/**
	* Unmasks a buffer using the given mask.
	*
	* @param {Buffer} buffer The buffer to unmask
	* @param {Buffer} mask The mask to use
	* @public
	*/
	function _unmask(buffer, mask) {
		for (let i = 0; i < buffer.length; i++) buffer[i] ^= mask[i & 3];
	}
	/**
	* Converts a buffer to an `ArrayBuffer`.
	*
	* @param {Buffer} buf The buffer to convert
	* @return {ArrayBuffer} Converted buffer
	* @public
	*/
	function toArrayBuffer(buf) {
		if (buf.length === buf.buffer.byteLength) return buf.buffer;
		return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
	}
	/**
	* Converts `data` to a `Buffer`.
	*
	* @param {*} data The data to convert
	* @return {Buffer} The buffer
	* @throws {TypeError}
	* @public
	*/
	function toBuffer(data) {
		toBuffer.readOnly = true;
		if (Buffer.isBuffer(data)) return data;
		let buf;
		if (isAnyArrayBuffer(data)) buf = new FastBuffer(data);
		else if (ArrayBuffer.isView(data)) buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
		else {
			buf = Buffer.from(data);
			toBuffer.readOnly = false;
		}
		return buf;
	}
	module.exports = {
		concat,
		concatSlow,
		mask: _mask,
		toArrayBuffer,
		toBuffer,
		unmask: _unmask
	};
	/* istanbul ignore else */
	if (websocketMask) {
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 24) _mask(source, mask, output, offset, length);
			else websocketMask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 24) _unmask(buffer, mask);
			else websocketUnmask(buffer, mask);
		};
	} else if (!process.env.WS_NO_BUFFER_UTIL) try {
		const bufferUtil = __require("bufferutil");
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 48) _mask(source, mask, output, offset, length);
			else bufferUtil.mask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 32) _unmask(buffer, mask);
			else bufferUtil.unmask(buffer, mask);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/limiter.js
var require_limiter = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var kDone = Symbol("kDone");
	var kRun = Symbol("kRun");
	/**
	* A very simple job queue with adjustable concurrency. Adapted from
	* https://github.com/STRML/async-limiter
	*/
	var Limiter = class {
		/**
		* Creates a new `Limiter`.
		*
		* @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
		*     to run concurrently
		*/
		constructor(concurrency) {
			this[kDone] = () => {
				this.pending--;
				this[kRun]();
			};
			this.concurrency = concurrency || 1e400;
			this.jobs = [];
			this.pending = 0;
		}
		/**
		* Adds a job to the queue.
		*
		* @param {Function} job The job to run
		* @public
		*/
		add(job) {
			this.jobs.push(job);
			this[kRun]();
		}
		/**
		* Removes a job from the queue and runs it if possible.
		*
		* @private
		*/
		[kRun]() {
			if (this.pending === this.concurrency) return;
			if (this.jobs.length) {
				const job = this.jobs.shift();
				this.pending++;
				job(this[kDone]);
			}
		}
	};
	module.exports = Limiter;
}));
// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var zlib = __require("zlib");
	var bufferUtil = require_buffer_util();
	var Limiter = require_limiter();
	var { kStatusCode, NOOP } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	var TRAILER = Buffer.from([
		0,
		0,
		255,
		255
	]);
	var kPerMessageDeflate = Symbol("permessage-deflate");
	var kTotalLength = Symbol("total-length");
	var kCallback = Symbol("callback");
	var kBuffers = Symbol("buffers");
	var windowBitsRegex = /^(?:[89]|1[0-5])$/;
	var zlibLimiter;
	/**
	* permessage-deflate implementation.
	*/
	var PerMessageDeflate = class {
		/**
		* Creates a PerMessageDeflate instance.
		*
		* @param {Object} [options] Configuration options
		* @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
		*     for, or request, a custom client window size
		* @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
		*     acknowledge disabling of client context takeover
		* @param {Number} [options.concurrencyLimit=10] The number of concurrent
		*     calls to zlib
		* @param {Boolean} [options.isServer=false] Create the instance in either
		*     server or client mode
		* @param {Number} [options.maxPayload=0] The maximum allowed message length
		* @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
		*     use of a custom server window size
		* @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
		*     disabling of server context takeover
		* @param {Number} [options.threshold=1024] Size (in bytes) below which
		*     messages should not be compressed if context takeover is disabled
		* @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
		*     deflate
		* @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
		*     inflate
		*/
		constructor(options) {
			this._options = options || {};
			this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
			this._maxPayload = this._options.maxPayload | 0;
			this._isServer = !!this._options.isServer;
			this._deflate = null;
			this._inflate = null;
			this.params = null;
			if (!zlibLimiter) zlibLimiter = new Limiter(this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10);
		}
		/**
		* @type {String}
		*/
		static get extensionName() {
			return "permessage-deflate";
		}
		/**
		* Create an extension negotiation offer.
		*
		* @return {Object} Extension parameters
		* @public
		*/
		offer() {
			const params = {};
			if (this._options.serverNoContextTakeover) params.server_no_context_takeover = true;
			if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			if (this._options.serverMaxWindowBits) params.server_max_window_bits = this._options.serverMaxWindowBits;
			if (this._options.clientMaxWindowBits) params.client_max_window_bits = this._options.clientMaxWindowBits;
			else if (this._options.clientMaxWindowBits == null) params.client_max_window_bits = true;
			return params;
		}
		/**
		* Accept an extension negotiation offer/response.
		*
		* @param {Array} configurations The extension negotiation offers/response
		* @return {Object} Accepted configuration
		* @public
		*/
		accept(configurations) {
			configurations = this.normalizeParams(configurations);
			this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
			return this.params;
		}
		/**
		* Releases all resources used by the extension.
		*
		* @public
		*/
		cleanup() {
			if (this._inflate) {
				this._inflate.close();
				this._inflate = null;
			}
			if (this._deflate) {
				const callback = this._deflate[kCallback];
				this._deflate.close();
				this._deflate = null;
				if (callback) callback(/* @__PURE__ */ new Error("The deflate stream was closed while data was being processed"));
			}
		}
		/**
		*  Accept an extension negotiation offer.
		*
		* @param {Array} offers The extension negotiation offers
		* @return {Object} Accepted configuration
		* @private
		*/
		acceptAsServer(offers) {
			const opts = this._options;
			const accepted = offers.find((params) => {
				if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) return false;
				return true;
			});
			if (!accepted) throw new Error("None of the extension offers can be accepted");
			if (opts.serverNoContextTakeover) accepted.server_no_context_takeover = true;
			if (opts.clientNoContextTakeover) accepted.client_no_context_takeover = true;
			if (typeof opts.serverMaxWindowBits === "number") accepted.server_max_window_bits = opts.serverMaxWindowBits;
			if (typeof opts.clientMaxWindowBits === "number") accepted.client_max_window_bits = opts.clientMaxWindowBits;
			else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) delete accepted.client_max_window_bits;
			return accepted;
		}
		/**
		* Accept the extension negotiation response.
		*
		* @param {Array} response The extension negotiation response
		* @return {Object} Accepted configuration
		* @private
		*/
		acceptAsClient(response) {
			if (response.length > 1) throw new Error("Multiple extension negotiation responses");
			const params = response[0];
			if (!params.client_no_context_takeover) {
				if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			} else if (this._options.clientNoContextTakeover === false) throw new Error("Unexpected parameter \"client_no_context_takeover\"");
			if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) throw new Error("Missing parameter \"server_no_context_takeover\"");
			if (!params.client_max_window_bits) {
				if (typeof this._options.clientMaxWindowBits === "number") params.client_max_window_bits = this._options.clientMaxWindowBits;
			} else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) throw new Error("Unexpected or invalid parameter \"client_max_window_bits\"");
			if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) throw new Error("Missing or invalid parameter \"server_max_window_bits\"");
			return params;
		}
		/**
		* Normalize parameters.
		*
		* @param {Array} configurations The extension negotiation offers/response
		* @return {Array} The offers/response with normalized parameters
		* @private
		*/
		normalizeParams(configurations) {
			configurations.forEach((params) => {
				Object.keys(params).forEach((key) => {
					let value = params[key];
					if (value.length > 1) throw new Error(`Parameter "${key}" must have only a single value`);
					value = value[0];
					if (key === "client_max_window_bits") {
						if (value !== true) {
							if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
							value = +value;
						} else if (!this._isServer) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else if (key === "server_max_window_bits") {
						if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
						value = +value;
					} else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
						if (value !== true) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else throw new Error(`Unknown parameter "${key}"`);
					params[key] = value;
				});
			});
			return configurations;
		}
		/**
		* Decompress data. Concurrency limited.
		*
		* @param {Buffer} data Compressed data
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @public
		*/
		decompress(data, fin, callback) {
			zlibLimiter.add((done) => {
				this._decompress(data, fin, (err, result) => {
					done();
					callback(err, result);
				});
			});
		}
		/**
		* Compress data. Concurrency limited.
		*
		* @param {(Buffer|String)} data Data to compress
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @public
		*/
		compress(data, fin, callback) {
			zlibLimiter.add((done) => {
				this._compress(data, fin, (err, result) => {
					done();
					callback(err, result);
				});
			});
		}
		/**
		* Decompress data.
		*
		* @param {Buffer} data Compressed data
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @private
		*/
		_decompress(data, fin, callback) {
			const endpoint = this._isServer ? "client" : "server";
			if (!this._inflate) {
				const key = `${endpoint}_max_window_bits`;
				const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
				this._inflate = zlib.createInflateRaw({
					...this._options.zlibInflateOptions,
					windowBits
				});
				this._inflate[kPerMessageDeflate] = this;
				this._inflate[kTotalLength] = 0;
				this._inflate[kBuffers] = [];
				this._inflate.on("error", inflateOnError);
				this._inflate.on("data", inflateOnData);
			}
			this._inflate[kCallback] = callback;
			this._inflate.write(data);
			if (fin) this._inflate.write(TRAILER);
			this._inflate.flush(() => {
				if (!this._inflate) return;
				const data = (fin ? bufferUtil.concat : bufferUtil.concatSlow)(this._inflate[kBuffers], this._inflate[kTotalLength]);
				if (this._inflate._readableState.endEmitted) {
					this._inflate.close();
					this._inflate = null;
				} else {
					this._inflate[kTotalLength] = 0;
					this._inflate[kBuffers] = [];
					if (fin && this.params[`${endpoint}_no_context_takeover`]) this._inflate.reset();
				}
				callback(null, data);
			});
		}
		/**
		* Compress data.
		*
		* @param {(Buffer|String)} data Data to compress
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @private
		*/
		_compress(data, fin, callback) {
			const endpoint = this._isServer ? "server" : "client";
			if (!this._deflate) {
				const key = `${endpoint}_max_window_bits`;
				const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
				this._deflate = zlib.createDeflateRaw({
					...this._options.zlibDeflateOptions,
					windowBits
				});
				this._deflate[kTotalLength] = 0;
				this._deflate[kBuffers] = [];
				this._deflate.on("data", deflateOnData);
			}
			this._deflate[kCallback] = callback;
			this._deflate.write(data);
			this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
				if (!this._deflate) return;
				let data = bufferUtil.concat(this._deflate[kBuffers], this._deflate[kTotalLength]);
				if (fin) data = new FastBuffer(data.buffer, data.byteOffset, data.length - 4);
				this._deflate[kCallback] = null;
				this._deflate[kTotalLength] = 0;
				this._deflate[kBuffers] = [];
				if (fin && this.params[`${endpoint}_no_context_takeover`]) this._deflate.reset();
				callback(null, data);
			});
		}
	};
	module.exports = PerMessageDeflate;
	/**
	* The listener of the `zlib.DeflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function deflateOnData(chunk) {
		this[kBuffers].push(chunk);
		this[kTotalLength] += chunk.length;
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function inflateOnData(chunk) {
		this[kTotalLength] += chunk.length;
		if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
			this[kBuffers].push(chunk);
			return;
		}
		this.removeListener("data", inflateOnData);
		this.removeListener("error", inflateOnError);
		this.on("error", NOOP);
		this.close();
		this[kPerMessageDeflate]._inflate = null;
		const err = /* @__PURE__ */ new RangeError("Max payload size exceeded");
		err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
		err[kStatusCode] = 1009;
		this[kCallback](err);
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'error'` event.
	*
	* @param {Error} err The emitted error
	* @private
	*/
	function inflateOnError(err) {
		this[kPerMessageDeflate]._inflate = null;
		err[kStatusCode] = 1007;
		this[kCallback](err);
	}
}));
// node_modules/ws/lib/validation.js
var require_validation = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { isUtf8 } = __require("buffer");
	var { hasBlob } = require_constants();
	/**
	* Checks if a status code is allowed in a close frame.
	*
	* @param {Number} code The status code
	* @return {Boolean} `true` if the status code is valid, else `false`
	* @public
	*/
	function isValidStatusCode(code) {
		return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
	}
	/**
	* Checks if a given buffer contains only correct UTF-8.
	* Ported from https://www.cl.cam.ac.uk/%7Emgk25/ucs/utf8_check.c by
	* Markus Kuhn.
	*
	* @param {Buffer} buf The buffer to check
	* @return {Boolean} `true` if `buf` contains only correct UTF-8, else `false`
	* @public
	*/
	function _isValidUTF8(buf) {
		const len = buf.length;
		let i = 0;
		while (i < len) if ((buf[i] & 128) === 0) i++;
		else if ((buf[i] & 224) === 192) {
			if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) return false;
			i += 2;
		} else if ((buf[i] & 240) === 224) {
			if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || buf[i] === 237 && (buf[i + 1] & 224) === 160) return false;
			i += 3;
		} else if ((buf[i] & 248) === 240) {
			if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) return false;
			i += 4;
		} else return false;
		return true;
	}
	/**
	* Determines whether a value is a `Blob`.
	*
	* @param {*} value The value to be tested
	* @return {Boolean} `true` if `value` is a `Blob`, else `false`
	* @private
	*/
	function isBlob(value) {
		return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
	}
	module.exports = {
		isBlob,
		isValidStatusCode,
		isValidUTF8: _isValidUTF8,
		tokenChars: [
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			1,
			0,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			1,
			1,
			0,
			1,
			1,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			1,
			0,
			1,
			0
		]
	};
	/* istanbul ignore else */
	if (isUtf8) module.exports.isValidUTF8 = function(buf) {
		return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
	};
	else if (!process.env.WS_NO_UTF_8_VALIDATE) try {
		const isValidUTF8 = __require("utf-8-validate");
		module.exports.isValidUTF8 = function(buf) {
			return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/receiver.js
var require_receiver = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Writable } = __require("stream");
	var PerMessageDeflate = require_permessage_deflate();
	var { BINARY_TYPES, EMPTY_BUFFER, kStatusCode, kWebSocket } = require_constants();
	var { concat, toArrayBuffer, unmask } = require_buffer_util();
	var { isValidStatusCode, isValidUTF8 } = require_validation();
	var FastBuffer = Buffer[Symbol.species];
	var GET_INFO = 0;
	var GET_PAYLOAD_LENGTH_16 = 1;
	var GET_PAYLOAD_LENGTH_64 = 2;
	var GET_MASK = 3;
	var GET_DATA = 4;
	var INFLATING = 5;
	var DEFER_EVENT = 6;
	/**
	* HyBi Receiver implementation.
	*
	* @extends Writable
	*/
	var Receiver = class extends Writable {
		/**
		* Creates a Receiver instance.
		*
		* @param {Object} [options] Options object
		* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {String} [options.binaryType=nodebuffer] The type for binary data
		* @param {Object} [options.extensions] An object containing the negotiated
		*     extensions
		* @param {Boolean} [options.isServer=false] Specifies whether to operate in
		*     client or server mode
		* @param {Number} [options.maxBufferedChunks=0] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=0] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=0] The maximum allowed message length
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		*/
		constructor(options = {}) {
			super();
			this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
			this._binaryType = options.binaryType || BINARY_TYPES[0];
			this._extensions = options.extensions || {};
			this._isServer = !!options.isServer;
			this._maxBufferedChunks = options.maxBufferedChunks | 0;
			this._maxFragments = options.maxFragments | 0;
			this._maxPayload = options.maxPayload | 0;
			this._skipUTF8Validation = !!options.skipUTF8Validation;
			this[kWebSocket] = void 0;
			this._bufferedBytes = 0;
			this._buffers = [];
			this._headIndex = 0;
			this._compressed = false;
			this._payloadLength = 0;
			this._mask = void 0;
			this._fragmented = 0;
			this._masked = false;
			this._fin = false;
			this._opcode = 0;
			this._totalPayloadLength = 0;
			this._messageLength = 0;
			this._numFragments = 0;
			this._fragments = [];
			this._errored = false;
			this._loop = false;
			this._state = GET_INFO;
		}
		/**
		* Implements `Writable.prototype._write()`.
		*
		* @param {Buffer} chunk The chunk of data to write
		* @param {String} encoding The character encoding of `chunk`
		* @param {Function} cb Callback
		* @private
		*/
		_write(chunk, encoding, cb) {
			if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
				cb();
				return;
			}
			if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
				cb(this.createError(RangeError, "Too many buffered chunks", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
				return;
			}
			this._bufferedBytes += chunk.length;
			this._buffers.push(chunk);
			this.startLoop(cb);
		}
		/**
		* Consumes `n` bytes from the buffered data.
		*
		* @param {Number} n The number of bytes to consume
		* @return {Buffer} The consumed bytes
		* @private
		*/
		consume(n) {
			this._bufferedBytes -= n;
			const head = this._buffers[this._headIndex];
			if (n === head.length) {
				this._headIndex++;
				if (!this._fin && !this._compressed && this._state === GET_DATA && head.length !== head.buffer.byteLength) {
					const dst = Buffer.allocUnsafeSlow(n);
					dst.set(head);
					return dst;
				}
				return head;
			}
			if (n < head.length) {
				this._buffers[this._headIndex] = new FastBuffer(head.buffer, head.byteOffset + n, head.length - n);
				if (!this._fin && !this._compressed && this._state === GET_DATA) {
					const dst = Buffer.allocUnsafeSlow(n);
					dst.set(new Uint8Array(head.buffer, head.byteOffset, n));
					return dst;
				}
				return new FastBuffer(head.buffer, head.byteOffset, n);
			}
			let dst;
			if (!this._fin && !this._compressed && this._state === GET_DATA) dst = Buffer.allocUnsafeSlow(n);
			else dst = Buffer.allocUnsafe(n);
			do {
				const buf = this._buffers[this._headIndex];
				const offset = dst.length - n;
				if (n >= buf.length) {
					dst.set(buf, offset);
					this._headIndex++;
				} else {
					dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
					this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + n, buf.length - n);
				}
				n -= buf.length;
			} while (n > 0);
			return dst;
		}
		/**
		* Flushes already consumed buffers.
		*
		* @private
		*/
		flushConsumedBuffers() {
			if (this._headIndex === 0) return;
			this._buffers.splice(0, this._headIndex);
			this._headIndex = 0;
		}
		/**
		* Starts the parsing loop.
		*
		* @param {Function} cb Callback
		* @private
		*/
		startLoop(cb) {
			this._loop = true;
			do
				switch (this._state) {
					case GET_INFO:
						this.getInfo(cb);
						break;
					case GET_PAYLOAD_LENGTH_16:
						this.getPayloadLength16(cb);
						break;
					case GET_PAYLOAD_LENGTH_64:
						this.getPayloadLength64(cb);
						break;
					case GET_MASK:
						this.getMask();
						break;
					case GET_DATA:
						this.getData(cb);
						break;
					case INFLATING:
					case DEFER_EVENT:
						this.flushConsumedBuffers();
						this._loop = false;
						return;
				}
			while (this._loop);
			this.flushConsumedBuffers();
			if (!this._errored) cb();
		}
		/**
		* Reads the first two bytes of a frame.
		*
		* @param {Function} cb Callback
		* @private
		*/
		getInfo(cb) {
			if (this._bufferedBytes < 2) {
				this._loop = false;
				return;
			}
			let buf = this._buffers[this._headIndex];
			if (buf.length > 2) {
				this._bufferedBytes -= 2;
				this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + 2, buf.length - 2);
			} else buf = this.consume(2);
			if ((buf[0] & 48) !== 0) {
				cb(this.createError(RangeError, "RSV2 and RSV3 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_2_3"));
				return;
			}
			const compressed = (buf[0] & 64) === 64;
			if (compressed && !this._extensions[PerMessageDeflate.extensionName]) {
				cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
				return;
			}
			this._fin = (buf[0] & 128) === 128;
			this._opcode = buf[0] & 15;
			this._payloadLength = buf[1] & 127;
			if (this._opcode === 0) {
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (!this._fragmented) {
					cb(this.createError(RangeError, "invalid opcode 0", true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._opcode = this._fragmented;
			} else if (this._opcode === 1 || this._opcode === 2) {
				if (this._fragmented) {
					cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._compressed = compressed;
			} else if (this._opcode > 7 && this._opcode < 11) {
				if (!this._fin) {
					cb(this.createError(RangeError, "FIN must be set", true, 1002, "WS_ERR_EXPECTED_FIN"));
					return;
				}
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
					cb(this.createError(RangeError, `invalid payload length ${this._payloadLength}`, true, 1002, "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"));
					return;
				}
			} else {
				cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
				return;
			}
			if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
			this._masked = (buf[1] & 128) === 128;
			if (this._isServer) {
				if (!this._masked) {
					cb(this.createError(RangeError, "MASK must be set", true, 1002, "WS_ERR_EXPECTED_MASK"));
					return;
				}
			} else if (this._masked) {
				cb(this.createError(RangeError, "MASK must be clear", true, 1002, "WS_ERR_UNEXPECTED_MASK"));
				return;
			}
			if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
			else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
			else this.haveLength(cb);
		}
		/**
		* Gets extended payload length (7+16).
		*
		* @param {Function} cb Callback
		* @private
		*/
		getPayloadLength16(cb) {
			if (this._bufferedBytes < 2) {
				this._loop = false;
				return;
			}
			this._payloadLength = this.consume(2).readUInt16BE(0);
			this.haveLength(cb);
		}
		/**
		* Gets extended payload length (7+64).
		*
		* @param {Function} cb Callback
		* @private
		*/
		getPayloadLength64(cb) {
			if (this._bufferedBytes < 8) {
				this._loop = false;
				return;
			}
			const buf = this.consume(8);
			const num = buf.readUInt32BE(0);
			if (num > Math.pow(2, 21) - 1) {
				cb(this.createError(RangeError, "Unsupported WebSocket frame: payload length > 2^53 - 1", false, 1009, "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"));
				return;
			}
			this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
			this.haveLength(cb);
		}
		/**
		* Payload length has been read.
		*
		* @param {Function} cb Callback
		* @private
		*/
		haveLength(cb) {
			if (this._payloadLength && this._opcode < 8) {
				this._totalPayloadLength += this._payloadLength;
				if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
					cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
					return;
				}
			}
			if (this._masked) this._state = GET_MASK;
			else this._state = GET_DATA;
		}
		/**
		* Reads mask bytes.
		*
		* @private
		*/
		getMask() {
			if (this._bufferedBytes < 4) {
				this._loop = false;
				return;
			}
			this._mask = this.consume(4);
			this._state = GET_DATA;
		}
		/**
		* Reads data bytes.
		*
		* @param {Function} cb Callback
		* @private
		*/
		getData(cb) {
			let data = EMPTY_BUFFER;
			if (this._payloadLength) {
				if (this._bufferedBytes < this._payloadLength) {
					this._loop = false;
					return;
				}
				data = this.consume(this._payloadLength);
				if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) unmask(data, this._mask);
			}
			this._mask = void 0;
			if (this._opcode > 7) {
				this.controlMessage(data, cb);
				return;
			}
			if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
				cb(this.createError(RangeError, "Too many message fragments", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
				return;
			}
			if (this._compressed) {
				this._state = INFLATING;
				this.decompress(data, cb);
				return;
			}
			if (data.length) {
				this._messageLength = this._totalPayloadLength;
				this._fragments.push(data);
			}
			this.dataMessage(cb);
		}
		/**
		* Decompresses data.
		*
		* @param {Buffer} data Compressed data
		* @param {Function} cb Callback
		* @private
		*/
		decompress(data, cb) {
			this._extensions[PerMessageDeflate.extensionName].decompress(data, this._fin, (err, buf) => {
				if (err) return cb(err);
				if (buf.length) {
					this._messageLength += buf.length;
					if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
						cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
						return;
					}
					this._fragments.push(buf);
				}
				this.dataMessage(cb);
				if (this._state === GET_INFO) this.startLoop(cb);
			});
		}
		/**
		* Handles a data message.
		*
		* @param {Function} cb Callback
		* @private
		*/
		dataMessage(cb) {
			if (!this._fin) {
				this._state = GET_INFO;
				return;
			}
			const messageLength = this._messageLength;
			const fragments = this._fragments;
			this._totalPayloadLength = 0;
			this._messageLength = 0;
			this._fragmented = 0;
			this._numFragments = 0;
			this._fragments = [];
			if (this._opcode === 2) {
				let data;
				if (this._binaryType === "nodebuffer") data = concat(fragments, messageLength);
				else if (this._binaryType === "arraybuffer") data = toArrayBuffer(concat(fragments, messageLength));
				else if (this._binaryType === "blob") data = new Blob(fragments);
				else data = fragments;
				if (this._allowSynchronousEvents) {
					this.emit("message", data, true);
					this._state = GET_INFO;
				} else {
					this._state = DEFER_EVENT;
					setImmediate(() => {
						this.emit("message", data, true);
						this._state = GET_INFO;
						this.startLoop(cb);
					});
				}
			} else {
				const buf = concat(fragments, messageLength);
				if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
					cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
					return;
				}
				if (this._state === INFLATING || this._allowSynchronousEvents) {
					this.emit("message", buf, false);
					this._state = GET_INFO;
				} else {
					this._state = DEFER_EVENT;
					setImmediate(() => {
						this.emit("message", buf, false);
						this._state = GET_INFO;
						this.startLoop(cb);
					});
				}
			}
		}
		/**
		* Handles a control message.
		*
		* @param {Buffer} data Data to handle
		* @return {(Error|RangeError|undefined)} A possible error
		* @private
		*/
		controlMessage(data, cb) {
			if (this._opcode === 8) {
				if (data.length === 0) {
					this._loop = false;
					this.emit("conclude", 1005, EMPTY_BUFFER);
					this.end();
				} else {
					const code = data.readUInt16BE(0);
					if (!isValidStatusCode(code)) {
						cb(this.createError(RangeError, `invalid status code ${code}`, true, 1002, "WS_ERR_INVALID_CLOSE_CODE"));
						return;
					}
					const buf = new FastBuffer(data.buffer, data.byteOffset + 2, data.length - 2);
					if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
						cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
						return;
					}
					this._loop = false;
					this.emit("conclude", code, buf);
					this.end();
				}
				this._state = GET_INFO;
				return;
			}
			if (this._allowSynchronousEvents) {
				this.emit(this._opcode === 9 ? "ping" : "pong", data);
				this._state = GET_INFO;
			} else {
				this._state = DEFER_EVENT;
				setImmediate(() => {
					this.emit(this._opcode === 9 ? "ping" : "pong", data);
					this._state = GET_INFO;
					this.startLoop(cb);
				});
			}
		}
		/**
		* Builds an error object.
		*
		* @param {function(new:Error|RangeError)} ErrorCtor The error constructor
		* @param {String} message The error message
		* @param {Boolean} prefix Specifies whether or not to add a default prefix to
		*     `message`
		* @param {Number} statusCode The status code
		* @param {String} errorCode The exposed error code
		* @return {(Error|RangeError)} The error
		* @private
		*/
		createError(ErrorCtor, message, prefix, statusCode, errorCode) {
			this._loop = false;
			this._errored = true;
			const err = new ErrorCtor(prefix ? `Invalid WebSocket frame: ${message}` : message);
			Error.captureStackTrace(err, this.createError);
			err.code = errorCode;
			err[kStatusCode] = statusCode;
			return err;
		}
	};
	module.exports = Receiver;
}));
// node_modules/ws/lib/sender.js
var require_sender = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Duplex } = __require("stream");
	var { randomFillSync } = __require("crypto");
	var { types: { isUint8Array } } = __require("util");
	var PerMessageDeflate = require_permessage_deflate();
	var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
	var { isBlob, isValidStatusCode } = require_validation();
	var { mask: applyMask, toBuffer } = require_buffer_util();
	var kByteLength = Symbol("kByteLength");
	var maskBuffer = Buffer.alloc(4);
	var RANDOM_POOL_SIZE = 8192;
	var randomPool;
	var randomPoolPointer = RANDOM_POOL_SIZE;
	var DEFAULT = 0;
	var DEFLATING = 1;
	var GET_BLOB_DATA = 2;
	module.exports = class Sender {
		/**
		* Creates a Sender instance.
		*
		* @param {Duplex} socket The connection socket
		* @param {Object} [extensions] An object containing the negotiated extensions
		* @param {Function} [generateMask] The function used to generate the masking
		*     key
		*/
		constructor(socket, extensions, generateMask) {
			this._extensions = extensions || {};
			if (generateMask) {
				this._generateMask = generateMask;
				this._maskBuffer = Buffer.alloc(4);
			}
			this._socket = socket;
			this._firstFragment = true;
			this._compress = false;
			this._bufferedBytes = 0;
			this._queue = [];
			this._state = DEFAULT;
			this.onerror = NOOP;
			this[kWebSocket] = void 0;
		}
		/**
		* Frames a piece of data according to the HyBi WebSocket protocol.
		*
		* @param {(Buffer|String)} data The data to frame
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @return {(Buffer|String)[]} The framed data
		* @public
		*/
		static frame(data, options) {
			let mask;
			let merge = false;
			let offset = 2;
			let skipMasking = false;
			if (options.mask) {
				mask = options.maskBuffer || maskBuffer;
				if (options.generateMask) options.generateMask(mask);
				else {
					if (randomPoolPointer === RANDOM_POOL_SIZE) {
						/* istanbul ignore else  */
						if (randomPool === void 0) randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
						randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
						randomPoolPointer = 0;
					}
					mask[0] = randomPool[randomPoolPointer++];
					mask[1] = randomPool[randomPoolPointer++];
					mask[2] = randomPool[randomPoolPointer++];
					mask[3] = randomPool[randomPoolPointer++];
				}
				skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
				offset = 6;
			}
			let dataLength;
			if (typeof data === "string") {
				if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) dataLength = options[kByteLength];
				else {
					data = Buffer.from(data);
					dataLength = data.length;
				}
			} else {
				dataLength = data.length;
				merge = options.mask && options.readOnly && !skipMasking;
			}
			let payloadLength = dataLength;
			if (dataLength >= 65536) {
				offset += 8;
				payloadLength = 127;
			} else if (dataLength > 125) {
				offset += 2;
				payloadLength = 126;
			}
			const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
			target[0] = options.fin ? options.opcode | 128 : options.opcode;
			if (options.rsv1) target[0] |= 64;
			target[1] = payloadLength;
			if (payloadLength === 126) target.writeUInt16BE(dataLength, 2);
			else if (payloadLength === 127) {
				target[2] = target[3] = 0;
				target.writeUIntBE(dataLength, 4, 6);
			}
			if (!options.mask) return dataLength ? [target, data] : [target];
			target[1] |= 128;
			target[offset - 4] = mask[0];
			target[offset - 3] = mask[1];
			target[offset - 2] = mask[2];
			target[offset - 1] = mask[3];
			if (!dataLength) return [target];
			if (skipMasking) return [target, data];
			if (merge) {
				applyMask(data, mask, target, offset, dataLength);
				return [target];
			}
			applyMask(data, mask, data, 0, dataLength);
			return [target, data];
		}
		/**
		* Sends a close message to the other peer.
		*
		* @param {Number} [code] The status code component of the body
		* @param {(String|Buffer)} [data] The message component of the body
		* @param {Boolean} [mask=false] Specifies whether or not to mask the message
		* @param {Function} [cb] Callback
		* @public
		*/
		close(code, data, mask, cb) {
			let buf;
			if (code === void 0) buf = EMPTY_BUFFER;
			else if (typeof code !== "number" || !isValidStatusCode(code)) throw new TypeError("First argument must be a valid error code number");
			else if (data === void 0 || !data.length) {
				buf = Buffer.allocUnsafe(2);
				buf.writeUInt16BE(code, 0);
			} else {
				const length = Buffer.byteLength(data);
				if (length > 123) throw new RangeError("The message must not be greater than 123 bytes");
				buf = Buffer.allocUnsafe(2 + length);
				buf.writeUInt16BE(code, 0);
				if (typeof data === "string") buf.write(data, 2);
				else if (isUint8Array(data)) buf.set(data, 2);
				else throw new TypeError("Second argument must be a string or a Uint8Array");
			}
			const options = {
				[kByteLength]: buf.length,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 8,
				readOnly: false,
				rsv1: false
			};
			if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				buf,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(buf, options), cb);
		}
		/**
		* Sends a ping message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Boolean} [mask=false] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		ping(data, mask, cb) {
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
			const options = {
				[kByteLength]: byteLength,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 9,
				readOnly,
				rsv1: false
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
		}
		/**
		* Sends a pong message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Boolean} [mask=false] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		pong(data, mask, cb) {
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
			const options = {
				[kByteLength]: byteLength,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 10,
				readOnly,
				rsv1: false
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
		}
		/**
		* Sends a data message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Object} options Options object
		* @param {Boolean} [options.binary=false] Specifies whether `data` is binary
		*     or text
		* @param {Boolean} [options.compress=false] Specifies whether or not to
		*     compress `data`
		* @param {Boolean} [options.fin=false] Specifies whether the fragment is the
		*     last one
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		send(data, options, cb) {
			const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
			let opcode = options.binary ? 2 : 1;
			let rsv1 = options.compress;
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (this._firstFragment) {
				this._firstFragment = false;
				if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) rsv1 = byteLength >= perMessageDeflate._threshold;
				this._compress = rsv1;
			} else {
				rsv1 = false;
				opcode = 0;
			}
			if (options.fin) this._firstFragment = true;
			const opts = {
				[kByteLength]: byteLength,
				fin: options.fin,
				generateMask: this._generateMask,
				mask: options.mask,
				maskBuffer: this._maskBuffer,
				opcode,
				readOnly,
				rsv1
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					this._compress,
					opts,
					cb
				]);
				else this.getBlobData(data, this._compress, opts, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				this._compress,
				opts,
				cb
			]);
			else this.dispatch(data, this._compress, opts, cb);
		}
		/**
		* Gets the contents of a blob as binary data.
		*
		* @param {Blob} blob The blob
		* @param {Boolean} [compress=false] Specifies whether or not to compress
		*     the data
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @param {Function} [cb] Callback
		* @private
		*/
		getBlobData(blob, compress, options, cb) {
			this._bufferedBytes += options[kByteLength];
			this._state = GET_BLOB_DATA;
			blob.arrayBuffer().then((arrayBuffer) => {
				if (this._socket.destroyed) {
					const err = /* @__PURE__ */ new Error("The socket was closed while the blob was being read");
					process.nextTick(callCallbacks, this, err, cb);
					return;
				}
				this._bufferedBytes -= options[kByteLength];
				const data = toBuffer(arrayBuffer);
				if (!compress) {
					this._state = DEFAULT;
					this.sendFrame(Sender.frame(data, options), cb);
					this.dequeue();
				} else this.dispatch(data, compress, options, cb);
			}).catch((err) => {
				process.nextTick(onError, this, err, cb);
			});
		}
		/**
		* Dispatches a message.
		*
		* @param {(Buffer|String)} data The message to send
		* @param {Boolean} [compress=false] Specifies whether or not to compress
		*     `data`
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @param {Function} [cb] Callback
		* @private
		*/
		dispatch(data, compress, options, cb) {
			if (!compress) {
				this.sendFrame(Sender.frame(data, options), cb);
				return;
			}
			const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
			this._bufferedBytes += options[kByteLength];
			this._state = DEFLATING;
			perMessageDeflate.compress(data, options.fin, (_, buf) => {
				if (this._socket.destroyed) {
					const err = /* @__PURE__ */ new Error("The socket was closed while data was being compressed");
					callCallbacks(this, err, cb);
					return;
				}
				this._bufferedBytes -= options[kByteLength];
				this._state = DEFAULT;
				options.readOnly = false;
				this.sendFrame(Sender.frame(buf, options), cb);
				this.dequeue();
			});
		}
		/**
		* Executes queued send operations.
		*
		* @private
		*/
		dequeue() {
			while (this._state === DEFAULT && this._queue.length) {
				const params = this._queue.shift();
				this._bufferedBytes -= params[3][kByteLength];
				Reflect.apply(params[0], this, params.slice(1));
			}
		}
		/**
		* Enqueues a send operation.
		*
		* @param {Array} params Send operation parameters.
		* @private
		*/
		enqueue(params) {
			this._bufferedBytes += params[3][kByteLength];
			this._queue.push(params);
		}
		/**
		* Sends a frame.
		*
		* @param {(Buffer | String)[]} list The frame to send
		* @param {Function} [cb] Callback
		* @private
		*/
		sendFrame(list, cb) {
			if (list.length === 2) {
				this._socket.cork();
				this._socket.write(list[0]);
				this._socket.write(list[1], cb);
				this._socket.uncork();
			} else this._socket.write(list[0], cb);
		}
	};
	/**
	* Calls queued callbacks with an error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error to call the callbacks with
	* @param {Function} [cb] The first callback
	* @private
	*/
	function callCallbacks(sender, err, cb) {
		if (typeof cb === "function") cb(err);
		for (let i = 0; i < sender._queue.length; i++) {
			const params = sender._queue[i];
			const callback = params[params.length - 1];
			if (typeof callback === "function") callback(err);
		}
	}
	/**
	* Handles a `Sender` error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error
	* @param {Function} [cb] The first pending callback
	* @private
	*/
	function onError(sender, err, cb) {
		callCallbacks(sender, err, cb);
		sender.onerror(err);
	}
}));
// node_modules/ws/lib/event-target.js
var require_event_target = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { kForOnEventAttribute, kListener } = require_constants();
	var kCode = Symbol("kCode");
	var kData = Symbol("kData");
	var kError = Symbol("kError");
	var kMessage = Symbol("kMessage");
	var kReason = Symbol("kReason");
	var kTarget = Symbol("kTarget");
	var kType = Symbol("kType");
	var kWasClean = Symbol("kWasClean");
	/**
	* Class representing an event.
	*/
	var Event = class {
		/**
		* Create a new `Event`.
		*
		* @param {String} type The name of the event
		* @throws {TypeError} If the `type` argument is not specified
		*/
		constructor(type) {
			this[kTarget] = null;
			this[kType] = type;
		}
		/**
		* @type {*}
		*/
		get target() {
			return this[kTarget];
		}
		/**
		* @type {String}
		*/
		get type() {
			return this[kType];
		}
	};
	Object.defineProperty(Event.prototype, "target", { enumerable: true });
	Object.defineProperty(Event.prototype, "type", { enumerable: true });
	/**
	* Class representing a close event.
	*
	* @extends Event
	*/
	var CloseEvent = class extends Event {
		/**
		* Create a new `CloseEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {Number} [options.code=0] The status code explaining why the
		*     connection was closed
		* @param {String} [options.reason=''] A human-readable string explaining why
		*     the connection was closed
		* @param {Boolean} [options.wasClean=false] Indicates whether or not the
		*     connection was cleanly closed
		*/
		constructor(type, options = {}) {
			super(type);
			this[kCode] = options.code === void 0 ? 0 : options.code;
			this[kReason] = options.reason === void 0 ? "" : options.reason;
			this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
		}
		/**
		* @type {Number}
		*/
		get code() {
			return this[kCode];
		}
		/**
		* @type {String}
		*/
		get reason() {
			return this[kReason];
		}
		/**
		* @type {Boolean}
		*/
		get wasClean() {
			return this[kWasClean];
		}
	};
	Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
	/**
	* Class representing an error event.
	*
	* @extends Event
	*/
	var ErrorEvent = class extends Event {
		/**
		* Create a new `ErrorEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {*} [options.error=null] The error that generated this event
		* @param {String} [options.message=''] The error message
		*/
		constructor(type, options = {}) {
			super(type);
			this[kError] = options.error === void 0 ? null : options.error;
			this[kMessage] = options.message === void 0 ? "" : options.message;
		}
		/**
		* @type {*}
		*/
		get error() {
			return this[kError];
		}
		/**
		* @type {String}
		*/
		get message() {
			return this[kMessage];
		}
	};
	Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
	Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
	/**
	* Class representing a message event.
	*
	* @extends Event
	*/
	var MessageEvent = class extends Event {
		/**
		* Create a new `MessageEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {*} [options.data=null] The message content
		*/
		constructor(type, options = {}) {
			super(type);
			this[kData] = options.data === void 0 ? null : options.data;
		}
		/**
		* @type {*}
		*/
		get data() {
			return this[kData];
		}
	};
	Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
	module.exports = {
		CloseEvent,
		ErrorEvent,
		Event,
		EventTarget: {
			/**
			* Register an event listener.
			*
			* @param {String} type A string representing the event type to listen for
			* @param {(Function|Object)} handler The listener to add
			* @param {Object} [options] An options object specifies characteristics about
			*     the event listener
			* @param {Boolean} [options.once=false] A `Boolean` indicating that the
			*     listener should be invoked at most once after being added. If `true`,
			*     the listener would be automatically removed when invoked.
			* @public
			*/
			addEventListener(type, handler, options = {}) {
				for (const listener of this.listeners(type)) if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) return;
				let wrapper;
				if (type === "message") wrapper = function onMessage(data, isBinary) {
					const event = new MessageEvent("message", { data: isBinary ? data : data.toString() });
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "close") wrapper = function onClose(code, message) {
					const event = new CloseEvent("close", {
						code,
						reason: message.toString(),
						wasClean: this._closeFrameReceived && this._closeFrameSent
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "error") wrapper = function onError(error) {
					const event = new ErrorEvent("error", {
						error,
						message: error.message
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "open") wrapper = function onOpen() {
					const event = new Event("open");
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else return;
				wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
				wrapper[kListener] = handler;
				if (options.once) this.once(type, wrapper);
				else this.on(type, wrapper);
			},
			/**
			* Remove an event listener.
			*
			* @param {String} type A string representing the event type to remove
			* @param {(Function|Object)} handler The listener to remove
			* @public
			*/
			removeEventListener(type, handler) {
				for (const listener of this.listeners(type)) if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
					this.removeListener(type, listener);
					break;
				}
			}
		},
		MessageEvent
	};
	/**
	* Call an event listener
	*
	* @param {(Function|Object)} listener The listener to call
	* @param {*} thisArg The value to use as `this`` when calling the listener
	* @param {Event} event The event to pass to the listener
	* @private
	*/
	function callListener(listener, thisArg, event) {
		if (typeof listener === "object" && listener.handleEvent) listener.handleEvent.call(listener, event);
		else listener.call(thisArg, event);
	}
}));
// node_modules/ws/lib/extension.js
var require_extension = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Adds an offer to the map of extension offers or a parameter to the map of
	* parameters.
	*
	* @param {Object} dest The map of extension offers or parameters
	* @param {String} name The extension or parameter name
	* @param {(Object|Boolean|String)} elem The extension parameters or the
	*     parameter value
	* @private
	*/
	function push(dest, name, elem) {
		if (dest[name] === void 0) dest[name] = [elem];
		else dest[name].push(elem);
	}
	/**
	* Parses the `Sec-WebSocket-Extensions` header into an object.
	*
	* @param {String} header The field value of the header
	* @return {Object} The parsed object
	* @public
	*/
	function parse(header) {
		const offers = Object.create(null);
		let params = Object.create(null);
		let mustUnescape = false;
		let isEscaping = false;
		let inQuotes = false;
		let extensionName;
		let paramName;
		let start = -1;
		let code = -1;
		let end = -1;
		let i = 0;
		for (; i < header.length; i++) {
			code = header.charCodeAt(i);
			if (extensionName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (i !== 0 && (code === 32 || code === 9)) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					const name = header.slice(start, end);
					if (code === 44) {
						push(offers, name, params);
						params = Object.create(null);
					} else extensionName = name;
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (paramName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 32 || code === 9) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					push(params, header.slice(start, end), true);
					if (code === 44) {
						push(offers, extensionName, params);
						params = Object.create(null);
						extensionName = void 0;
					}
					start = end = -1;
				} else if (code === 61 && start !== -1 && end === -1) {
					paramName = header.slice(start, i);
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (isEscaping) {
				if (tokenChars[code] !== 1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (start === -1) start = i;
				else if (!mustUnescape) mustUnescape = true;
				isEscaping = false;
			} else if (inQuotes) {
				if (tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 34 && start !== -1) {
					inQuotes = false;
					end = i;
				} else if (code === 92) isEscaping = true;
				else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (code === 34 && header.charCodeAt(i - 1) === 61) inQuotes = true;
			else if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (start !== -1 && (code === 32 || code === 9)) {
				if (end === -1) end = i;
			} else if (code === 59 || code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				let value = header.slice(start, end);
				if (mustUnescape) {
					value = value.replace(/\\/g, "");
					mustUnescape = false;
				}
				push(params, paramName, value);
				if (code === 44) {
					push(offers, extensionName, params);
					params = Object.create(null);
					extensionName = void 0;
				}
				paramName = void 0;
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || inQuotes || code === 32 || code === 9) throw new SyntaxError("Unexpected end of input");
		if (end === -1) end = i;
		const token = header.slice(start, end);
		if (extensionName === void 0) push(offers, token, params);
		else {
			if (paramName === void 0) push(params, token, true);
			else if (mustUnescape) push(params, paramName, token.replace(/\\/g, ""));
			else push(params, paramName, token);
			push(offers, extensionName, params);
		}
		return offers;
	}
	/**
	* Builds the `Sec-WebSocket-Extensions` header field value.
	*
	* @param {Object} extensions The map of extensions and parameters to format
	* @return {String} A string representing the given object
	* @public
	*/
	function format(extensions) {
		return Object.keys(extensions).map((extension) => {
			let configurations = extensions[extension];
			if (!Array.isArray(configurations)) configurations = [configurations];
			return configurations.map((params) => {
				return [extension].concat(Object.keys(params).map((k) => {
					let values = params[k];
					if (!Array.isArray(values)) values = [values];
					return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
				})).join("; ");
			}).join(", ");
		}).join(", ");
	}
	module.exports = {
		format,
		parse
	};
}));
// node_modules/ws/lib/websocket.js
var require_websocket = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var EventEmitter = __require("events");
	var https = __require("https");
	var http = __require("http");
	var net = __require("net");
	var querystring = __require("querystring");
	var tls = __require("tls");
	var { randomBytes, createHash } = __require("crypto");
	var { Duplex, Readable } = __require("stream");
	var { URL } = __require("url");
	var PerMessageDeflate = require_permessage_deflate();
	var Receiver = require_receiver();
	var Sender = require_sender();
	var { isBlob } = require_validation();
	var { BINARY_TYPES, CLOSE_TIMEOUT, EMPTY_BUFFER, GUID, kForOnEventAttribute, kListener, kStatusCode, kWebSocket, NOOP } = require_constants();
	var { EventTarget: { addEventListener, removeEventListener } } = require_event_target();
	var { format, parse } = require_extension();
	var { toBuffer } = require_buffer_util();
	var kAborted = Symbol("kAborted");
	var protocolVersions = [8, 13];
	var readyStates = [
		"CONNECTING",
		"OPEN",
		"CLOSING",
		"CLOSED"
	];
	var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
	/**
	* Class representing a WebSocket.
	*
	* @extends EventEmitter
	*/
	var WebSocket = class WebSocket extends EventEmitter {
		/**
		* Create a new `WebSocket`.
		*
		* @param {(String|URL)} address The URL to which to connect
		* @param {(String|String[])} [protocols] The subprotocols
		* @param {Object} [options] Connection options
		*/
		constructor(address, protocols, options) {
			super();
			this._binaryType = BINARY_TYPES[0];
			this._closeCode = 1006;
			this._closeFrameReceived = false;
			this._closeFrameSent = false;
			this._closeMessage = EMPTY_BUFFER;
			this._closeTimer = null;
			this._errorEmitted = false;
			this._extensions = {};
			this._paused = false;
			this._protocol = "";
			this._readyState = WebSocket.CONNECTING;
			this._receiver = null;
			this._sender = null;
			this._socket = null;
			if (address !== null) {
				this._bufferedAmount = 0;
				this._isServer = false;
				this._redirects = 0;
				if (protocols === void 0) {
					if (!options || options.protocols === void 0) protocols = [];
					else if (Array.isArray(options.protocols)) protocols = options.protocols;
					else protocols = [options.protocols];
				} else if (!Array.isArray(protocols)) {
					if (typeof protocols === "object" && protocols !== null) {
						options = protocols;
						if (options.protocols === void 0) protocols = [];
						else if (Array.isArray(options.protocols)) protocols = options.protocols;
						else protocols = [options.protocols];
					} else protocols = [protocols];
				}
				options = initAsClient(this, address, protocols, options);
			} else this._isServer = true;
			if (options.autoPong) {
				this._autoPong = true;
				this._autoPongComplete = () => autoPongComplete(this);
				this._pendingAutoPongs = 0;
				this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
			}
			this._closeTimeout = options.closeTimeout;
		}
		/**
		* For historical reasons, the custom "nodebuffer" type is used by the default
		* instead of "blob".
		*
		* @type {String}
		*/
		get binaryType() {
			return this._binaryType;
		}
		set binaryType(type) {
			if (!BINARY_TYPES.includes(type)) return;
			this._binaryType = type;
			if (this._receiver) this._receiver._binaryType = type;
		}
		/**
		* @type {Number}
		*/
		get bufferedAmount() {
			if (!this._socket) return this._bufferedAmount;
			return this._socket._writableState.length + this._sender._bufferedBytes;
		}
		/**
		* @type {String}
		*/
		get extensions() {
			return Object.keys(this._extensions).join();
		}
		/**
		* @type {Boolean}
		*/
		get isPaused() {
			return this._paused;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onclose() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onerror() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onopen() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onmessage() {
			return null;
		}
		/**
		* @type {String}
		*/
		get protocol() {
			return this._protocol;
		}
		/**
		* @type {Number}
		*/
		get readyState() {
			return this._readyState;
		}
		/**
		* @type {String}
		*/
		get url() {
			return this._url;
		}
		/**
		* Set up the socket and the internal resources.
		*
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Object} options Options object
		* @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Number} [options.maxBufferedChunks=0] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=0] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=0] The maximum allowed message size
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		* @private
		*/
		setSocket(socket, head, options) {
			const receiver = new Receiver({
				allowSynchronousEvents: options.allowSynchronousEvents,
				binaryType: this.binaryType,
				extensions: this._extensions,
				isServer: this._isServer,
				maxBufferedChunks: options.maxBufferedChunks,
				maxFragments: options.maxFragments,
				maxPayload: options.maxPayload,
				skipUTF8Validation: options.skipUTF8Validation
			});
			const sender = new Sender(socket, this._extensions, options.generateMask);
			this._receiver = receiver;
			this._sender = sender;
			this._socket = socket;
			receiver[kWebSocket] = this;
			sender[kWebSocket] = this;
			socket[kWebSocket] = this;
			receiver.on("conclude", receiverOnConclude);
			receiver.on("drain", receiverOnDrain);
			receiver.on("error", receiverOnError);
			receiver.on("message", receiverOnMessage);
			receiver.on("ping", receiverOnPing);
			receiver.on("pong", receiverOnPong);
			sender.onerror = senderOnError;
			if (socket.setTimeout) socket.setTimeout(0);
			if (socket.setNoDelay) socket.setNoDelay();
			if (head.length > 0) socket.unshift(head);
			socket.on("close", socketOnClose);
			socket.on("data", socketOnData);
			socket.on("end", socketOnEnd);
			socket.on("error", socketOnError);
			this._readyState = WebSocket.OPEN;
			this.emit("open");
		}
		/**
		* Emit the `'close'` event.
		*
		* @private
		*/
		emitClose() {
			if (!this._socket) {
				this._readyState = WebSocket.CLOSED;
				this.emit("close", this._closeCode, this._closeMessage);
				return;
			}
			if (this._extensions[PerMessageDeflate.extensionName]) this._extensions[PerMessageDeflate.extensionName].cleanup();
			this._receiver.removeAllListeners();
			this._readyState = WebSocket.CLOSED;
			this.emit("close", this._closeCode, this._closeMessage);
		}
		/**
		* Start a closing handshake.
		*
		*          +----------+   +-----------+   +----------+
		*     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
		*    |     +----------+   +-----------+   +----------+     |
		*          +----------+   +-----------+         |
		* CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
		*          +----------+   +-----------+   |
		*    |           |                        |   +---+        |
		*                +------------------------+-->|fin| - - - -
		*    |         +---+                      |   +---+
		*     - - - - -|fin|<---------------------+
		*              +---+
		*
		* @param {Number} [code] Status code explaining why the connection is closing
		* @param {(String|Buffer)} [data] The reason why the connection is
		*     closing
		* @public
		*/
		close(code, data) {
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this.readyState === WebSocket.CLOSING) {
				if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) this._socket.end();
				return;
			}
			this._sender.close(code, data, !this._isServer, (err) => {
				if (err) return;
				this._closeFrameSent = true;
				if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) this._socket.end();
			});
			this._readyState = WebSocket.CLOSING;
			setCloseTimer(this);
		}
		/**
		* Pause the socket.
		*
		* @public
		*/
		pause() {
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
			this._paused = true;
			this._socket.pause();
		}
		/**
		* Send a ping.
		*
		* @param {*} [data] The data to send
		* @param {Boolean} [mask] Indicates whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when the ping is sent
		* @public
		*/
		ping(data, mask, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			if (mask === void 0) mask = !this._isServer;
			this._sender.ping(data || EMPTY_BUFFER, mask, cb);
		}
		/**
		* Send a pong.
		*
		* @param {*} [data] The data to send
		* @param {Boolean} [mask] Indicates whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when the pong is sent
		* @public
		*/
		pong(data, mask, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			if (mask === void 0) mask = !this._isServer;
			this._sender.pong(data || EMPTY_BUFFER, mask, cb);
		}
		/**
		* Resume the socket.
		*
		* @public
		*/
		resume() {
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
			this._paused = false;
			if (!this._receiver._writableState.needDrain) this._socket.resume();
		}
		/**
		* Send a data message.
		*
		* @param {*} data The message to send
		* @param {Object} [options] Options object
		* @param {Boolean} [options.binary] Specifies whether `data` is binary or
		*     text
		* @param {Boolean} [options.compress] Specifies whether or not to compress
		*     `data`
		* @param {Boolean} [options.fin=true] Specifies whether the fragment is the
		*     last one
		* @param {Boolean} [options.mask] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when data is written out
		* @public
		*/
		send(data, options, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof options === "function") {
				cb = options;
				options = {};
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			const opts = {
				binary: typeof data !== "string",
				mask: !this._isServer,
				compress: true,
				fin: true,
				...options
			};
			if (!this._extensions[PerMessageDeflate.extensionName]) opts.compress = false;
			this._sender.send(data || EMPTY_BUFFER, opts, cb);
		}
		/**
		* Forcibly close the connection.
		*
		* @public
		*/
		terminate() {
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this._socket) {
				this._readyState = WebSocket.CLOSING;
				this._socket.destroy();
			}
		}
	};
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSED", {
		enumerable: true,
		value: readyStates.indexOf("CLOSED")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CLOSED", {
		enumerable: true,
		value: readyStates.indexOf("CLOSED")
	});
	[
		"binaryType",
		"bufferedAmount",
		"extensions",
		"isPaused",
		"protocol",
		"readyState",
		"url"
	].forEach((property) => {
		Object.defineProperty(WebSocket.prototype, property, { enumerable: true });
	});
	[
		"open",
		"error",
		"close",
		"message"
	].forEach((method) => {
		Object.defineProperty(WebSocket.prototype, `on${method}`, {
			enumerable: true,
			get() {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) return listener[kListener];
				return null;
			},
			set(handler) {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) {
					this.removeListener(method, listener);
					break;
				}
				if (typeof handler !== "function") return;
				this.addEventListener(method, handler, { [kForOnEventAttribute]: true });
			}
		});
	});
	WebSocket.prototype.addEventListener = addEventListener;
	WebSocket.prototype.removeEventListener = removeEventListener;
	module.exports = WebSocket;
	/**
	* Initialize a WebSocket client.
	*
	* @param {WebSocket} websocket The client to initialize
	* @param {(String|URL)} address The URL to which to connect
	* @param {Array} protocols The subprotocols
	* @param {Object} [options] Connection options
	* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether any
	*     of the `'message'`, `'ping'`, and `'pong'` events can be emitted multiple
	*     times in the same tick
	* @param {Boolean} [options.autoPong=true] Specifies whether or not to
	*     automatically send a pong in response to a ping
	* @param {Number} [options.closeTimeout=30000] Duration in milliseconds to wait
	*     for the closing handshake to finish after `websocket.close()` is called
	* @param {Function} [options.finishRequest] A function which can be used to
	*     customize the headers of each http request before it is sent
	* @param {Boolean} [options.followRedirects=false] Whether or not to follow
	*     redirects
	* @param {Function} [options.generateMask] The function used to generate the
	*     masking key
	* @param {Number} [options.handshakeTimeout] Timeout in milliseconds for the
	*     handshake request
	* @param {Number} [options.maxBufferedChunks=262144] The maximum number of
	*     buffered data chunks
	* @param {Number} [options.maxFragments=16384] The maximum number of message
	*     fragments
	* @param {Number} [options.maxPayload=104857600] The maximum allowed message
	*     size
	* @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
	*     pending automatic pongs
	* @param {Number} [options.maxRedirects=10] The maximum number of redirects
	*     allowed
	* @param {String} [options.origin] Value of the `Origin` or
	*     `Sec-WebSocket-Origin` header
	* @param {(Boolean|Object)} [options.perMessageDeflate=true] Enable/disable
	*     permessage-deflate
	* @param {Number} [options.protocolVersion=13] Value of the
	*     `Sec-WebSocket-Version` header
	* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	*     not to skip UTF-8 validation for text and close messages
	* @return {Object} The resolved options object used for initialization
	* @private
	*/
	function initAsClient(websocket, address, protocols, options) {
		const opts = {
			allowSynchronousEvents: true,
			autoPong: true,
			closeTimeout: CLOSE_TIMEOUT,
			protocolVersion: protocolVersions[1],
			maxBufferedChunks: 262144,
			maxFragments: 16384,
			maxPayload: 0x6400000,
			maxPendingAutoPongs: 60,
			skipUTF8Validation: false,
			perMessageDeflate: true,
			followRedirects: false,
			maxRedirects: 10,
			...options,
			socketPath: void 0,
			hostname: void 0,
			protocol: void 0,
			protocols: void 0,
			timeout: void 0,
			method: "GET",
			host: void 0,
			path: void 0,
			port: void 0
		};
		if (!protocolVersions.includes(opts.protocolVersion)) throw new RangeError(`Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`);
		let parsedUrl;
		if (address instanceof URL) parsedUrl = address;
		else try {
			parsedUrl = new URL(address);
		} catch {
			throw new SyntaxError(`Invalid URL: ${address}`);
		}
		if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
			parsedUrl = new URL(parsedUrl);
			parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
		}
		websocket._url = parsedUrl.href;
		const isSecure = parsedUrl.protocol === "wss:";
		const isIpcUrl = parsedUrl.protocol === "ws+unix:";
		let invalidUrlMessage;
		if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) invalidUrlMessage = "The URL's protocol must be one of \"ws:\", \"wss:\", \"http:\", \"https:\", or \"ws+unix:\"";
		else if (isIpcUrl && !parsedUrl.pathname) invalidUrlMessage = "The URL's pathname is empty";
		else if (parsedUrl.hash) invalidUrlMessage = "The URL contains a fragment identifier";
		if (invalidUrlMessage) {
			const err = new SyntaxError(invalidUrlMessage);
			if (websocket._redirects === 0) throw err;
			else {
				emitErrorAndClose(websocket, err);
				return;
			}
		}
		const defaultPort = isSecure ? 443 : 80;
		const key = randomBytes(16).toString("base64");
		const request = isSecure ? https.request : http.request;
		const protocolSet = /* @__PURE__ */ new Set();
		let perMessageDeflate;
		opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
		opts.defaultPort = opts.defaultPort || defaultPort;
		opts.port = parsedUrl.port || defaultPort;
		opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
		opts.headers = {
			...opts.headers,
			"Sec-WebSocket-Version": opts.protocolVersion,
			"Sec-WebSocket-Key": key,
			Connection: "Upgrade",
			Upgrade: "websocket"
		};
		opts.path = parsedUrl.pathname + parsedUrl.search;
		opts.timeout = opts.handshakeTimeout;
		if (opts.perMessageDeflate) {
			perMessageDeflate = new PerMessageDeflate({
				...opts.perMessageDeflate,
				isServer: false,
				maxPayload: opts.maxPayload
			});
			opts.headers["Sec-WebSocket-Extensions"] = format({ [PerMessageDeflate.extensionName]: perMessageDeflate.offer() });
		}
		if (protocols.length) {
			for (const protocol of protocols) {
				if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) throw new SyntaxError("An invalid or duplicated subprotocol was specified");
				protocolSet.add(protocol);
			}
			opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
		}
		if (opts.origin) {
			if (opts.protocolVersion < 13) opts.headers["Sec-WebSocket-Origin"] = opts.origin;
			else opts.headers.Origin = opts.origin;
		}
		if (parsedUrl.username || parsedUrl.password) opts.auth = `${querystring.unescape(parsedUrl.username)}:${querystring.unescape(parsedUrl.password)}`;
		if (isIpcUrl) {
			const i = opts.path.indexOf(":");
			if (i === -1) {
				opts.socketPath = opts.path;
				opts.path = "";
			} else {
				opts.socketPath = opts.path.slice(0, i);
				opts.path = opts.path.slice(i + 1);
			}
		}
		let req;
		if (opts.followRedirects) {
			if (websocket._redirects === 0) {
				websocket._originalIpc = isIpcUrl;
				websocket._originalSecure = isSecure;
				websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
				const headers = options && options.headers;
				options = {
					...options,
					headers: {}
				};
				if (headers) for (const [key, value] of Object.entries(headers)) options.headers[key.toLowerCase()] = value;
			} else if (websocket.listenerCount("redirect") === 0) {
				const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
				if (!isSameHost || websocket._originalSecure && !isSecure) {
					delete opts.headers.authorization;
					delete opts.headers.cookie;
					if (!isSameHost) delete opts.headers.host;
					opts.auth = void 0;
				}
			}
			if (opts.auth && !options.headers.authorization) options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
			try {
				req = websocket._req = request(opts);
			} catch (err) {
				if (websocket._redirects === 0) throw err;
				emitErrorAndClose(websocket, err);
				return;
			}
			if (websocket._redirects) websocket.emit("redirect", websocket.url, req);
		} else req = websocket._req = request(opts);
		if (opts.timeout) req.on("timeout", () => {
			abortHandshake(websocket, req, "Opening handshake has timed out");
		});
		req.on("error", (err) => {
			if (req === null || req[kAborted]) return;
			req = websocket._req = null;
			emitErrorAndClose(websocket, err);
		});
		req.on("information", (info) => {
			if (req[kAborted]) return;
			abortHandshake(websocket, req, `Unexpected server response: ${info.statusCode}`);
		});
		req.on("response", (res) => {
			if (req[kAborted]) return;
			const location = res.headers.location;
			const statusCode = res.statusCode;
			if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
				if (++websocket._redirects > opts.maxRedirects) {
					abortHandshake(websocket, req, "Maximum redirects exceeded");
					return;
				}
				req.abort();
				let addr;
				try {
					addr = new URL(location, address);
				} catch (e) {
					emitErrorAndClose(websocket, /* @__PURE__ */ new SyntaxError(`Invalid URL: ${location}`));
					return;
				}
				initAsClient(websocket, addr, protocols, options);
			} else if (!websocket.emit("unexpected-response", req, res)) abortHandshake(websocket, req, `Unexpected server response: ${res.statusCode}`);
		});
		req.on("upgrade", (res, socket, head) => {
			if (req[kAborted]) return;
			websocket.emit("upgrade", res);
			if (websocket.readyState !== WebSocket.CONNECTING) return;
			req = websocket._req = null;
			const upgrade = res.headers.upgrade;
			if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
				abortHandshake(websocket, socket, "Invalid Upgrade header");
				return;
			}
			const digest = createHash("sha1").update(key + GUID).digest("base64");
			if (res.headers["sec-websocket-accept"] !== digest) {
				abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
				return;
			}
			const serverProt = res.headers["sec-websocket-protocol"];
			let protError;
			if (serverProt !== void 0) {
				if (!protocolSet.size) protError = "Server sent a subprotocol but none was requested";
				else if (!protocolSet.has(serverProt)) protError = "Server sent an invalid subprotocol";
			} else if (protocolSet.size) protError = "Server sent no subprotocol";
			if (protError) {
				abortHandshake(websocket, socket, protError);
				return;
			}
			if (serverProt) websocket._protocol = serverProt;
			const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
			if (secWebSocketExtensions !== void 0) {
				if (!perMessageDeflate) {
					abortHandshake(websocket, socket, "Server sent a Sec-WebSocket-Extensions header but no extension was requested");
					return;
				}
				let extensions;
				try {
					extensions = parse(secWebSocketExtensions);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
					return;
				}
				const extensionNames = Object.keys(extensions);
				if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate.extensionName) {
					abortHandshake(websocket, socket, "Server indicated an extension that was not requested");
					return;
				}
				try {
					perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
					return;
				}
				websocket._extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
			}
			websocket.setSocket(socket, head, {
				allowSynchronousEvents: opts.allowSynchronousEvents,
				generateMask: opts.generateMask,
				maxBufferedChunks: opts.maxBufferedChunks,
				maxFragments: opts.maxFragments,
				maxPayload: opts.maxPayload,
				skipUTF8Validation: opts.skipUTF8Validation
			});
		});
		if (opts.finishRequest) opts.finishRequest(req, websocket);
		else req.end();
		return opts;
	}
	/**
	* Emit the `'error'` and `'close'` events.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {Error} err The error to emit
	* @private
	*/
	function emitErrorAndClose(websocket, err) {
		websocket._readyState = WebSocket.CLOSING;
		websocket._errorEmitted = true;
		websocket.emit("error", err);
		websocket.emitClose();
	}
	/**
	* Create a `net.Socket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {net.Socket} The newly created socket used to start the connection
	* @private
	*/
	function netConnect(options) {
		options.path = options.socketPath;
		return net.connect(options);
	}
	/**
	* Create a `tls.TLSSocket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {tls.TLSSocket} The newly created socket used to start the connection
	* @private
	*/
	function tlsConnect(options) {
		options.path = void 0;
		if (!options.servername && options.servername !== "") options.servername = net.isIP(options.host) ? "" : options.host;
		return tls.connect(options);
	}
	/**
	* Abort the handshake and emit an error.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {(http.ClientRequest|net.Socket|tls.Socket)} stream The request to
	*     abort or the socket to destroy
	* @param {String} message The error message
	* @private
	*/
	function abortHandshake(websocket, stream, message) {
		websocket._readyState = WebSocket.CLOSING;
		const err = new Error(message);
		Error.captureStackTrace(err, abortHandshake);
		if (stream.setHeader) {
			stream[kAborted] = true;
			stream.abort();
			if (stream.socket && !stream.socket.destroyed) stream.socket.destroy();
			process.nextTick(emitErrorAndClose, websocket, err);
		} else {
			stream.destroy(err);
			stream.once("error", websocket.emit.bind(websocket, "error"));
			stream.once("close", websocket.emitClose.bind(websocket));
		}
	}
	/**
	* Handle cases where the `ping()`, `pong()`, or `send()` methods are called
	* when the `readyState` attribute is `CLOSING` or `CLOSED`.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {*} [data] The data to send
	* @param {Function} [cb] Callback
	* @private
	*/
	function sendAfterClose(websocket, data, cb) {
		if (data) {
			const length = isBlob(data) ? data.size : toBuffer(data).length;
			if (websocket._socket) websocket._sender._bufferedBytes += length;
			else websocket._bufferedAmount += length;
		}
		if (cb) {
			const err = /* @__PURE__ */ new Error(`WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`);
			process.nextTick(cb, err);
		}
	}
	/**
	* The listener of the `Receiver` `'conclude'` event.
	*
	* @param {Number} code The status code
	* @param {Buffer} reason The reason for closing
	* @private
	*/
	function receiverOnConclude(code, reason) {
		const websocket = this[kWebSocket];
		websocket._closeFrameReceived = true;
		websocket._closeCode = code;
		if (reason.length === 0) websocket._closeMessage = EMPTY_BUFFER;
		else {
			websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
			websocket._closeMessage.set(reason);
		}
		if (websocket._socket[kWebSocket] === void 0) return;
		websocket._socket.removeListener("data", socketOnData);
		process.nextTick(resume, websocket._socket);
		if (code === 1005) websocket.close();
		else websocket.close(code, reason);
	}
	/**
	* The listener of the `Receiver` `'drain'` event.
	*
	* @private
	*/
	function receiverOnDrain() {
		const websocket = this[kWebSocket];
		if (!websocket.isPaused) websocket._socket.resume();
	}
	/**
	* The listener of the `Receiver` `'error'` event.
	*
	* @param {(RangeError|Error)} err The emitted error
	* @private
	*/
	function receiverOnError(err) {
		const websocket = this[kWebSocket];
		if (websocket._socket[kWebSocket] !== void 0) {
			websocket._socket.removeListener("data", socketOnData);
			process.nextTick(resume, websocket._socket);
			websocket.close(err[kStatusCode]);
		}
		if (!websocket._errorEmitted) {
			websocket._errorEmitted = true;
			websocket.emit("error", err);
		}
	}
	/**
	* The listener of the `Receiver` `'finish'` event.
	*
	* @private
	*/
	function receiverOnFinish() {
		this[kWebSocket].emitClose();
	}
	/**
	* The listener of the `Receiver` `'message'` event.
	*
	* @param {Buffer|ArrayBuffer|Buffer[])} data The message
	* @param {Boolean} isBinary Specifies whether the message is binary or not
	* @private
	*/
	function receiverOnMessage(data, isBinary) {
		this[kWebSocket].emit("message", data, isBinary);
	}
	/**
	* The listener of the `Receiver` `'ping'` event.
	*
	* @param {Buffer} data The data included in the ping frame
	* @private
	*/
	function receiverOnPing(data) {
		const websocket = this[kWebSocket];
		if (websocket._autoPong && websocket.readyState === WebSocket.OPEN) {
			if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) websocket.terminate();
			else {
				websocket._pendingAutoPongs++;
				websocket.pong(data, !this._isServer, websocket._autoPongComplete);
			}
		}
		websocket.emit("ping", data);
	}
	/**
	* The callback for automatic pong responses.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function autoPongComplete(websocket) {
		websocket._pendingAutoPongs--;
	}
	/**
	* The listener of the `Receiver` `'pong'` event.
	*
	* @param {Buffer} data The data included in the pong frame
	* @private
	*/
	function receiverOnPong(data) {
		this[kWebSocket].emit("pong", data);
	}
	/**
	* Resume a readable stream
	*
	* @param {Readable} stream The readable stream
	* @private
	*/
	function resume(stream) {
		stream.resume();
	}
	/**
	* The `Sender` error event handler.
	*
	* @param {Error} err The error
	* @private
	*/
	function senderOnError(err) {
		const websocket = this[kWebSocket];
		if (websocket.readyState === WebSocket.CLOSED) return;
		if (websocket.readyState === WebSocket.OPEN) {
			websocket._readyState = WebSocket.CLOSING;
			setCloseTimer(websocket);
		}
		this._socket.end();
		if (!websocket._errorEmitted) {
			websocket._errorEmitted = true;
			websocket.emit("error", err);
		}
	}
	/**
	* Set a timer to destroy the underlying raw socket of a WebSocket.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function setCloseTimer(websocket) {
		websocket._closeTimer = setTimeout(websocket._socket.destroy.bind(websocket._socket), websocket._closeTimeout);
	}
	/**
	* The listener of the socket `'close'` event.
	*
	* @private
	*/
	function socketOnClose() {
		const websocket = this[kWebSocket];
		this.removeListener("close", socketOnClose);
		this.removeListener("data", socketOnData);
		this.removeListener("end", socketOnEnd);
		websocket._readyState = WebSocket.CLOSING;
		if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
			const chunk = this.read(this._readableState.length);
			websocket._receiver.write(chunk);
		}
		websocket._receiver.end();
		this[kWebSocket] = void 0;
		clearTimeout(websocket._closeTimer);
		if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) websocket.emitClose();
		else {
			websocket._receiver.on("error", receiverOnFinish);
			websocket._receiver.on("finish", receiverOnFinish);
		}
	}
	/**
	* The listener of the socket `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function socketOnData(chunk) {
		if (!this[kWebSocket]._receiver.write(chunk)) this.pause();
	}
	/**
	* The listener of the socket `'end'` event.
	*
	* @private
	*/
	function socketOnEnd() {
		const websocket = this[kWebSocket];
		websocket._readyState = WebSocket.CLOSING;
		websocket._receiver.end();
		this.end();
	}
	/**
	* The listener of the socket `'error'` event.
	*
	* @private
	*/
	function socketOnError() {
		const websocket = this[kWebSocket];
		this.removeListener("error", socketOnError);
		this.on("error", NOOP);
		if (websocket) {
			websocket._readyState = WebSocket.CLOSING;
			this.destroy();
		}
	}
}));
// node_modules/ws/lib/stream.js
var require_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	require_websocket();
	var { Duplex } = __require("stream");
	/**
	* Emits the `'close'` event on a stream.
	*
	* @param {Duplex} stream The stream.
	* @private
	*/
	function emitClose(stream) {
		stream.emit("close");
	}
	/**
	* The listener of the `'end'` event.
	*
	* @private
	*/
	function duplexOnEnd() {
		if (!this.destroyed && this._writableState.finished) this.destroy();
	}
	/**
	* The listener of the `'error'` event.
	*
	* @param {Error} err The error
	* @private
	*/
	function duplexOnError(err) {
		this.removeListener("error", duplexOnError);
		this.destroy();
		if (this.listenerCount("error") === 0) this.emit("error", err);
	}
	/**
	* Wraps a `WebSocket` in a duplex stream.
	*
	* @param {WebSocket} ws The `WebSocket` to wrap
	* @param {Object} [options] The options for the `Duplex` constructor
	* @return {Duplex} The duplex stream
	* @public
	*/
	function createWebSocketStream(ws, options) {
		let terminateOnDestroy = true;
		const duplex = new Duplex({
			...options,
			autoDestroy: false,
			emitClose: false,
			objectMode: false,
			writableObjectMode: false
		});
		ws.on("message", function message(msg, isBinary) {
			const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
			if (!duplex.push(data)) ws.pause();
		});
		ws.once("error", function error(err) {
			if (duplex.destroyed) return;
			terminateOnDestroy = false;
			duplex.destroy(err);
		});
		ws.once("close", function close() {
			if (duplex.destroyed) return;
			duplex.push(null);
		});
		duplex._destroy = function(err, callback) {
			if (ws.readyState === ws.CLOSED) {
				callback(err);
				process.nextTick(emitClose, duplex);
				return;
			}
			let called = false;
			ws.once("error", function error(err) {
				called = true;
				callback(err);
			});
			ws.once("close", function close() {
				if (!called) callback(err);
				process.nextTick(emitClose, duplex);
			});
			if (terminateOnDestroy) ws.terminate();
		};
		duplex._final = function(callback) {
			if (ws.readyState === ws.CONNECTING) {
				ws.once("open", function open() {
					duplex._final(callback);
				});
				return;
			}
			if (ws._socket === null) return;
			if (ws._socket._writableState.finished) {
				callback();
				if (duplex._readableState.endEmitted) duplex.destroy();
			} else {
				ws._socket.once("finish", function finish() {
					callback();
				});
				ws.close();
			}
		};
		duplex._read = function() {
			if (ws.isPaused) ws.resume();
		};
		duplex._write = function(chunk, encoding, callback) {
			if (ws.readyState === ws.CONNECTING) {
				ws.once("open", function open() {
					duplex._write(chunk, encoding, callback);
				});
				return;
			}
			ws.send(chunk, callback);
		};
		duplex.on("end", duplexOnEnd);
		duplex.on("error", duplexOnError);
		return duplex;
	}
	module.exports = createWebSocketStream;
}));
// node_modules/ws/lib/subprotocol.js
var require_subprotocol = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Parses the `Sec-WebSocket-Protocol` header into a set of subprotocol names.
	*
	* @param {String} header The field value of the header
	* @return {Set} The subprotocol names
	* @public
	*/
	function parse(header) {
		const protocols = /* @__PURE__ */ new Set();
		let start = -1;
		let end = -1;
		let i = 0;
		for (; i < header.length; i++) {
			const code = header.charCodeAt(i);
			if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (i !== 0 && (code === 32 || code === 9)) {
				if (end === -1 && start !== -1) end = i;
			} else if (code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				const protocol = header.slice(start, end);
				if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
				protocols.add(protocol);
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || end !== -1) throw new SyntaxError("Unexpected end of input");
		const protocol = header.slice(start, i);
		if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
		protocols.add(protocol);
		return protocols;
	}
	module.exports = { parse };
}));
// node_modules/ws/lib/websocket-server.js
var require_websocket_server = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var EventEmitter = __require("events");
	var http = __require("http");
	var { Duplex } = __require("stream");
	var { createHash } = __require("crypto");
	var extension = require_extension();
	var PerMessageDeflate = require_permessage_deflate();
	var subprotocol = require_subprotocol();
	var WebSocket = require_websocket();
	var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
	var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
	var RUNNING = 0;
	var CLOSING = 1;
	var CLOSED = 2;
	/**
	* Class representing a WebSocket server.
	*
	* @extends EventEmitter
	*/
	var WebSocketServer = class extends EventEmitter {
		/**
		* Create a `WebSocketServer` instance.
		*
		* @param {Object} options Configuration options
		* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {Boolean} [options.autoPong=true] Specifies whether or not to
		*     automatically send a pong in response to a ping
		* @param {Number} [options.backlog=511] The maximum length of the queue of
		*     pending connections
		* @param {Boolean} [options.clientTracking=true] Specifies whether or not to
		*     track clients
		* @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
		*     wait for the closing handshake to finish after `websocket.close()` is
		*     called
		* @param {Function} [options.handleProtocols] A hook to handle protocols
		* @param {String} [options.host] The hostname where to bind the server
		* @param {Number} [options.maxBufferedChunks=262144] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=16384] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=104857600] The maximum allowed message
		*     size
		* @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
		*     pending automatic pongs
		* @param {Boolean} [options.noServer=false] Enable no server mode
		* @param {String} [options.path] Accept only connections matching this path
		* @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
		*     permessage-deflate
		* @param {Number} [options.port] The port where to bind the server
		* @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
		*     server to use
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		* @param {Function} [options.verifyClient] A hook to reject connections
		* @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
		*     class to use. It must be the `WebSocket` class or class that extends it
		* @param {Function} [callback] A listener for the `listening` event
		*/
		constructor(options, callback) {
			super();
			options = {
				allowSynchronousEvents: true,
				autoPong: true,
				maxBufferedChunks: 262144,
				maxFragments: 16384,
				maxPayload: 0x6400000,
				maxPendingAutoPongs: 60,
				skipUTF8Validation: false,
				perMessageDeflate: false,
				handleProtocols: null,
				clientTracking: true,
				closeTimeout: CLOSE_TIMEOUT,
				verifyClient: null,
				noServer: false,
				backlog: null,
				server: null,
				host: null,
				path: null,
				port: null,
				WebSocket,
				...options
			};
			if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) throw new TypeError("One and only one of the \"port\", \"server\", or \"noServer\" options must be specified");
			if (options.port != null) {
				this._server = http.createServer((req, res) => {
					const body = http.STATUS_CODES[426];
					res.writeHead(426, {
						Connection: "Upgrade",
						"Content-Length": body.length,
						"Content-Type": "text/plain",
						Upgrade: "websocket"
					});
					res.end(body);
				});
				this._server.listen(options.port, options.host, options.backlog, callback);
			} else if (options.server) this._server = options.server;
			if (this._server) {
				const emitConnection = this.emit.bind(this, "connection");
				this._removeListeners = addListeners(this._server, {
					listening: this.emit.bind(this, "listening"),
					error: this.emit.bind(this, "error"),
					upgrade: (req, socket, head) => {
						this.handleUpgrade(req, socket, head, emitConnection);
					}
				});
			}
			if (options.perMessageDeflate === true) options.perMessageDeflate = {};
			if (options.clientTracking) {
				this.clients = /* @__PURE__ */ new Set();
				this._shouldEmitClose = false;
			}
			this.options = options;
			this._state = RUNNING;
		}
		/**
		* Returns the bound address, the address family name, and port of the server
		* as reported by the operating system if listening on an IP socket.
		* If the server is listening on a pipe or UNIX domain socket, the name is
		* returned as a string.
		*
		* @return {(Object|String|null)} The address of the server
		* @public
		*/
		address() {
			if (this.options.noServer) throw new Error("The server is operating in \"noServer\" mode");
			if (!this._server) return null;
			return this._server.address();
		}
		/**
		* Stop the server from accepting new connections and emit the `'close'` event
		* when all existing connections are closed.
		*
		* @param {Function} [cb] A one-time listener for the `'close'` event
		* @public
		*/
		close(cb) {
			if (this._state === CLOSED) {
				if (cb) this.once("close", () => {
					cb(/* @__PURE__ */ new Error("The server is not running"));
				});
				process.nextTick(emitClose, this);
				return;
			}
			if (cb) this.once("close", cb);
			if (this._state === CLOSING) return;
			this._state = CLOSING;
			if (this.options.noServer || this.options.server) {
				if (this._server) {
					this._removeListeners();
					this._removeListeners = this._server = null;
				}
				if (this.clients) {
					if (!this.clients.size) process.nextTick(emitClose, this);
					else this._shouldEmitClose = true;
				} else process.nextTick(emitClose, this);
			} else {
				const server = this._server;
				this._removeListeners();
				this._removeListeners = this._server = null;
				server.close(() => {
					emitClose(this);
				});
			}
		}
		/**
		* See if a given request should be handled by this server instance.
		*
		* @param {http.IncomingMessage} req Request object to inspect
		* @return {Boolean} `true` if the request is valid, else `false`
		* @public
		*/
		shouldHandle(req) {
			if (this.options.path) {
				const index = req.url.indexOf("?");
				if ((index !== -1 ? req.url.slice(0, index) : req.url) !== this.options.path) return false;
			}
			return true;
		}
		/**
		* Handle a HTTP Upgrade request.
		*
		* @param {http.IncomingMessage} req The request object
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Function} cb Callback
		* @public
		*/
		handleUpgrade(req, socket, head, cb) {
			socket.on("error", socketOnError);
			const key = req.headers["sec-websocket-key"];
			const upgrade = req.headers.upgrade;
			const version = req.headers["sec-websocket-version"];
			if (req.method !== "GET") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 405, "Invalid HTTP method", { Allow: "GET" });
				return;
			}
			if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Upgrade header");
				return;
			}
			if (key === void 0 || !keyRegex.test(key)) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Key header");
				return;
			}
			if (version !== "13" && version !== "8") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Version header", { "Sec-WebSocket-Version": "13, 8" });
				return;
			}
			if (!this.shouldHandle(req)) {
				abortHandshake(socket, 400);
				return;
			}
			const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
			let protocols = /* @__PURE__ */ new Set();
			if (secWebSocketProtocol !== void 0) try {
				protocols = subprotocol.parse(secWebSocketProtocol);
			} catch (err) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Sec-WebSocket-Protocol header");
				return;
			}
			const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
			const extensions = {};
			if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
				const perMessageDeflate = new PerMessageDeflate({
					...this.options.perMessageDeflate,
					isServer: true,
					maxPayload: this.options.maxPayload
				});
				try {
					const offers = extension.parse(secWebSocketExtensions);
					if (offers[PerMessageDeflate.extensionName]) {
						perMessageDeflate.accept(offers[PerMessageDeflate.extensionName]);
						extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
					}
				} catch (err) {
					abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid or unacceptable Sec-WebSocket-Extensions header");
					return;
				}
			}
			if (this.options.verifyClient) {
				const info = {
					origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
					secure: !!(req.socket.authorized || req.socket.encrypted),
					req
				};
				if (this.options.verifyClient.length === 2) {
					this.options.verifyClient(info, (verified, code, message, headers) => {
						if (!verified) return abortHandshake(socket, code || 401, message, headers);
						this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
					});
					return;
				}
				if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
			}
			this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
		}
		/**
		* Upgrade the connection to WebSocket.
		*
		* @param {Object} extensions The accepted extensions
		* @param {String} key The value of the `Sec-WebSocket-Key` header
		* @param {Set} protocols The subprotocols
		* @param {http.IncomingMessage} req The request object
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Function} cb Callback
		* @throws {Error} If called more than once with the same socket
		* @private
		*/
		completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
			if (!socket.readable || !socket.writable) return socket.destroy();
			if (socket[kWebSocket]) throw new Error("server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration");
			if (this._state > RUNNING) return abortHandshake(socket, 503);
			const headers = [
				"HTTP/1.1 101 Switching Protocols",
				"Upgrade: websocket",
				"Connection: Upgrade",
				`Sec-WebSocket-Accept: ${createHash("sha1").update(key + GUID).digest("base64")}`
			];
			const ws = new this.options.WebSocket(null, void 0, this.options);
			if (protocols.size) {
				const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
				if (protocol) {
					headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
					ws._protocol = protocol;
				}
			}
			if (extensions[PerMessageDeflate.extensionName]) {
				const params = extensions[PerMessageDeflate.extensionName].params;
				const value = extension.format({ [PerMessageDeflate.extensionName]: [params] });
				headers.push(`Sec-WebSocket-Extensions: ${value}`);
				ws._extensions = extensions;
			}
			this.emit("headers", headers, req);
			socket.write(headers.concat("\r\n").join("\r\n"));
			socket.removeListener("error", socketOnError);
			ws.setSocket(socket, head, {
				allowSynchronousEvents: this.options.allowSynchronousEvents,
				maxBufferedChunks: this.options.maxBufferedChunks,
				maxFragments: this.options.maxFragments,
				maxPayload: this.options.maxPayload,
				skipUTF8Validation: this.options.skipUTF8Validation
			});
			if (this.clients) {
				this.clients.add(ws);
				ws.on("close", () => {
					this.clients.delete(ws);
					if (this._shouldEmitClose && !this.clients.size) process.nextTick(emitClose, this);
				});
			}
			cb(ws, req);
		}
	};
	module.exports = WebSocketServer;
	/**
	* Add event listeners on an `EventEmitter` using a map of <event, listener>
	* pairs.
	*
	* @param {EventEmitter} server The event emitter
	* @param {Object.<String, Function>} map The listeners to add
	* @return {Function} A function that will remove the added listeners when
	*     called
	* @private
	*/
	function addListeners(server, map) {
		for (const event of Object.keys(map)) server.on(event, map[event]);
		return function removeListeners() {
			for (const event of Object.keys(map)) server.removeListener(event, map[event]);
		};
	}
	/**
	* Emit a `'close'` event on an `EventEmitter`.
	*
	* @param {EventEmitter} server The event emitter
	* @private
	*/
	function emitClose(server) {
		server._state = CLOSED;
		server.emit("close");
	}
	/**
	* Handle socket errors.
	*
	* @private
	*/
	function socketOnError() {
		this.destroy();
	}
	/**
	* Close the connection when preconditions are not fulfilled.
	*
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} [message] The HTTP response body
	* @param {Object} [headers] Additional HTTP response headers
	* @private
	*/
	function abortHandshake(socket, code, message, headers) {
		message = message || http.STATUS_CODES[code];
		headers = {
			Connection: "close",
			"Content-Type": "text/html",
			"Content-Length": Buffer.byteLength(message),
			...headers
		};
		socket.once("finish", socket.destroy);
		socket.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\n` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message);
	}
	/**
	* Emit a `'wsClientError'` event on a `WebSocketServer` if there is at least
	* one listener for it, otherwise call `abortHandshake()`.
	*
	* @param {WebSocketServer} server The WebSocket server
	* @param {http.IncomingMessage} req The request object
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} message The HTTP response body
	* @param {Object} [headers] The HTTP response headers
	* @private
	*/
	function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
		if (server.listenerCount("wsClientError")) {
			const err = new Error(message);
			Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
			server.emit("wsClientError", err, socket, req);
		} else abortHandshake(socket, code, message, headers);
	}
}));
require_stream();
require_extension();
require_permessage_deflate();
require_receiver();
require_sender();
require_subprotocol();
var import_websocket = /* @__PURE__ */ __toESM(require_websocket(), 1);
require_websocket_server();
var wrapper_default = import_websocket.default;
// electron/services/lcuClient.ts
var RETRY_MS = 3e3;
var ACCEPT_RETRY_MS = 600;
var RUNE_PAGE_PREFIX = "DRAFT";
function aggregate(items) {
	const m = /* @__PURE__ */ new Map();
	for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
	return [...m.entries()];
}
/** Lockfile: "LeagueClient:<pid>:<porta>:<senha>:<protocolo>" */
function parseLockfile(content) {
	const parts = content.trim().split(":");
	if (parts.length < 5) return null;
	const port = Number(parts[2]);
	if (!Number.isInteger(port) || port <= 0) return null;
	return {
		port,
		password: parts[3],
		protocol: parts[4]
	};
}
/** Extrai porta, token e pasta de instalação da linha de comando do LeagueClientUx. */
function parseCommandLine(cmd) {
	const port = /--app-port=(\d+)/.exec(cmd)?.[1];
	const token = /--remoting-auth-token=([\w-]+)/.exec(cmd)?.[1];
	if (!port || !token) return null;
	const dir = /--install-directory=(.+?)(?:"|\s--|$)/.exec(cmd)?.[1]?.trim() ?? null;
	return {
		port: Number(port),
		password: token,
		protocol: "https",
		installDir: dir
	};
}
function findClientCommandLine() {
	return new Promise((resolve) => {
		if (process.platform === "win32") execFile("powershell.exe", [
			"-NoProfile",
			"-NonInteractive",
			"-Command",
			"Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine"
		], {
			windowsHide: true,
			timeout: 8e3
		}, (err, stdout) => resolve(err ? null : stdout.trim() || null));
		else if (process.platform === "darwin") execFile("ps", [
			"-A",
			"-o",
			"args"
		], { timeout: 5e3 }, (err, stdout) => {
			if (err) return resolve(null);
			resolve(stdout.split("\n").find((l) => l.includes("LeagueClientUx") && l.includes("--app-port")) ?? null);
		});
		else resolve(null);
	});
}
async function discoverCredentials(installPath) {
	const cmd = await findClientCommandLine();
	const fromCmd = cmd ? parseCommandLine(cmd) : null;
	if (fromCmd) return fromCmd;
	try {
		return parseLockfile(await readFile(join(installPath, "lockfile"), "utf8"));
	} catch {
		return null;
	}
}
function toSummoner(s) {
	return {
		gameName: s.gameName,
		tagLine: s.tagLine,
		profileIconId: s.profileIconId,
		puuid: s.puuid || null
	};
}
var LcuClient = class {
	getSettings;
	onStatus;
	onChampSelect;
	log;
	creds = null;
	ws = null;
	timer = null;
	stopped = false;
	accepting = false;
	queueTimer = null;
	region = null;
	status = {
		connected: false,
		phase: null,
		summoner: null,
		region: null,
		latencyMs: null,
		lastAutoAcceptAt: null,
		error: null
	};
	agent = new https.Agent({
		rejectUnauthorized: false,
		keepAlive: true
	});
	constructor(getSettings, onStatus, onChampSelect = () => {}, log = () => {}) {
		this.getSettings = getSettings;
		this.onStatus = onStatus;
		this.onChampSelect = onChampSelect;
		this.log = log;
	}
	start() {
		this.stopped = false;
		this.tryConnect();
	}
	stop() {
		this.stopped = true;
		this.watchQueue(null);
		if (this.timer) clearTimeout(this.timer);
		this.ws?.close();
		this.ws = null;
	}
	getStatus() {
		return this.status;
	}
	setStatus(patch) {
		this.status = {
			...this.status,
			...patch
		};
		this.onStatus(this.status);
	}
	scheduleRetry() {
		if (this.stopped) return;
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.tryConnect(), RETRY_MS);
	}
	async tryConnect() {
		if (this.stopped || this.ws) return;
		const creds = await discoverCredentials(this.getSettings().leagueInstallPath);
		if (!creds) {
			if (this.status.connected || this.status.error) this.setStatus({
				connected: false,
				phase: null,
				error: null
			});
			return this.scheduleRetry();
		}
		this.creds = creds;
		try {
			await this.request("GET", "/riotclient/region-locale");
		} catch {
			return this.scheduleRetry();
		}
		this.openSocket(creds);
	}
	openSocket(creds) {
		const auth = Buffer.from(`riot:${creds.password}`).toString("base64");
		const ws = new wrapper_default(`wss://127.0.0.1:${creds.port}/`, "wamp", {
			headers: { Authorization: `Basic ${auth}` },
			rejectUnauthorized: false
		});
		this.ws = ws;
		ws.on("open", () => {
			ws.send(JSON.stringify([5, "OnJsonApiEvent_lol-gameflow_v1_gameflow-phase"]));
			ws.send(JSON.stringify([5, "OnJsonApiEvent_lol-matchmaking_v1_ready-check"]));
			ws.send(JSON.stringify([5, "OnJsonApiEvent_lol-summoner_v1_current-summoner"]));
			ws.send(JSON.stringify([5, "OnJsonApiEvent_lol-champ-select_v1_session"]));
			this.setStatus({
				connected: true,
				error: null
			});
			this.refreshInitialState();
		});
		ws.on("message", (raw) => {
			let msg;
			try {
				msg = JSON.parse(raw.toString());
			} catch {
				return;
			}
			if (!Array.isArray(msg) || msg[0] !== 8 || !msg[2]) return;
			const { uri, data, eventType } = msg[2];
			this.handleEvent(uri, eventType, data);
		});
		const onDown = () => {
			if (this.ws !== ws) return;
			this.ws = null;
			this.creds = null;
			this.watchQueue(null);
			this.setStatus({
				connected: false,
				phase: null,
				summoner: null,
				latencyMs: null
			});
			this.onChampSelect(null);
			this.scheduleRetry();
		};
		ws.on("close", onDown);
		ws.on("error", onDown);
	}
	async refreshInitialState() {
		try {
			const [phase, summoner, region] = await Promise.all([
				this.request("GET", "/lol-gameflow/v1/gameflow-phase"),
				this.request("GET", "/lol-summoner/v1/current-summoner").catch(() => null),
				this.request("GET", "/riotclient/region-locale").catch(() => null)
			]);
			this.setStatus({
				phase,
				summoner: summoner ? toSummoner(summoner) : null,
				region: region?.region ?? null
			});
			this.watchQueue(phase);
			if (phase === "ChampSelect") {
				const session = await this.request("GET", "/lol-champ-select/v1/session").catch(() => null);
				if (session) this.onChampSelect(session);
			}
			if (phase === "ReadyCheck") this.maybeAutoAccept();
		} catch (e) {
			this.setStatus({ error: e.message });
		}
	}
	handleEvent(uri, eventType, data) {
		if (uri === "/lol-gameflow/v1/gameflow-phase") this.phaseChanged(data ?? null);
		else if (uri === "/lol-champ-select/v1/session") this.onChampSelect(eventType === "Delete" ? null : data ?? null);
		else if (uri === "/lol-matchmaking/v1/ready-check" && eventType !== "Delete" && data) {
			const rc = data;
			if (rc.state === "InProgress" && rc.playerResponse === "None") this.maybeAutoAccept();
		} else if (uri === "/lol-summoner/v1/current-summoner" && data) this.setStatus({ summoner: toSummoner(data) });
	}
	/**
	* Aceita a fila. Começa pelo evento do ready-check ou pela fase "ReadyCheck"
	* (o que chegar primeiro) e insiste até o cliente confirmar, porque o evento
	* pode se perder ou o cliente pode recusar a primeira tentativa.
	*/
	maybeAutoAccept() {
		if (this.accepting || !this.getSettings().autoAccept) return;
		this.accepting = true;
		this.acceptLoop().finally(() => this.accepting = false);
	}
	async acceptLoop() {
		const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
		const { autoAcceptDelayMs } = this.getSettings();
		if (autoAcceptDelayMs) await sleep(autoAcceptDelayMs);
		let posted = 0;
		let lastError = "";
		for (const until = Date.now() + 14e3; Date.now() < until && !this.stopped && this.getSettings().autoAccept; await sleep(ACCEPT_RETRY_MS)) try {
			const now = await this.request("GET", "/lol-matchmaking/v1/ready-check");
			if (now?.playerResponse === "Declined") return this.log("fila: você recusou, não aceito");
			if (now?.playerResponse === "Accepted") {
				if (posted) {
					this.setStatus({
						lastAutoAcceptAt: Date.now(),
						error: null
					});
					this.log(`fila aceita (${posted} tentativa(s))`);
				}
				return;
			}
			if (now?.state !== "InProgress") {
				if (now?.state && now.state !== "Invalid") return;
				continue;
			}
			posted++;
			await this.request("POST", "/lol-matchmaking/v1/ready-check/accept");
		} catch (e) {
			const msg = e.message;
			if (msg !== lastError) this.log(`aceitar fila: ${msg}`);
			lastError = msg;
			if (posted && this.status.phase === "ChampSelect") break;
		}
		if (posted && this.status.phase === "ChampSelect") this.setStatus({
			lastAutoAcceptAt: Date.now(),
			error: null
		});
		else if (lastError) this.setStatus({ error: `Auto-Accept falhou: ${lastError}` });
	}
	/**
	* Reserva para quando o aviso de mudança de fase não chega: com a fila rodando,
	* pergunta a fase ao cliente a cada 1,5 s.
	*/
	watchQueue(phase) {
		if (this.queueTimer) clearInterval(this.queueTimer);
		this.queueTimer = null;
		if (phase !== "Lobby" && phase !== "Matchmaking") return;
		this.queueTimer = setInterval(() => {
			this.request("GET", "/lol-gameflow/v1/gameflow-phase").then((p) => {
				if (p && p !== this.status.phase && this.queueTimer) this.phaseChanged(p);
			}).catch(() => void 0);
		}, 1500);
	}
	phaseChanged(phase) {
		this.setStatus({ phase });
		this.watchQueue(phase);
		if (phase === "ReadyCheck") this.maybeAutoAccept();
		if (phase !== "ChampSelect") this.onChampSelect(null);
	}
	/**
	* Cria (ou atualiza) a página de runas "DRAFT: ..." e a deixa ativa.
	* Se não houver espaço para uma página nova, substitui a página atual editável.
	*/
	async importRunePage(name, page) {
		const pages = await this.request("GET", "/lol-perks/v1/pages");
		const body = {
			name: name.slice(0, 25),
			primaryStyleId: page.primaryStyleId,
			subStyleId: page.subStyleId,
			selectedPerkIds: page.selectedPerkIds,
			current: true
		};
		const ours = pages.find((p) => p.isEditable && p.name.startsWith(RUNE_PAGE_PREFIX));
		if (ours) await this.request("DELETE", `/lol-perks/v1/pages/${ours.id}`);
		else {
			const inv = await this.request("GET", "/lol-perks/v1/inventory").catch(() => null);
			const editable = pages.filter((p) => p.isDeletable);
			if (inv && editable.length >= inv.ownedPageCount) {
				const victim = editable.find((p) => p.current) ?? editable[0];
				if (victim) await this.request("DELETE", `/lol-perks/v1/pages/${victim.id}`);
			}
		}
		await this.request("POST", "/lol-perks/v1/pages", body);
	}
	/** Região da conta (ex.: "BR"), usada para buscar primeiro os Monos do seu servidor. */
	async getRegion() {
		if (this.region) return this.region;
		const r = await this.request("GET", "/riotclient/region-locale").catch(() => null);
		this.region = r?.region ?? null;
		return this.region;
	}
	/** Mapa da partida atual (11 = Summoner's Rift); null se não der para saber. */
	async getGameMapId() {
		const r = await this.request("GET", "/lol-gameflow/v1/session").catch(() => null);
		return typeof r?.map?.id === "number" ? r.map.id : null;
	}
	/** Fila da partida atual (420 = Solo/Duo, 440 = Flex); null se não der para saber. */
	async getQueueId() {
		const r = await this.request("GET", "/lol-gameflow/v1/session").catch(() => null);
		return typeof r?.gameData?.queue?.id === "number" ? r.gameData.queue.id : null;
	}
	/** Elo atual na Solo/Duo e na Flex (com o total de partidas, para saber quando o PDL mudou). */
	async getRanked() {
		const r = await this.request("GET", "/lol-ranked/v1/current-ranked-stats").catch(() => null);
		if (!r?.queueMap) return null;
		const snap = (q) => q?.tier && q.tier !== "NONE" && q.tier !== "" ? {
			tier: q.tier,
			division: q.division ?? "",
			lp: Number(q.leaguePoints) || 0,
			games: (Number(q.wins) || 0) + (Number(q.losses) || 0)
		} : null;
		return {
			SOLO: snap(r.queueMap.RANKED_SOLO_5x5),
			FLEX: snap(r.queueMap.RANKED_FLEX_SR)
		};
	}
	get connected() {
		return this.status.connected;
	}
	/** Troca os feitiços na Seleção de Campeões. */
	async setSpells(spell1Id, spell2Id) {
		await this.request("PATCH", "/lol-champ-select/v1/session/my-selection", {
			spell1Id,
			spell2Id
		});
	}
	/** Grava um Item Set na loja do jogo para o campeão (substitui o anterior criado pelo app). */
	async writeItemSet(championKey, title, blocks, mapId = 11) {
		const path = `/lol-item-sets/v1/item-sets/${(await this.request("GET", "/lol-summoner/v1/current-summoner")).summonerId}/sets`;
		const current = await this.request("GET", path);
		const uid = mapId === 11 ? `draft-companion-${championKey}` : `draft-companion-${championKey}-${mapId}`;
		const set = {
			uid,
			title: title.slice(0, 60),
			associatedChampions: [Number(championKey)],
			associatedMaps: [mapId],
			blocks: blocks.filter((b) => b.items.length).map((b) => ({
				type: b.type,
				items: aggregate(b.items).map(([id, count]) => ({
					id: String(id),
					count
				}))
			})),
			map: "any",
			mode: "any",
			preferredItemSlots: [],
			sortrank: 0,
			startedFrom: "blank",
			type: "custom"
		};
		const itemSets = [...(current.itemSets ?? []).filter((s) => s.uid !== uid), set];
		await this.request("PUT", path, {
			...current,
			itemSets,
			timestamp: Date.now()
		});
	}
	/** Id da conta que está no cliente agora (perguntado na hora, porque você pode ter trocado de conta). */
	async getAccountId() {
		return (await this.request("GET", "/lol-summoner/v1/current-summoner").catch(() => null))?.puuid || null;
	}
	/** Últimas ~60 partidas (resumo) e o detalhe de uma, para o seu histórico contra cada campeão. */
	async getRecentGames(limit = 60) {
		const out = [];
		for (let beg = 0; beg < limit; beg += 20) {
			const games = (await this.request("GET", `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${beg}&endIndex=${beg + 20}`).catch(() => null))?.games?.games ?? [];
			out.push(...games);
			if (games.length < 20) break;
		}
		return out;
	}
	getGameDetail(gameId) {
		return this.request("GET", `/lol-match-history/v1/games/${Number(gameId)}`);
	}
	/** Minuto a minuto de uma partida (ouro de cada um e abates). */
	getGameTimeline(gameId) {
		return this.request("GET", `/lol-match-history/v1/game-timelines/${Number(gameId)}`);
	}
	request(method, path, body) {
		const creds = this.creds;
		if (!creds) return Promise.reject(/* @__PURE__ */ new Error("LoL não conectado"));
		const payload = body === void 0 ? void 0 : JSON.stringify(body);
		const started = Date.now();
		return new Promise((resolve, reject) => {
			const req = https.request({
				host: "127.0.0.1",
				port: creds.port,
				path,
				method,
				agent: this.agent,
				timeout: 8e3,
				headers: {
					Authorization: `Basic ${Buffer.from(`riot:${creds.password}`).toString("base64")}`,
					Accept: "application/json",
					...payload ? {
						"Content-Type": "application/json",
						"Content-Length": Buffer.byteLength(payload)
					} : {}
				}
			}, (res) => {
				const chunks = [];
				res.on("data", (c) => chunks.push(c));
				res.on("end", () => {
					this.status.latencyMs = Date.now() - started;
					const text = Buffer.concat(chunks).toString("utf8");
					if ((res.statusCode ?? 500) >= 400) return reject(/* @__PURE__ */ new Error(`LCU ${res.statusCode} em ${path}`));
					if (!text) return resolve(void 0);
					try {
						resolve(JSON.parse(text));
					} catch {
						resolve(text);
					}
				});
			});
			req.on("timeout", () => req.destroy(/* @__PURE__ */ new Error("Tempo esgotado falando com o cliente do LoL")));
			req.on("error", reject);
			if (payload) req.write(payload);
			req.end();
		});
	}
};
// electron/services/liveClientApi.ts
/**
* Live Client Data API: endpoint oficial que o jogo abre em 127.0.0.1:2999
* durante a partida (certificado próprio da Riot, por isso a verificação é desligada
* só para este endereço local).
*/
var LiveClientApi = class {
	baseUrl;
	agent = new https.Agent({
		rejectUnauthorized: false,
		keepAlive: true
	});
	constructor(baseUrl = process.env.LIVE_CLIENT_URL ?? "https://127.0.0.1:2999") {
		this.baseUrl = baseUrl;
	}
	/** Dados completos da partida, ou null se não há partida rolando. */
	allGameData() {
		return new Promise((resolve) => {
			const req = https.get(`${this.baseUrl}/liveclientdata/allgamedata`, {
				agent: this.agent,
				timeout: 1500
			}, (res) => {
				const chunks = [];
				res.on("data", (c) => chunks.push(c));
				res.on("end", () => {
					if (res.statusCode !== 200) return resolve(null);
					try {
						const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
						resolve(data.errorCode || data.activePlayer?.error || !data.allPlayers?.length ? null : data);
					} catch {
						resolve(null);
					}
				});
			});
			req.on("timeout", () => req.destroy());
			req.on("error", () => resolve(null));
		});
	}
};
// shared/accounts.ts
/** Guarda a conta que entrou no cliente (nova, ou com nome e ícone atualizados). Devolve a mesma lista se nada mudou. */
function upsertAccount(accounts, acc) {
	const cur = accounts.find((a) => a.id === acc.id);
	if (!cur) return [...accounts, acc];
	if (cur.name === acc.name && cur.tag === acc.tag && cur.icon === acc.icon) return accounts;
	return accounts.map((a) => a.id === acc.id ? acc : a);
}
// shared/goal.ts
var GOAL_IDS = [
	"deaths10",
	"cs",
	"lane",
	"lead",
	"deaths"
];
// electron/services/localStore.ts
/**
* Persistência local simples em JSON (userData/store.json).
* Gravação atômica: escreve num arquivo temporário e renomeia.
*/
var LocalStore = class {
	data;
	file;
	listeners = /* @__PURE__ */ new Set();
	constructor(userDataDir) {
		this.file = join(userDataDir, "store.json");
		this.data = this.load();
	}
	load() {
		try {
			return normalize(JSON.parse(readFileSync(this.file, "utf8")));
		} catch {
			return normalize({});
		}
	}
	save() {
		mkdirSync(dirname(this.file), { recursive: true });
		const tmp = `${this.file}.tmp`;
		writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
		renameSync(tmp, this.file);
		for (const l of this.listeners) l(this.data);
	}
	onChange(cb) {
		this.listeners.add(cb);
		return () => this.listeners.delete(cb);
	}
	get() {
		return this.data;
	}
	get settings() {
		return this.data.settings;
	}
	setPool(pool) {
		this.data = {
			...this.data,
			pool: normalize({ pool }).pool
		};
		this.save();
	}
	setSettings(patch) {
		this.data = {
			...this.data,
			settings: normalize({ settings: {
				...this.data.settings,
				...patch
			} }).settings
		};
		this.save();
		return this.data.settings;
	}
	setFavorite(championKey, fav) {
		const favorites = { ...this.data.favorites };
		if (fav) favorites[championKey] = fav;
		else delete favorites[championKey];
		this.data = {
			...this.data,
			favorites
		};
		this.save();
	}
	setProfile(championKey, profile) {
		const overlayProfiles = { ...this.data.overlayProfiles };
		if (profile) overlayProfiles[championKey] = profile;
		else delete overlayProfiles[championKey];
		this.data = {
			...this.data,
			overlayProfiles
		};
		this.save();
	}
	addHistory(rec) {
		this.data = {
			...this.data,
			history: [rec, ...this.data.history].slice(0, 300)
		};
		this.save();
	}
	/** Completa uma partida já salva (ex.: o PDL só atualiza depois do fim). */
	updateHistory(at, patch) {
		if (!this.data.history.some((h) => h.at === at)) return;
		this.data = {
			...this.data,
			history: this.data.history.map((h) => h.at === at ? {
				...h,
				...patch
			} : h)
		};
		this.save();
	}
	clearHistory() {
		this.data = {
			...this.data,
			history: [],
			imported: [],
			importSince: Date.now()
		};
		this.save();
	}
	/** A conta que entrou no cliente. */
	seeAccount(acc) {
		const accounts = upsertAccount(this.data.accounts, acc);
		if (accounts === this.data.accounts) return;
		this.data = {
			...this.data,
			accounts
		};
		this.save();
	}
	setMainAccount(id) {
		if (!this.data.accounts.some((a) => a.id === id)) return;
		this.data = {
			...this.data,
			mainAccount: id
		};
		this.save();
	}
	/** Diz de qual conta são as partidas já guardadas (as que aparecem no histórico dela no cliente). */
	tagAccount(gameIds, account) {
		const ids = new Set(gameIds);
		if (!this.data.imported.some((r) => r.gameId && ids.has(r.gameId) && r.account !== account)) return;
		this.data = {
			...this.data,
			imported: this.data.imported.map((r) => r.gameId && ids.has(r.gameId) ? {
				...r,
				account
			} : r)
		};
		this.save();
	}
	/** Partidas antigas lidas do cliente do LoL. */
	addImported(recs) {
		const fresh = recs.filter((r) => r.at >= this.data.importSince);
		if (!fresh.length) return;
		const old = new Map(this.data.imported.map((r) => [r.gameId, r]));
		const merged = fresh.map((r) => {
			const prev = old.get(r.gameId);
			return prev?.stacks != null && r.stacks == null ? {
				...r,
				stacks: prev.stacks
			} : r;
		});
		const ids = new Set(merged.map((r) => r.gameId));
		const kept = this.data.imported.filter((r) => !ids.has(r.gameId));
		this.data = {
			...this.data,
			imported: [...merged, ...kept].sort((a, b) => b.at - a.at).slice(0, 300)
		};
		this.save();
	}
	setChampionNote(championKey, text) {
		const notes = { ...this.data.championNotes };
		if (text.trim()) notes[championKey] = text.slice(0, 4e3);
		else delete notes[championKey];
		this.data = {
			...this.data,
			championNotes: notes
		};
		this.save();
	}
	/** Acúmulos no fim de uma partida (vale para as registradas pelo app e as lidas do cliente). */
	setMatchStacks(at, stacks) {
		const v = stacks === null || !Number.isFinite(stacks) || stacks < 0 ? null : Math.round(stacks);
		const fix = (list) => list.map((h) => h.at === at ? {
			...h,
			stacks: v
		} : h);
		this.data = {
			...this.data,
			history: fix(this.data.history),
			imported: fix(this.data.imported)
		};
		this.save();
	}
	setGoal(goal) {
		this.data = {
			...this.data,
			goal: goal ? normalizeGoal({
				...goal,
				since: Date.now()
			}) : null
		};
		this.save();
	}
	setStyle(championKey, style) {
		const styles = { ...this.data.styles };
		if (style) styles[championKey] = style;
		else delete styles[championKey];
		this.data = {
			...this.data,
			styles
		};
		this.save();
	}
	setNote(key, text) {
		const notes = { ...this.data.matchupNotes };
		if (text.trim()) notes[key] = text;
		else delete notes[key];
		this.data = {
			...this.data,
			matchupNotes: notes
		};
		this.save();
	}
};
function normalizeGoal(raw) {
	const g = raw;
	if (!g || !GOAL_IDS.includes(g.id) || !Number.isFinite(Number(g.target)) || !(Number(g.since) > 0)) return null;
	return {
		id: g.id,
		target: Number(g.target),
		since: Number(g.since)
	};
}
var STYLE_IDS = [
	"ap",
	"tank",
	"lethality",
	"crit",
	"onhit",
	"fighter"
];
/** Garante formato válido mesmo com arquivo antigo/corrompido ou dados vindos da interface. */
function normalize(raw) {
	const s = {
		...DEFAULT_SETTINGS,
		...raw.settings ?? {}
	};
	const settings = {
		overlayShortcut: typeof s.overlayShortcut === "string" && s.overlayShortcut ? s.overlayShortcut : DEFAULT_SETTINGS.overlayShortcut,
		overlayCycleShortcut: typeof s.overlayCycleShortcut === "string" ? s.overlayCycleShortcut : DEFAULT_SETTINGS.overlayCycleShortcut,
		overlayModeShortcut: typeof s.overlayModeShortcut === "string" ? s.overlayModeShortcut : DEFAULT_SETTINGS.overlayModeShortcut,
		overlayCompactFixed: Boolean(s.overlayCompactFixed),
		autoAccept: Boolean(s.autoAccept),
		autoAcceptDelayMs: clamp(Number(s.autoAcceptDelayMs) || 0, 0, 1e4),
		autoImportRunes: Boolean(s.autoImportRunes),
		itemSetInShop: Boolean(s.itemSetInShop),
		dataCacheTtlHours: clamp(Number(s.dataCacheTtlHours) || DEFAULT_SETTINGS.dataCacheTtlHours, 1, 720),
		leagueInstallPath: typeof s.leagueInstallPath === "string" ? s.leagueInstallPath : DEFAULT_SETTINGS.leagueInstallPath,
		statsTier: STATS_TIERS.some((t) => t.id === s.statsTier) ? s.statsTier : DEFAULT_SETTINGS.statsTier,
		overlayAutoOpen: [
			"off",
			"compact",
			"full"
		].includes(s.overlayAutoOpen) ? s.overlayAutoOpen : DEFAULT_SETTINGS.overlayAutoOpen,
		overlayScale: clamp(Number(s.overlayScale) || 1, .7, 1.4),
		overlayOpacity: clamp(Number(s.overlayOpacity) || DEFAULT_SETTINGS.overlayOpacity, .3, 1),
		overlayGhost: Boolean(s.overlayGhost),
		overlayDeadMode: [
			"always",
			"hideWhenDead",
			"onlyWhenDead"
		].includes(s.overlayDeadMode) ? s.overlayDeadMode : "always",
		overlayPhaseLayout: s.overlayPhaseLayout !== false,
		overlayItemAlerts: Boolean(s.overlayItemAlerts),
		overlayAdaptBuild: s.overlayAdaptBuild !== false,
		overlayBlocks: normalizeBlocks(s.overlayBlocks),
		overlayPositions: normalizePositions(s.overlayPositions),
		flashKey: s.flashKey === "F" ? "F" : "D",
		startWithWindows: s.startWithWindows !== false,
		showOnLolOpen: s.showOnLolOpen !== false,
		closeToTray: s.closeToTray !== false,
		adminPromptDismissed: Boolean(s.adminPromptDismissed),
		csTarget: clamp(Number(s.csTarget) || DEFAULT_SETTINGS.csTarget, 3, 12),
		stackTargets: normalizeStackTargets(s.stackTargets)
	};
	const seen = /* @__PURE__ */ new Set();
	const pool = [];
	for (const e of Array.isArray(raw.pool) ? raw.pool : []) {
		if (!e || typeof e.championKey !== "string" || seen.has(e.championKey)) continue;
		seen.add(e.championKey);
		pool.push({
			championKey: e.championKey,
			tier: e.tier === 2 || e.tier === 3 ? e.tier : 1,
			lanes: Array.isArray(e.lanes) ? e.lanes.filter((l) => typeof l === "string") : [],
			tags: Array.isArray(e.tags) ? e.tags.filter((t) => typeof t === "string").slice(0, 6) : [],
			conditions: Array.isArray(e.conditions) ? e.conditions.filter((c) => typeof c === "string") : [],
			addedAt: Number(e.addedAt) || Date.now()
		});
	}
	const matchupNotes = {};
	for (const [k, v] of Object.entries(raw.matchupNotes ?? {})) if (typeof v === "string") matchupNotes[k] = v;
	const favorites = {};
	for (const [k, v] of Object.entries(raw.favorites ?? {})) if (v && typeof v.label === "string" && v.build && typeof v.build === "object") favorites[k] = {
		label: v.label,
		build: v.build,
		savedAt: Number(v.savedAt) || Date.now()
	};
	const overlayProfiles = {};
	for (const [k, v] of Object.entries(raw.overlayProfiles ?? {})) if (v && typeof v === "object") overlayProfiles[k] = {
		blocks: normalizeBlocks(v.blocks),
		positions: normalizePositions(v.positions),
		savedAt: Number(v.savedAt) || Date.now()
	};
	const matches = (list) => (Array.isArray(list) ? list : []).filter((h) => h && typeof h.championKey === "string" && Number(h.at)).slice(0, 300);
	const styles = {};
	for (const [k, v] of Object.entries(raw.styles ?? {})) if (STYLE_IDS.includes(v)) styles[k] = v;
	const championNotes = {};
	for (const [k, v] of Object.entries(raw.championNotes ?? {})) if (typeof v === "string" && v.trim()) championNotes[k] = v;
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
		mainAccount: typeof raw.mainAccount === "string" ? raw.mainAccount : null
	};
}
function normalizeAccounts(raw) {
	return (Array.isArray(raw) ? raw : []).filter((a) => a && typeof a.id === "string" && a.id).map((a) => ({
		id: a.id,
		name: String(a.name ?? ""),
		tag: String(a.tag ?? ""),
		icon: Number(a.icon) || 0
	}));
}
/** Metas de acúmulo: 4 números (10, 15, 20 e 30 min) por campeão. */
function normalizeStackTargets(raw) {
	const out = {};
	if (!raw || typeof raw !== "object") return out;
	for (const [k, v] of Object.entries(raw)) {
		if (!/^[A-Za-z0-9]+$/.test(k) || !Array.isArray(v) || v.length !== 4) continue;
		const nums = v.map((n) => Math.max(0, Math.round(Number(n))));
		if (nums.every((n) => Number.isFinite(n))) out[k] = nums;
	}
	return out;
}
function normalizeBlocks(raw) {
	const out = { ...DEFAULT_OVERLAY_BLOCKS };
	if (raw && typeof raw === "object") {
		for (const k of Object.keys(out)) if (k in raw) out[k] = Boolean(raw[k]);
	}
	return out;
}
function normalizePositions(raw) {
	const out = {};
	if (!raw || typeof raw !== "object") return out;
	for (const mode of ["full", "compact"]) {
		const p = raw[mode];
		if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) out[mode] = {
			x: Math.round(Number(p.x)),
			y: Math.round(Number(p.y))
		};
	}
	return out;
}
function clamp(n, min, max) {
	return Math.min(max, Math.max(min, n));
}
// electron/services/matchDetail.ts
function buildMatchDetail(g, tl, mine) {
	const parts = g.participants ?? [];
	const idOf = (p) => p.participantId ?? parts.indexOf(p) + 1;
	const me = parts.find((p) => String(p.championId) === mine.championKey && (mine.win === null || p.stats?.win === mine.win));
	if (!me) return null;
	const enemy = mine.enemyKey ? parts.find((p) => String(p.championId) === mine.enemyKey && p.teamId !== me.teamId) : void 0;
	const champ = new Map(parts.map((p) => [idOf(p), String(p.championId)]));
	const myId = idOf(me);
	const enemyId = enemy ? idOf(enemy) : null;
	const gold = [];
	const deaths = [];
	for (const f of tl?.frames ?? []) {
		const frames = Object.values(f.participantFrames ?? {});
		const at = (id) => id === null ? void 0 : frames.find((p) => p.participantId === id)?.totalGold;
		const mineGold = at(myId);
		if (typeof f.timestamp === "number" && typeof mineGold === "number") gold.push({
			min: Math.round(f.timestamp / 6e4),
			me: mineGold,
			enemy: at(enemyId) ?? null
		});
		for (const e of f.events ?? []) {
			if (e.type !== "CHAMPION_KILL" || e.victimId !== myId || typeof e.timestamp !== "number") continue;
			deaths.push({
				t: Math.round(e.timestamp / 1e3),
				killerKey: champ.get(e.killerId ?? 0) ?? null,
				helpers: e.assistingParticipantIds?.length ?? 0
			});
		}
	}
	return {
		gameId: g.gameId,
		gold,
		deaths: deaths.sort((a, b) => a.t - b.t)
	};
}
/** Busca uma vez e guarda em disco: o cliente só tem as partidas recentes. */
var MatchDetails = class {
	dir;
	detail;
	timeline;
	log;
	constructor(dir, detail, timeline, log = () => {}) {
		this.dir = dir;
		this.detail = detail;
		this.timeline = timeline;
		this.log = log;
	}
	async get(gameId, mine) {
		if (!Number.isSafeInteger(gameId) || gameId <= 0) return null;
		const file = join(this.dir, `${gameId}.json`);
		try {
			return JSON.parse(await readFile(file, "utf8"));
		} catch {}
		const fail = (what) => (e) => {
			this.log(`raio-x ${gameId}: ${what}: ${e.message}`);
			return null;
		};
		const [g, tl] = await Promise.all([this.detail(gameId).catch(fail("partida")), this.timeline(gameId).catch(fail("minuto a minuto"))]);
		const out = g ? buildMatchDetail(g, tl, mine) : null;
		if (!out?.gold.length) return null;
		await mkdir(this.dir, { recursive: true }).then(() => writeFile(file, JSON.stringify(out), "utf8")).catch(() => void 0);
		return out;
	}
};
// electron/services/matchImport.ts
/** Normal, Solo/Duo, Às cegas, Flex e Rápida. */
var SR_QUEUES = /* @__PURE__ */ new Set([
	400,
	420,
	430,
	440,
	490
]);
var SMITE = 11;
/** Menos que isso é remake. */
var MIN_DURATION_SEC = 300;
function toMatchRecord(g, mine, dist) {
	if (!SR_QUEUES.has(g.queueId) || !(g.gameDuration >= MIN_DURATION_SEC) || !Array.isArray(g.participants)) return null;
	const me = g.participants.find((p) => p.championId === mine.championId && (mine.teamId === void 0 || p.teamId === mine.teamId));
	if (!me?.stats || typeof me.stats.win !== "boolean") return null;
	const lanesOf = (teamId, same) => {
		const team = g.participants.map((p, i) => ({
			p,
			cellId: i
		})).filter((x) => x.p.teamId === teamId === same);
		const smiters = team.filter((x) => x.p.spell1Id === SMITE || x.p.spell2Id === SMITE);
		const fixed = new Map(smiters.length === 1 ? [[smiters[0].cellId, "JUNGLE"]] : []);
		const lanes = assignLanes(team.map((x) => ({
			cellId: x.cellId,
			championKey: String(x.p.championId)
		})), dist, fixed);
		return team.map((x) => ({
			p: x.p,
			lane: lanes.get(x.cellId) ?? null
		}));
	};
	const allies = lanesOf(me.teamId, true);
	const lane = allies.find((x) => x.p === me)?.lane ?? null;
	const enemy = lane ? lanesOf(me.teamId, false).find((x) => x.lane === lane) : void 0;
	const partnerLane = lane === "BOTTOM" ? "UTILITY" : lane === "UTILITY" ? "BOTTOM" : null;
	const ally = partnerLane ? allies.find((x) => x.lane === partnerLane) : void 0;
	const st = me.stats;
	const team = g.participants.filter((p) => p.teamId === me.teamId);
	const total = (f) => team.reduce((a, p) => a + (p.stats && f(p.stats) || 0), 0);
	const share = (part, whole) => whole > 0 ? Math.round(part / whole * 1e3) / 1e3 : null;
	const damage = typeof st.totalDamageDealtToChampions === "number" ? st.totalDamageDealtToChampions : null;
	const items = [
		st.item0,
		st.item1,
		st.item2,
		st.item3,
		st.item4,
		st.item5
	].map((n) => Number(n) || 0).filter((n) => n > 0);
	return {
		at: g.gameCreation + g.gameDuration * 1e3,
		gameId: g.gameId,
		queueId: g.queueId,
		championKey: String(me.championId),
		lane,
		enemyKey: enemy ? String(enemy.p.championId) : null,
		win: me.stats.win,
		kills: me.stats.kills ?? 0,
		deaths: me.stats.deaths ?? 0,
		assists: me.stats.assists ?? 0,
		cs: (me.stats.totalMinionsKilled ?? 0) + (me.stats.neutralMinionsKilled ?? 0),
		durationSec: g.gameDuration,
		mode: "SR",
		buildLabel: null,
		items,
		allyKey: ally ? String(ally.p.championId) : null,
		gold: typeof st.goldEarned === "number" ? st.goldEarned : null,
		damage,
		damageShare: damage === null ? null : share(damage, total((s) => s.totalDamageDealtToChampions)),
		killShare: share((st.kills ?? 0) + (st.assists ?? 0), total((s) => s.kills)),
		vision: typeof st.visionScore === "number" ? st.visionScore : null
	};
}
/** Busca as partidas que ainda não foram importadas (no máximo `limit` por vez, 4 de cada vez). */
async function importMatches(a) {
	if (!Object.keys(a.dist).length) return [];
	const seen = new Set(a.known);
	const todo = (await a.list()).filter((g) => {
		if (!g?.gameId || seen.has(g.gameId) || !SR_QUEUES.has(g.queueId) || g.gameCreation < a.since || !g.participants?.[0]) return false;
		seen.add(g.gameId);
		return true;
	}).slice(0, a.limit ?? 60);
	const out = [];
	const worker = async () => {
		for (let g = todo.shift(); g; g = todo.shift()) {
			const d = await a.detail(g.gameId).catch(() => null);
			const rec = d ? toMatchRecord(d, g.participants[0], a.dist) : null;
			if (rec) out.push(rec);
		}
	};
	await Promise.all([
		worker(),
		worker(),
		worker(),
		worker()
	]);
	return out.sort((x, y) => y.at - x.at);
}
// shared/patch.ts
/** "16.24.1" -> "26.24" (o número que a Riot usa nas notas). */
function patchLabel(version) {
	const [a, b] = version.split(".").map(Number);
	return `${a >= 15 ? a + 10 : a}.${b}`;
}
// electron/services/patchChanges.ts
/** O que mudou do patch anterior para o atual, só nos campeões da pool e nos itens que você usa. */
var BASE$2 = "https://ddragon.leagueoflegends.com";
/** Última versão do patch anterior ao atual. */
function previousPatch(versions, current) {
	const key = (v) => v.split(".").slice(0, 2).join(".");
	const i = versions.indexOf(current);
	return versions.slice(i < 0 ? 0 : i).find((v) => /^\d+\.\d+\.\d+$/.test(v) && key(v) !== key(current)) ?? null;
}
var STATS = {
	hp: { label: "Vida" },
	hpperlevel: { label: "Vida por nível" },
	mp: { label: "Mana" },
	mpperlevel: { label: "Mana por nível" },
	movespeed: { label: "Velocidade de movimento" },
	armor: { label: "Armadura" },
	armorperlevel: { label: "Armadura por nível" },
	spellblock: { label: "Resistência mágica" },
	spellblockperlevel: { label: "Resistência mágica por nível" },
	attackrange: { label: "Alcance" },
	hpregen: { label: "Regeneração de vida" },
	hpregenperlevel: { label: "Regeneração de vida por nível" },
	mpregen: { label: "Regeneração de mana" },
	mpregenperlevel: { label: "Regeneração de mana por nível" },
	attackdamage: { label: "Dano de ataque" },
	attackdamageperlevel: { label: "Dano de ataque por nível" },
	attackspeed: { label: "Velocidade de ataque" },
	attackspeedperlevel: {
		label: "Velocidade de ataque por nível",
		percent: true
	}
};
var num$1 = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
var list = (v) => v.every((x) => x === v[0]) ? num$1(v[0]) : v.map(num$1).join("/");
var sum = (v) => v.reduce((a, b) => a + b, 0);
var same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
var tone = (before, after, lowerIsBetter = false) => before === after ? "neutral" : after > before !== lowerIsBetter ? "buff" : "nerf";
function championChanges(a, b) {
	const out = [];
	for (const [k, def] of Object.entries(STATS)) {
		const x = a.stats[k];
		const y = b.stats[k];
		if (typeof x !== "number" || typeof y !== "number" || x === y) continue;
		const s = def.percent ? "%" : "";
		out.push({
			label: def.label,
			before: num$1(x) + s,
			after: num$1(y) + s,
			tone: tone(x, y, def.lowerIsBetter)
		});
	}
	b.spells.forEach((sp, i) => {
		const old = a.spells[i];
		if (!old || old.name !== sp.name) return;
		const key = "QWER"[i];
		const cmp = (label, x, y, lowerIsBetter) => {
			if (!Array.isArray(x) || !Array.isArray(y) || !x.length || !y.length || same(x, y)) return;
			if (x.every((v) => v === 0) || y.every((v) => v === 0)) return;
			out.push({
				label: `${key}: ${label}`,
				before: list(x),
				after: list(y),
				tone: lowerIsBetter === null ? "neutral" : tone(sum(x), sum(y), lowerIsBetter)
			});
		};
		cmp("tempo de recarga", old.cooldown, sp.cooldown, true);
		cmp("custo", old.cost, sp.cost, true);
		cmp("alcance", old.range, sp.range, false);
		sp.effect?.forEach((e, n) => cmp("valor da habilidade", old.effect?.[n], e, null));
	});
	return out;
}
var plain = (html) => html.split(/<br\s*\/?>|<\/?li>/i).map((l) => l.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
var digits = (s) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).join("|");
var words = (s) => s.replace(/\d+(?:[.,]\d+)?/g, "#");
function itemChanges(a, b) {
	const out = [];
	if (a.gold.total !== b.gold.total) out.push({
		label: "Preço",
		before: num$1(a.gold.total),
		after: num$1(b.gold.total),
		tone: tone(a.gold.total, b.gold.total, true)
	});
	const before = plain(a.description);
	const after = plain(b.description);
	const gone = before.filter((l) => !after.includes(l));
	for (const line of after.filter((l) => !before.includes(l))) {
		const i = gone.findIndex((l) => words(l) === words(line));
		if (i < 0) {
			if (digits(line)) out.push({
				label: "Novo texto",
				before: null,
				after: line,
				tone: "neutral"
			});
			continue;
		}
		const [old] = gone.splice(i, 1);
		out.push({
			label: "Efeito",
			before: old,
			after: line,
			tone: "neutral"
		});
	}
	for (const line of gone) if (digits(line)) out.push({
		label: "Saiu",
		before: line,
		after: null,
		tone: "neutral"
	});
	return out;
}
var PatchChanges = class {
	dir;
	fetcher;
	memo = /* @__PURE__ */ new Map();
	constructor(dir, fetcher) {
		this.dir = dir;
		this.fetcher = fetcher;
	}
	async json(url) {
		const res = await this.fetcher(url);
		if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
		return res.json();
	}
	/** Arquivo de uma versão fixa nunca muda: fica em disco. */
	file(version, name) {
		const key = `${version}/${name}`;
		let p = this.memo.get(key);
		if (!p) {
			p = (async () => {
				const path = join(this.dir, `${version}-${name.replace("/", "-")}.json`);
				try {
					return JSON.parse(await readFile(path, "utf8"));
				} catch {
					const data = await this.json(`${BASE$2}/cdn/${version}/data/pt_BR/${name}.json`);
					await mkdir(this.dir, { recursive: true });
					await writeFile(path, JSON.stringify(data), "utf8").catch(() => void 0);
					return data;
				}
			})();
			p.catch(() => this.memo.delete(key));
			this.memo.set(key, p);
		}
		return p;
	}
	async report(current, champs, itemIds) {
		const prev = previousPatch(await this.json(`${BASE$2}/api/versions.json`), current);
		if (!prev) return null;
		const champion = async (v, id) => (await this.file(v, `champion/${id}`)).data[id];
		const items = async (v) => (await this.file(v, "item")).data;
		const [oldItems, newItems, ...pairs] = await Promise.all([
			items(prev),
			items(current),
			...champs.filter((c) => /^[A-Za-z0-9]+$/.test(c.id)).map(async (c) => ({
				key: c.key,
				a: await champion(prev, c.id).catch(() => null),
				b: await champion(current, c.id)
			}))
		]);
		const champions = pairs.filter((p) => p.a).map((p) => ({
			key: p.key,
			name: p.b.name,
			image: p.b.image.full,
			changes: championChanges(p.a, p.b)
		})).filter((e) => e.changes.length);
		const itemList = [...new Set(itemIds)].filter((id) => oldItems[id] && newItems[id]).map((id) => ({
			key: String(id),
			name: newItems[id].name,
			image: newItems[id].image.full,
			changes: itemChanges(oldItems[id], newItems[id])
		})).filter((e) => e.changes.length);
		return {
			version: current,
			label: patchLabel(current),
			previous: patchLabel(prev),
			champions,
			items: itemList
		};
	}
};
var FLAG = "EnableReplayApi";
/** Liga a Replay API no texto do game.cfg, sem mexer no resto. */
function withReplayApi(cfg) {
	const eol = cfg.includes("\r\n") ? "\r\n" : "\n";
	const lines = cfg.split(/\r?\n/);
	const isSection = (l) => /^\s*\[.*\]\s*$/.test(l);
	const start = lines.findIndex((l) => /^\s*\[General\]\s*$/i.test(l));
	if (start < 0) return [
		"[General]",
		`${FLAG}=1`,
		...cfg ? ["", ...lines] : [""]
	].join(eol);
	let end = lines.findIndex((l, i) => i > start && isSection(l));
	if (end < 0) end = lines.length;
	const at = lines.findIndex((l, i) => i > start && i < end && new RegExp(`^\\s*${FLAG}\\s*=`, "i").test(l));
	if (at >= 0) lines[at] = `${FLAG}=1`;
	else lines.splice(start + 1, 0, `${FLAG}=1`);
	return lines.join(eol);
}
function replayApiOn(cfg) {
	let general = false;
	for (const l of cfg.split(/\r?\n/)) {
		const s = /^\s*\[(.*)\]\s*$/.exec(l);
		if (s) general = s[1].trim().toLowerCase() === "general";
		else if (general && new RegExp(`^\\s*${FLAG}\\s*=\\s*1\\s*$`, "i").test(l)) return true;
	}
	return false;
}
/** Conversa com a Replay API do jogo (127.0.0.1:2999). */
var ReplayApi = class {
	baseUrl;
	agent = new https.Agent({ rejectUnauthorized: false });
	constructor(baseUrl = process.env.LIVE_CLIENT_URL ?? "https://127.0.0.1:2999") {
		this.baseUrl = baseUrl;
	}
	playback(body) {
		const payload = body && JSON.stringify(body);
		return new Promise((resolve) => {
			const req = https.request(`${this.baseUrl}/replay/playback`, {
				agent: this.agent,
				method: body ? "POST" : "GET",
				timeout: 2e3,
				headers: payload ? {
					"Content-Type": "application/json",
					"Content-Length": Buffer.byteLength(payload)
				} : {}
			}, (res) => {
				const chunks = [];
				res.on("data", (c) => chunks.push(c));
				res.on("end", () => {
					if ((res.statusCode ?? 500) >= 400) return resolve(null);
					try {
						resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
					} catch {
						resolve(body ? {} : null);
					}
				});
			});
			req.on("timeout", () => req.destroy());
			req.on("error", () => resolve(null));
			req.end(payload);
		});
	}
};
var clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
var ReplayService = class {
	d;
	status = {
		gameId: null,
		step: "idle",
		message: null
	};
	/** Replay que este app abriu por último. */
	opened = null;
	running = false;
	constructor(d) {
		this.d = d;
	}
	set(gameId, step, message) {
		this.status = {
			gameId,
			step,
			message
		};
		this.d.log?.(`replay ${gameId ?? "-"}: ${step}${message ? ` (${message})` : ""}`);
		this.d.onStatus(this.status);
		return this.status;
	}
	cfgPath() {
		return join(this.d.installPath(), "Config", "game.cfg");
	}
	/** null = não achei o game.cfg. */
	async isEnabled() {
		const cfg = await readFile(this.cfgPath(), "latin1").catch(() => null);
		return cfg === null ? null : replayApiOn(cfg);
	}
	/** Só roda quando você clica em "Ativar". Guarda uma cópia do arquivo antes. */
	async enable() {
		if (this.d.busy() || this.running || await this.d.api.playback()) return {
			ok: false,
			error: "Feche a partida ou o replay antes de ativar."
		};
		const file = this.cfgPath();
		try {
			const cfg = await readFile(file, "latin1");
			if (!replayApiOn(cfg)) {
				const backup = `${file}.antes-do-draft-companion`;
				if (!await stat(backup).catch(() => null)) await copyFile(file, backup);
				await writeFile(file, withReplayApi(cfg), "latin1");
			}
			this.d.log?.("Replay API ligada no game.cfg");
			return {
				ok: true,
				error: null
			};
		} catch (e) {
			this.d.log?.(`Replay API: ${e.message}`);
			return {
				ok: false,
				error: "Não consegui mudar o game.cfg. Confira a pasta do LoL em Configurações, Cliente."
			};
		}
	}
	async open(gameId, deathAt) {
		if (this.running) return this.status;
		if (!Number.isSafeInteger(gameId) || gameId <= 0) return this.set(null, "error", "Partida sem número no cliente.");
		if (this.d.busy()) return this.set(gameId, "error", "Termine a fila ou a partida antes de abrir o replay.");
		this.running = true;
		try {
			return await this.run(gameId, Math.max(0, deathAt - 20));
		} catch (e) {
			this.d.log?.(`replay ${gameId}: ${e.message}`);
			return this.set(gameId, "error", "O cliente do LoL não abriu o replay. Confira se ele está aberto.");
		} finally {
			this.running = false;
		}
	}
	async run(gameId, time) {
		if (await this.d.api.playback()) {
			if (this.opened === gameId) return this.seek(gameId, time);
			return this.set(gameId, "error", "Já tem um replay aberto. Feche ele e clique de novo.");
		}
		this.opened = null;
		this.set(gameId, "preparing", "Procurando o replay…");
		await this.ready(gameId);
		if (this.status.step === "error") return this.status;
		const enabled = await this.isEnabled();
		if (this.d.busy()) return this.set(gameId, "error", "Termine a fila ou a partida antes de abrir o replay.");
		await this.d.request("POST", `/lol-replays/v1/rofls/${gameId}/watch`, CONTEXT);
		this.opened = gameId;
		if (enabled === false) return this.set(gameId, "manual", `Replay abrindo. Vá até ${clock(time)} na barra de tempo.`);
		this.set(gameId, "loading", "Abrindo o replay…");
		for (let i = 0; i < 90; i++) {
			await this.wait(2e3);
			const p = await this.d.api.playback();
			if (p && (p.length ?? 0) > 0) return this.seek(gameId, time);
		}
		return this.set(gameId, "manual", `Não consegui pular sozinho. Vá até ${clock(time)} na barra de tempo.`);
	}
	async seek(gameId, time) {
		for (let i = 0; i < 5; i++) {
			if (await this.d.api.playback({
				time,
				paused: false
			})) return this.set(gameId, "done", `Replay em ${clock(time)}.`);
			await this.wait(1e3);
		}
		return this.set(gameId, "manual", `Não consegui pular sozinho. Vá até ${clock(time)} na barra de tempo.`);
	}
	/** Espera o arquivo do replay ficar pronto, baixando se precisar. */
	async ready(gameId) {
		let asked = false;
		let missing = 0;
		for (let i = 0; i < 90; i++) {
			const state = (await this.d.request("GET", `/lol-replays/v1/metadata/${gameId}`).catch(() => null))?.state;
			if (state === "watch") return;
			if (state === "incompatible") return void this.set(gameId, "error", "Este replay é de um patch antigo e o LoL não abre mais.");
			if (state === "missingOrExpired" || state === "lost" || state === "unsupported") return void this.set(gameId, "error", "O LoL não tem mais o replay desta partida.");
			if (state === "download" || state === "retryDownload") {
				if (!asked) {
					asked = true;
					this.set(gameId, "preparing", "Baixando o replay…");
					await this.d.request("POST", `/lol-replays/v1/rofls/${gameId}/download`, CONTEXT);
				}
			} else if (!state && ++missing > 5) return void this.set(gameId, "error", "O cliente do LoL não encontrou o replay desta partida.");
			await this.wait(1500);
		}
		this.set(gameId, "error", "O replay demorou demais para baixar. Tente de novo.");
	}
	wait(ms) {
		return this.d.wait ? this.d.wait(ms) : new Promise((r) => setTimeout(r, ms));
	}
};
var CONTEXT = { componentType: "replay-button_match-history" };
// electron/services/adaptBuild.ts
/**
* Adapta a build ao time inimigo: no máximo uma troca de bota e uma de item.
* Depende só dos campeões da partida, então não fica mudando durante o jogo.
*/
var MERCS = 3111;
var STEELCAPS = 3047;
/** Itens de referência quando a build não tem um situacional do tipo pedido. */
var FALLBACK$1 = {
	AP: {
		antiheal: [3165],
		pen: [3135, 3137],
		armor: [3157],
		mr: [3102]
	},
	MARKSMAN: {
		antiheal: [3033],
		pen: [3036],
		armor: [3026],
		mr: [3156]
	},
	AD: {
		antiheal: [6609, 3033],
		pen: [6694, 3071],
		armor: [6333, 3026],
		mr: [3156]
	},
	TANK: {
		antiheal: [3075],
		pen: [],
		armor: [3143, 3110],
		mr: [4401, 3065]
	}
};
/** Itens que o jogo não deixa ter juntos (penetração de armadura; salva-vidas). */
var EXCLUSIVE = [
	/* @__PURE__ */ new Set([
		3033,
		3036,
		6694,
		3071,
		3302
	]),
	/* @__PURE__ */ new Set([
		3135,
		3137,
		3302
	]),
	/* @__PURE__ */ new Set([
		3156,
		3053,
		6673,
		3155
	])
];
var REASON = {
	antiheal: "contra cura",
	pen: "contra tanques",
	armor: "contra dano físico",
	mr: "contra dano mágico"
};
function classOf(champ) {
	const t = traitsFor(champ);
	if (t.front >= 3) return "TANK";
	if (t.dmg === "AP") return "AP";
	return champ.tags.includes("Marksman") ? "MARKSMAN" : "AD";
}
function covers(need, id, sd, cls) {
	const tags = sd.items[String(id)]?.tags ?? [];
	switch (need) {
		case "antiheal": return tags.includes("AntiHeal");
		case "pen": return cls === "AP" ? [3135, 3137].includes(id) : [
			3033,
			3036,
			6694,
			3071,
			3302
		].includes(id);
		case "armor": return tags.includes("Armor") && !tags.includes("Boots");
		case "mr": return tags.includes("SpellBlock") && !tags.includes("Boots");
	}
}
var names = (list) => {
	const n = list.slice(0, 3).map((c) => c.name);
	return n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n.at(-1)}` : n[0] ?? "";
};
function adaptBuild(a) {
	const { build, me, enemies, owned, reverted, sd } = a;
	const swaps = [];
	if (enemies.length < 4) return {
		build,
		swaps
	};
	const cls = classOf(me);
	const traits = enemies.map((c) => ({
		c,
		t: traitsFor(c)
	}));
	const ad = traits.filter((x) => x.t.dmg === "AD").map((x) => x.c);
	const ap = traits.filter((x) => x.t.dmg === "AP").map((x) => x.c);
	const cc = traits.filter((x) => x.t.cc >= 2).map((x) => x.c);
	const healers = traits.filter((x) => x.t.flags.includes("heal")).map((x) => x.c);
	const tanks = traits.filter((x) => x.t.front >= 3).map((x) => x.c);
	const exists = (id) => Boolean(sd.items[String(id)]);
	let boots = build.boots;
	if (boots && cls !== "MARKSMAN" && ![MERCS, STEELCAPS].includes(boots) && !owned.includes(boots)) {
		const pick = ad.length >= 4 ? {
			to: STEELCAPS,
			reason: "contra dano físico",
			detail: `${ad.length} campeões de dano físico no time inimigo.`
		} : cc.length >= 3 && ap.length >= 2 ? {
			to: MERCS,
			reason: "contra controle",
			detail: `${names(cc)} prendem você.`
		} : ap.length >= 4 ? {
			to: MERCS,
			reason: "contra dano mágico",
			detail: `${ap.length} campeões de dano mágico no time inimigo.`
		} : null;
		if (pick && exists(pick.to)) {
			const active = !reverted.has(pick.to);
			swaps.push({
				slot: "boots",
				from: boots,
				...pick,
				active
			});
			if (active) boots = pick.to;
		}
	}
	const needs = [];
	if (healers.length >= 2) needs.push({
		need: "antiheal",
		detail: `${names(healers)} curam muito.`
	});
	if (tanks.length >= 2) needs.push({
		need: "pen",
		detail: `${names(tanks)} aguentam muito dano.`
	});
	if (ad.length >= 4) needs.push({
		need: "armor",
		detail: `${ad.length} campeões de dano físico no time inimigo.`
	});
	if (ap.length >= 4) needs.push({
		need: "mr",
		detail: `${ap.length} campeões de dano mágico no time inimigo.`
	});
	let core = build.coreItems;
	for (const { need, detail } of needs) {
		if (core.some((id) => covers(need, id, sd, cls))) continue;
		const found = [...build.situational.filter((id) => covers(need, id, sd, cls)), ...FALLBACK$1[cls][need]].filter((id) => exists(id) && !core.includes(id)).map((to) => ({
			to,
			slot: slotFor(to, core, owned)
		})).find((x) => x.slot > 0);
		if (!found) continue;
		const active = !reverted.has(found.to);
		swaps.push({
			slot: "core",
			from: core[found.slot],
			to: found.to,
			reason: REASON[need],
			detail,
			active
		});
		if (active) core = core.map((id, i) => i === found.slot ? found.to : id);
		break;
	}
	if (!swaps.some((s) => s.active)) return {
		build,
		swaps
	};
	return {
		build: {
			...build,
			boots,
			coreItems: core,
			situational: build.situational.filter((id) => !core.includes(id))
		},
		swaps
	};
}
/** Posição que o item novo ocupa: a do item incompatível ou a última ainda não comprada (nunca a primeira). */
function slotFor(to, core, owned) {
	const group = EXCLUSIVE.filter((g) => g.has(to));
	const clash = core.findIndex((id) => group.some((g) => g.has(id)));
	if (clash >= 0) return clash > 0 && !owned.includes(core[clash]) ? clash : -1;
	if (owned.some((id) => id !== to && group.some((g) => g.has(id)))) return -1;
	for (let i = core.length - 1; i > 0; i--) if (!owned.includes(core[i])) return i;
	return -1;
}
// shared/championGuides.ts
var APHELIOS_WEAPONS = [
	{
		id: "Calibrum",
		name: "Calibrum",
		role: "longo alcance: o Q marca e você ataca o marcado de longe"
	},
	{
		id: "Severum",
		name: "Severum",
		role: "cura: ataques curam e o Q dispara rápido nos dois lados"
	},
	{
		id: "Gravitum",
		name: "Gravitum",
		role: "lentidão: o Q enraíza quem está com lentidão"
	},
	{
		id: "Infernum",
		name: "Infernum",
		role: "área: ataques em cone e o Q acerta vários"
	},
	{
		id: "Crescendum",
		name: "Crescendum",
		role: "dano de perto: chakrams acumulam e o Q coloca uma torreta"
	}
];
var APHELIOS_START = {
	main: "Calibrum",
	off: "Severum",
	queue: [
		"Gravitum",
		"Infernum",
		"Crescendum"
	]
};
/** Requisitos da Kai'Sa no Data Dragon (Q: e6, W: e2, E: e6 no rank 1). Usados se a leitura falhar. */
var KAISA_DEFAULT_REQ = {
	Q: 100,
	W: 100,
	E: 100
};
/** Ordem sugerida de evolução por tipo de build. */
function kaisaOrder(style) {
	return style === "AP" ? [
		"W",
		"E",
		"Q"
	] : [
		"Q",
		"E",
		"W"
	];
}
/** Arma na mão do Aphelios pelo nome/id do Q que o jogo informa (null se não der para saber). */
function apheliosWeapon(q) {
	if (!q) return null;
	const text = `${q.id ?? ""} ${q.rawDisplayName ?? ""} ${q.displayName ?? ""}`;
	return APHELIOS_WEAPONS.find((x) => new RegExp(x.id, "i").test(text))?.name ?? null;
}
// shared/stackTargets.ts
var STACK_MINUTES = [
	10,
	15,
	20,
	30
];
var BY_ID = new Map([
	{
		id: "Smolder",
		name: "Smolder",
		unit: "acúmulos",
		defaults: [
			95,
			160,
			235,
			350
		],
		milestones: [
			{
				value: 25,
				label: "o Q explode em área"
			},
			{
				value: 125,
				label: "o Q solta mais projéteis"
			},
			{
				value: 225,
				label: "o Q queima e executa abaixo de 6,5% da vida"
			}
		],
		howTo: "+1 por habilidade que acerta campeão e por abate com o Q (2 se o alvo morre na queimadura).",
		source: "Marcos: wiki oficial do LoL. Ritmo de quem joga bem (~10 por minuto): 125 por volta dos 12–13 min e 225 entre 18 e 20 min (guia do MOBAFire)."
	},
	{
		id: "Senna",
		name: "Senna",
		unit: "almas",
		defaults: [
			45,
			75,
			105,
			160
		],
		milestones: [
			{
				value: 20,
				label: "mais alcance"
			},
			{
				value: 40,
				label: "mais alcance"
			},
			{
				value: 60,
				label: "mais alcance (bom para luta)"
			},
			{
				value: 80,
				label: "mais alcance"
			},
			{
				value: 100,
				label: "mais alcance"
			}
		],
		howTo: "Ataque as almas que caem dos inimigos e de campeões marcados.",
		source: "Ritmo de quem joga bem: comunidade r/sennamains (80 aos 20 é a média, 100+ é bom) e calculadora de almas do lolmode."
	},
	{
		id: "Nasus",
		name: "Nasus",
		unit: "acúmulos",
		defaults: [
			180,
			320,
			460,
			750
		],
		milestones: [],
		howTo: "Abates com o Q: 4 por tropa e 10 por tropa grande, monstro grande ou campeão.",
		source: "Ritmo de quem joga bem: aproximado, pelos valores do Q no patch atual (wiki oficial)."
	},
	{
		id: "Veigar",
		name: "Veigar",
		unit: "acúmulos",
		defaults: [
			80,
			130,
			180,
			320
		],
		milestones: [],
		howTo: "Habilidade que acerta campeão e abates com o Q; participações em abate dão mais.",
		source: "Ritmo de quem joga bem: ~10 por minuto, 60–70 aos 10 min (r/VeigarMains) e 100–150 de AP dos acúmulos aos 20 (dodge.gg)."
	},
	{
		id: "Kindred",
		name: "Kindred",
		unit: "marcas",
		defaults: [
			3,
			4,
			6,
			8
		],
		milestones: [{
			value: 4,
			label: "mais alcance de ataque"
		}],
		howTo: "Pegue as marcas de monstros e de campeões marcados.",
		source: "Ritmo: referência aproximada."
	},
	{
		id: "Bard",
		name: "Bard",
		unit: "sinos",
		defaults: [
			6,
			10,
			14,
			22
		],
		milestones: [{
			value: 5,
			label: "o Meep passa a dar lentidão em área"
		}],
		howTo: "Recolha os sinos que aparecem pelo mapa.",
		source: "Ritmo: referência aproximada."
	},
	{
		id: "Thresh",
		name: "Thresh",
		unit: "almas",
		defaults: [
			15,
			25,
			35,
			55
		],
		milestones: [],
		howTo: "Recolha as almas que caem perto de você (dão armadura e poder de habilidade).",
		source: "Ritmo: referência aproximada."
	},
	{
		id: "AurelionSol",
		name: "Aurelion Sol",
		unit: "poeira",
		defaults: [
			40,
			70,
			100,
			160
		],
		milestones: [],
		howTo: "Dano em campeões com habilidades e abates com o E.",
		source: "Ritmo: referência aproximada."
	},
	{
		id: "Swain",
		name: "Swain",
		unit: "fragmentos",
		defaults: [
			10,
			16,
			22,
			35
		],
		milestones: [],
		howTo: "Puxe os fragmentos de alma de campeões com o passivo.",
		source: "Ritmo: referência aproximada."
	},
	{
		id: "Chogath",
		name: "Cho'Gath",
		unit: "banquetes",
		defaults: [
			1,
			2,
			3,
			6
		],
		milestones: [],
		howTo: "Abates com o R em campeões e monstros épicos.",
		source: "Ritmo: referência aproximada."
	}
].map((d) => [d.id, d]));
function stackDef(championId) {
	return championId && BY_ID.get(championId) || null;
}
/** Metas (10/15/20/30 min) com o que você ajustou nas Configurações. */
function stackTargets(def, overrides) {
	const o = overrides?.[def.id];
	return Array.isArray(o) && o.length === 4 ? o : [...def.defaults];
}
function points(t) {
	return [[0, 0], ...STACK_MINUTES.map((m, i) => [m, t[i]])];
}
/** Meta para um minuto (linha reta entre os pontos; depois dos 30 segue o ritmo dos 20 aos 30). */
function targetAt(t, minute) {
	const p = points(t);
	if (minute <= 0) return 0;
	for (let i = 1; i < p.length; i++) {
		const [m0, v0] = p[i - 1];
		const [m1, v1] = p[i];
		if (minute <= m1) return v0 + (v1 - v0) * (minute - m0) / (m1 - m0);
	}
	const [m0, v0] = p[p.length - 2];
	const [m1, v1] = p[p.length - 1];
	return v1 + (v1 - v0) / (m1 - m0) * (minute - m1);
}
/** Em que minuto a meta chega a `value` (null se nunca chega). */
function minuteFor(t, value) {
	if (value <= 0) return 0;
	const p = points(t);
	for (let i = 1; i < p.length; i++) {
		const [m0, v0] = p[i - 1];
		const [m1, v1] = p[i];
		if (value <= v1 && v1 > v0) return m0 + (value - v0) * (m1 - m0) / (v1 - v0);
	}
	const [m0, v0] = p[p.length - 2];
	const [m1, v1] = p[p.length - 1];
	const slope = (v1 - v0) / (m1 - m0);
	return slope > 0 ? m1 + (value - v1) / slope : null;
}
/** O que mostrar agora no overlay. */
function stackNow(championId, gameTimeSec, overrides) {
	const def = stackDef(championId);
	if (!def) return null;
	const t = stackTargets(def, overrides);
	const minute = Math.max(0, gameTimeSec / 60);
	const target = Math.round(targetAt(t, minute));
	const ms = def.milestones.find((m) => m.value > target) ?? null;
	return {
		championId: def.id,
		label: def.unit,
		target,
		minute,
		next: ms ? {
			value: ms.value,
			label: ms.label,
			etaMin: minuteFor(t, ms.value)
		} : null
	};
}
// electron/services/champGuide.ts
/** Atributo no nível (fórmula de crescimento da Riot). */
function statAtLevel(base, perLevel, level) {
	const n = Math.max(1, Math.min(18, level)) - 1;
	return base + perLevel * n * (.7025 + .0175 * n);
}
/** AD adicional, PdH e Vel. de Ataque adicional (%) a partir do que o jogo informa. */
function bonusStats(stats, level, base) {
	const ad = Math.max(0, (stats.attackDamage ?? 0) - statAtLevel(base.ad, base.adPerLevel, level));
	const ap = Math.max(0, stats.abilityPower ?? 0);
	const as = base.as > 0 && stats.attackSpeed ? Math.max(0, (stats.attackSpeed / base.as - 1) * 100) : 0;
	return {
		ad: Math.round(ad),
		ap: Math.round(ap),
		as: Math.round(as)
	};
}
var LINE = {
	Q: {
		label: "AD adicional",
		unit: "",
		stat: "ad"
	},
	W: {
		label: "Poder de Habilidade",
		unit: "",
		stat: "ap"
	},
	E: {
		label: "Vel. de Ataque adicional",
		unit: "%",
		stat: "as"
	}
};
/** Itens que dão o atributo: o mais barato que fecha e até 2 mais baratos que ainda não fecham. */
function closers(stat, missing, sd) {
	const all = Object.entries(sd.items).filter(([, it]) => it.sr !== false && it.gold > 0 && (it.stats?.[stat] ?? 0) > 0 && !it.tags.includes("Consumable")).map(([id, it]) => ({
		id: Number(id),
		gold: it.gold,
		gives: it.stats[stat]
	}));
	const uniq = [...new Map(all.map((x) => [`${x.gives}_${x.gold}`, x])).values()].sort((a, b) => a.gold - b.gold || b.gives - a.gives);
	const closer = uniq.find((x) => x.gives >= missing);
	const cheaper = uniq.filter((x) => x.gives < missing && (!closer || x.gold < closer.gold) && x.gold <= 1300).sort((a, b) => b.gold - a.gold);
	const picked = [];
	for (const x of cheaper) if (picked.length < 2 && !picked.some((p) => p.gives === x.gives)) picked.push(x);
	return [...picked.reverse(), ...closer ? [closer] : []].map((x) => ({
		id: x.id,
		gives: x.gives,
		closes: x.gives >= missing
	}));
}
function kaisaEvolution(a) {
	const bonus = bonusStats(a.stats, a.level, a.base);
	const style = a.coreItems.some((id) => (a.sd.items[String(id)]?.stats?.ap ?? 0) >= 60) ? "AP" : "AD";
	return {
		lines: [
			"Q",
			"W",
			"E"
		].map((skill) => {
			const def = LINE[skill];
			const need = a.req?.[skill] || KAISA_DEFAULT_REQ[skill];
			const have = bonus[def.stat];
			const done = have >= need;
			return {
				skill,
				label: def.label,
				have,
				need,
				unit: def.unit,
				done,
				closers: done ? [] : closers(def.stat, need - have, a.sd)
			};
		}),
		order: kaisaOrder(style),
		style
	};
}
function apheliosNow(q) {
	const main = apheliosWeapon(q);
	const role = APHELIOS_WEAPONS.find((w) => w.name === main)?.role;
	return {
		main,
		next: main ? null : APHELIOS_START.queue[0],
		tip: main && role ? `${main}: ${role}.` : `Começo: ${APHELIOS_START.main} na mão, ${APHELIOS_START.off} de reserva; fila ${APHELIOS_START.queue.join(" → ")}.`
	};
}
function champGuide(a) {
	const out = {};
	const base = a.championKey ? a.sd?.champStats?.[a.championKey] : void 0;
	if (a.championId === "Kaisa" && a.sd && base && a.stats) out.kaisa = kaisaEvolution({
		stats: a.stats,
		level: a.level,
		base,
		req: a.kaisaReq,
		sd: a.sd,
		coreItems: a.coreItems
	});
	if (a.championId === "Aphelios") out.aphelios = apheliosNow(a.qAbility);
	const stack = stackNow(a.championId, a.gameTime, a.stackOverrides);
	if (stack) out.stack = stack;
	return Object.keys(out).length ? out : null;
}
// electron/services/buyValue.ts
var MARKSMAN = {
	auto: .75,
	ad: 1,
	as: 1,
	crit: 1,
	apCaster: false,
	tank: .15
};
var CASTER_AP = {
	auto: .08,
	ad: .5,
	as: .5,
	crit: .3,
	apCaster: true,
	tank: .2
};
var FIGHTER = {
	auto: .45,
	ad: 1,
	as: .9,
	crit: .8,
	apCaster: false,
	tank: .6
};
var TANK = {
	auto: .25,
	ad: .7,
	as: .6,
	crit: .3,
	apCaster: true,
	tank: 1.6
};
/** Ajustes à mão para quem foge do padrão dos atiradores (id do Data Dragon). */
var STYLE = {
	Akshan: { auto: .65 },
	Aphelios: {
		auto: .75,
		ad: 1.1
	},
	Ashe: {
		auto: .8,
		crit: 1.1
	},
	Caitlyn: {
		auto: .75,
		crit: 1.15
	},
	Corki: { auto: .5 },
	Draven: {
		auto: .9,
		ad: 1.3,
		as: .8
	},
	Ezreal: {
		auto: .4,
		crit: .6
	},
	Jhin: {
		auto: .55,
		ad: 1.2,
		as: .35,
		crit: .9
	},
	Jinx: {
		auto: .85,
		as: 1.1
	},
	Kaisa: {
		auto: .7,
		as: 1.15
	},
	Kalista: {
		auto: .85,
		as: 1.15,
		crit: .8
	},
	KogMaw: {
		auto: .85,
		as: 1.25,
		crit: .8
	},
	Lucian: {
		auto: .55,
		as: .75
	},
	MissFortune: {
		auto: .5,
		as: .8
	},
	Nilah: {
		auto: .7,
		crit: 1.2
	},
	Quinn: { auto: .7 },
	Samira: {
		auto: .55,
		as: .8,
		crit: 1.1
	},
	Senna: {
		auto: .65,
		as: .6
	},
	Sivir: {
		auto: .7,
		crit: 1.1
	},
	Smolder: {
		auto: .35,
		as: .6,
		crit: .9
	},
	Tristana: {
		auto: .75,
		as: 1.1,
		crit: 1.1
	},
	Twitch: {
		auto: .85,
		as: 1.15
	},
	Varus: {
		auto: .6,
		as: 1.15,
		crit: .8
	},
	Vayne: {
		auto: .85,
		as: 1.25,
		crit: .8
	},
	Xayah: {
		auto: .7,
		crit: 1.1
	},
	Yunara: {
		auto: .85,
		as: 1.1,
		crit: 1.1
	},
	Zeri: {
		auto: .85,
		as: .9
	}
};
function fightStyle(a) {
	const s = {
		...a.marksman ? a.apBuild ? {
			...MARKSMAN,
			auto: .4,
			apCaster: true
		} : MARKSMAN : a.front >= 3 ? TANK : a.damage === "AP" || a.apBuild ? CASTER_AP : FIGHTER,
		...a.apBuild ? {} : STYLE[a.championId]
	};
	if (a.championId === "Aphelios" && a.aphelios === "Infernum") s.crit *= 1.5;
	if (a.championId === "Kaisa" && a.kaisaNeedsAd && !a.apBuild) s.ad *= 1.2;
	return s;
}
var KEYS = [
	"ad",
	"ap",
	"as",
	"crit",
	"lethality",
	"haste",
	"hp",
	"mana",
	"armor",
	"mr",
	"lifesteal",
	"armorPen",
	"magicPen"
];
function addStats(a, b, sign = 1) {
	const out = {};
	for (const k of KEYS) {
		const v = (a[k] ?? 0) + sign * (b[k] ?? 0);
		if (v) out[k] = v;
	}
	return out;
}
/** Um crítico só rende em troca longa; no começo são poucos ataques por luta. */
var critTrust = (level) => Math.min(1, .6 + .05 * (level - 1));
/** Ganho estimado de dano (0,12 = +12%). */
function damageGain(d, me, s) {
	const crit0 = Math.min(1, me.crit);
	const crit1 = Math.min(1, me.crit + (d.crit ?? 0) / 100);
	const w = s.crit * critTrust(me.level);
	const autoNow = me.ad * me.as * (1 + crit0 * w);
	const auto = (me.ad + (d.ad ?? 0) * s.ad) * (me.as + me.baseAs * (d.as ?? 0) * s.as / 100) * (1 + crit1 * w);
	const spellBase = 60 + 12 * me.level;
	const spellOf = (bad, ap) => spellBase + (s.apCaster ? .7 * ap + .3 * bad : .9 * bad + .2 * ap);
	const spell = spellOf(me.bonusAd + (d.ad ?? 0) * s.ad, me.ap + (d.ap ?? 0)) / spellOf(me.bonusAd, me.ap) * (1 + .7 * (d.haste ?? 0) / (100 + me.haste));
	const res = 30 + 4 * me.level;
	const pen = (flat, pct) => (100 + res) / (100 + Math.max(0, res * (1 - pct / 100) - flat));
	const phys = pen(d.lethality ?? 0, d.armorPen ?? 0);
	const spellPen = s.apCaster ? pen(0, d.magicPen ?? 0) : phys;
	return s.auto * (auto / Math.max(1e-6, autoNow) * phys - 1) + (1 - s.auto) * (spell * spellPen - 1);
}
/** Passivas de peça que mudam a conta e não são atributo (peso aproximado). */
var PASSIVE = {
	3057: (s) => .35 * (1 - s.auto),
	3070: () => .12
};
var hasPassive = (id) => id in PASSIVE;
/** Valor total: dano mais o que ajuda a ficar vivo e a usar habilidades. */
function buyValue(d, me, s) {
	const survive = (d.hp ?? 0) / Math.max(500, me.hp) + ((d.armor ?? 0) + (d.mr ?? 0)) / 2 / 130;
	return damageGain(d, me, s) + s.tank * survive + (d.lifesteal ?? 0) / 100 * .4 * s.auto + (d.mana ?? 0) * 8e-5;
}
/** Galhos do item que faltam, já descontando o inventário (mesma ordem de `remaining`). */
function tree(id, parent, inv, sd) {
	const it = sd.items[String(id)];
	if (!it) return {
		node: null,
		credit: 0,
		stats: {}
	};
	const have = inv.indexOf(id);
	if (have >= 0) {
		inv.splice(have, 1);
		return {
			node: null,
			credit: it.gold,
			stats: it.stats ?? {}
		};
	}
	const kids = (it.from ?? []).map((c) => tree(c, id, inv, sd));
	const credit = kids.reduce((a, k) => a + k.credit, 0);
	const stats = kids.reduce((a, k) => addStats(a, k.stats), {});
	const children = kids.flatMap((k) => k.node ? [k.node] : []);
	return {
		node: {
			id,
			parent,
			price: Math.max(0, it.gold - credit),
			gives: addStats(it.stats ?? {}, stats, -1),
			children
		},
		credit,
		stats
	};
}
/**
* Entre as peças que o ouro paga (e que a build usa), a combinação que mais
* ajuda agora. A de maior valor vem primeiro.
*/
function bestParts(itemId, owned, gold, sd, me, style, freeSlots = 6) {
	const root = tree(itemId, 0, [...owned], sd).node;
	if (!root) return [];
	let best = {
		score: 0,
		set: []
	};
	const consider = (set, cost) => {
		if (!set.length) return;
		const score = buyValue(set.reduce((a, n) => addStats(a, n.gives), {}), me, style) + set.reduce((a, n) => a + (PASSIVE[n.id]?.(style) ?? 0), 0) + cost / 1e3 * .03 - set.length * .005;
		if (score > best.score + 1e-9) best = {
			score,
			set
		};
	};
	const walk = (queue, left, set, cost) => {
		if (!queue.length) return consider(set, cost);
		const [n, ...rest] = queue;
		const needsSlot = set.filter((x) => x.price === sd.items[String(x.id)]?.gold).length;
		if (n.price <= left && (n.price < (sd.items[String(n.id)]?.gold ?? 0) || needsSlot < freeSlots)) walk(rest, left - n.price, [...set, n], cost + n.price);
		walk([...n.children, ...rest], left, set, cost);
	};
	walk(root.children, gold, [], 0);
	return best.set.map((n) => ({
		id: n.id,
		parent: n.parent,
		price: n.price,
		value: buyValue(n.gives, me, style) + (PASSIVE[n.id]?.(style) ?? 0),
		damage: damageGain(n.gives, me, style)
	})).sort((a, b) => b.value - a.value || b.price - a.price);
}
/** Ajuda pouco: menos que isso, vale olhar outra opção. */
var WEAK = .1;
/**
* O que comprar com esse ouro. Se o item atual só tem peça fraca que cabe
* (ex.: Capa da Agilidade de primeira), olha uma peça do item seguinte da build
* e, se também não houver, mostra quanto falta para a peça forte.
*/
function buyPlan(a) {
	const total = (p) => p.reduce((x, y) => x + y.value, 0);
	const from = (id, gold) => bestParts(id, a.owned, gold, a.sd, a.stats, a.style, a.freeSlots);
	const now = {
		picks: from(a.itemId, a.gold),
		itemId: a.itemId,
		save: null
	};
	if (total(now.picks) >= WEAK) return now;
	if (a.laterId) {
		const later = from(a.laterId, a.gold);
		if (total(later) >= WEAK && total(later) > total(now.picks) * 1.5) return {
			picks: later,
			itemId: a.laterId,
			save: null
		};
	}
	const soon = from(a.itemId, a.gold + SAVE_UP_TO)[0];
	if (now.picks.length && soon && soon.price > a.gold && soon.value > Math.max(WEAK, total(now.picks) * 2.5)) return {
		picks: [],
		itemId: a.itemId,
		save: {
			id: soon.id,
			missing: soon.price - a.gold,
			gain: Math.round(soon.damage * 100)
		}
	};
	return now;
}
/** Até quanto vale esperar por uma peça melhor (umas duas ondas de tropas). */
var SAVE_UP_TO = 300;
// electron/services/shopping.ts
/** Quanto falta pagar por um item, gastando do inventário as peças que já existem. */
function remaining(id, inv, items) {
	const have = inv.indexOf(id);
	if (have >= 0) {
		inv.splice(have, 1);
		return 0;
	}
	const it = items[String(id)];
	if (!it) return 0;
	let price = it.gold;
	for (const c of it.from ?? []) price -= (items[String(c)]?.gold ?? 0) - remaining(c, inv, items);
	return Math.max(0, price);
}
/** Preço que falta para fechar o item (o mesmo que a loja mostra). */
function missingPrice(id, owned, sd) {
	return remaining(id, [...owned], sd.items);
}
/** Marca o que o ouro paga: a peça mais cara que cabe vem primeiro, depois o que ainda couber no troco. */
function markAffordable(parts, gold) {
	let left = gold;
	const open = parts.filter((p) => p.status !== "owned").sort((a, b) => b.price - a.price);
	let first = true;
	for (const p of open) {
		if (p.price > left) continue;
		p.status = first ? "first" : "afford";
		first = false;
		left -= p.price;
	}
}
function itemShopping(itemId, owned, gold, sd, buyer) {
	const it = sd.items[String(itemId)];
	if (!it) return null;
	const missing = missingPrice(itemId, owned, sd);
	const inv = [...owned];
	const parts = [];
	let partsPrice = 0;
	for (const c of it.from ?? []) {
		const price = remaining(c, inv, sd.items);
		partsPrice += price;
		parts.push({
			id: c,
			count: 1,
			price,
			status: price === 0 ? "owned" : "wait"
		});
	}
	let save = null;
	if (buyer && gold < missing) {
		const plan = buyPlan({
			itemId,
			laterId: buyer.laterId,
			owned,
			gold,
			sd,
			...buyer
		});
		save = plan.save;
		plan.picks.forEach((pick, i) => {
			const status = i === 0 ? "first" : "afford";
			const gain = hasPassive(pick.id) ? 0 : Math.round(pick.damage * 100);
			const forId = plan.itemId === itemId ? pick.parent : plan.itemId;
			const direct = parts.find((p) => p.id === pick.id && p.status === "wait" && !p.forId && pick.parent === itemId);
			const same = parts.find((p) => p.id === pick.id && p.forId === forId);
			if (direct) Object.assign(direct, {
				status,
				gain
			});
			else if (same) Object.assign(same, {
				count: same.count + 1,
				price: same.price + pick.price,
				gain: (same.gain ?? 0) + gain
			});
			else parts.push({
				id: pick.id,
				count: 1,
				price: pick.price,
				status,
				forId,
				gain
			});
		});
	} else markAffordable(parts, gold);
	if (!buyer && gold < missing && !parts.some((p) => p.status === "first")) {
		const small = smallerPart(parts.filter((p) => p.status === "wait").map((p) => p.id), owned, gold, sd);
		if (small) parts.unshift(small);
	}
	const order = {
		first: 0,
		afford: 1,
		wait: 2,
		owned: 3
	};
	parts.sort((a, b) => order[a.status] - order[b.status]);
	return {
		kind: "item",
		itemId,
		total: it.gold,
		missing,
		canFinish: gold >= missing,
		combine: Math.max(0, missing - partsPrice),
		parts,
		save,
		boots: null
	};
}
function smallerPart(ids, owned, gold, sd) {
	const inv = [...owned];
	let best = null;
	const visit = (id) => {
		for (const c of sd.items[String(id)]?.from ?? []) {
			const have = inv.indexOf(c);
			if (have >= 0) {
				inv.splice(have, 1);
				continue;
			}
			const price = remaining(c, [...inv], sd.items);
			if (price > 0 && price <= gold && (!best || price > best.price)) best = {
				id: c,
				count: 1,
				price,
				status: "first",
				forId: id
			};
			visit(c);
		}
	};
	ids.forEach(visit);
	return best;
}
/** Começo da partida: os itens iniciais da build, com o que já foi comprado marcado. */
function startShopping(startItems, owned, gold, sd) {
	const want = /* @__PURE__ */ new Map();
	for (const id of startItems) if (sd.items[String(id)]) want.set(id, (want.get(id) ?? 0) + 1);
	if (!want.size) return null;
	const parts = [...want].map(([id, count]) => {
		const have = owned.filter((o) => o.id === id).reduce((a, o) => a + o.count, 0);
		const left = Math.max(0, count - have);
		return {
			id,
			count: left || count,
			price: left * (sd.items[String(id)]?.gold ?? 0),
			status: left ? "wait" : "owned"
		};
	});
	const missing = parts.reduce((a, p) => a + p.price, 0);
	markAffordable(parts, gold);
	return {
		kind: "start",
		itemId: null,
		total: missing,
		missing,
		canFinish: gold >= missing,
		combine: 0,
		parts,
		boots: null
	};
}
var START_UNTIL_SEC = 100;
var BOOTS_AFTER_SEC = 240;
/** Escolhe entre os itens iniciais e o próximo item, e lembra da bota. */
function buildShopping(a) {
	const owned = a.inventory.map((i) => i.id);
	if (a.gameTime < START_UNTIL_SEC) {
		const start = startShopping(a.startItems, a.inventory, a.gold, a.sd);
		if (start && start.missing > 0) return start;
	}
	const list = a.nextId && !a.loading ? itemShopping(a.nextId, owned, a.gold, a.sd, a.buyer) : null;
	if (!list) return null;
	const hasBoots = owned.some((id) => a.sd.items[String(id)]?.tags.includes("Boots") && a.sd.items[String(id)].gold >= 900);
	if (a.boots && !hasBoots && a.gameTime >= BOOTS_AFTER_SEC) {
		const price = missingPrice(a.boots, owned, a.sd);
		list.boots = {
			id: a.boots,
			price,
			afford: a.gold >= price
		};
	}
	return list;
}
// electron/services/threatEngine.ts
var POSITION = {
	TOP: "TOP",
	JUNGLE: "JUNGLE",
	MIDDLE: "MIDDLE",
	BOTTOM: "BOTTOM",
	UTILITY: "UTILITY"
};
function laneOf(p) {
	return POSITION[p.position?.toUpperCase()] ?? null;
}
/** "game_character_displayname_MonkeyKing" -> "MonkeyKing" (id do Data Dragon). */
function championIdFromRaw(raw) {
	return raw.replace(/^game_character_displayname_/, "");
}
function findChampion(p, champs) {
	const id = championIdFromRaw(p.rawChampionName ?? "");
	return champs.find((c) => c.id === id) ?? champs.find((c) => c.name === p.championName) ?? null;
}
var norm = (v) => (v ?? "").toLowerCase().replace(/\s+/g, "");
function isMe(p, data) {
	const a = data.activePlayer;
	if (!a) return false;
	const mine = [
		a.riotId,
		a.summonerName,
		a.riotIdGameName,
		a.riotId?.split("#")[0],
		a.summonerName?.split("#")[0]
	].map(norm).filter(Boolean);
	const theirs = [
		p.riotId,
		p.summonerName,
		p.riotIdGameName,
		p.riotId?.split("#")[0],
		p.summonerName?.split("#")[0]
	].map(norm).filter(Boolean);
	if (a.riotId && p.riotId) return norm(a.riotId) === norm(p.riotId);
	return mine.some((m) => theirs.includes(m));
}
/** Acha o seu jogador; se o nome não bater, usa o campeão que você travou na Seleção. */
function findMe(data, champs, lockedKey) {
	const players = data.allPlayers ?? [];
	const byName = players.find((p) => isMe(p, data));
	if (byName) return byName;
	if (lockedKey) {
		const matches = players.filter((p) => findChampion(p, champs)?.key === lockedKey);
		if (matches.length === 1) return matches[0];
	}
	return null;
}
/** Item "fechado": custa 2000+ de ouro ou é bota completa (não componente). */
function isCompletedItem(id, sd) {
	const it = sd.items[String(id)];
	if (!it) return false;
	if (it.tags.includes("Boots")) return it.gold >= 900;
	return it.gold >= 2e3;
}
function estimateGold(p, sd) {
	return p.items.reduce((sum, i) => sum + (sd.items[String(i.itemID)]?.gold ?? 0) * (i.count ?? 1), 0) + p.level * 60 + p.scores.creepScore * 4;
}
function profileOf(champ, items, sd) {
	const tags = items.flatMap((i) => sd.items[String(i)]?.tags ?? []);
	const count = (t) => tags.filter((x) => x === t).length;
	const traits = champ ? traitsFor(champ) : null;
	const healItems = count("LifeSteal") + count("SpellVamp");
	if ((traits?.flags.includes("heal") && !champ?.tags.includes("Assassin") || healItems >= 2) && (traits?.front ?? 0) < 3) return "Cura Alta";
	if ((traits?.front ?? 0) >= 3 || count("Health") + count("Armor") + count("SpellBlock") >= 4) return count("SpellBlock") > count("Armor") ? "Tanque/MR" : "Tanque/Armadura";
	if (count("CriticalStrike") >= 1) return "DPS/Crítico";
	if ((traits?.front ?? 0) === 2) return "Bruiser";
	return traits?.dmg === "AP" || count("SpellDamage") > count("Damage") ? "AP Burst" : "AD Burst";
}
function buildThreats(data, champs, sd, lockedKey = null) {
	const players = data.allPlayers ?? [];
	const me = findMe(data, champs, lockedKey);
	if (!me) return [];
	const golds = players.map((p) => estimateGold(p, sd));
	const avg = golds.reduce((a, b) => a + b, 0) / Math.max(1, golds.length);
	return players.map((p, i) => ({
		p,
		gold: golds[i]
	})).filter(({ p }) => p.team !== me.team).map(({ p, gold }) => {
		const champ = findChampion(p, champs);
		const items = p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd));
		return {
			championKey: champ?.key ?? "",
			name: champ?.name ?? p.championName,
			lane: laneOf(p),
			kills: p.scores.kills,
			deaths: p.scores.deaths,
			assists: p.scores.assists,
			level: p.level,
			goldDiff: Math.round(gold - avg),
			profile: profileOf(champ, p.items.map((i) => i.itemID), sd),
			heals: champ ? traitsFor(champ).flags.includes("heal") : false,
			items
		};
	}).sort((a, b) => threatScore(b) - threatScore(a));
}
function threatScore(t) {
	return t.goldDiff + (t.kills * 2 + t.assists - t.deaths * 1.5) * 120 + t.level * 40;
}
/** Itens de referência quando os Monos não usam nada daquele tipo. */
var FALLBACK = {
	AP: {
		armor: [3157],
		mr: [3102],
		antiheal: [3165],
		magicpen: [3135],
		armorpen: [3135]
	},
	AD: {
		armor: [6333, 3026],
		mr: [3156],
		antiheal: [3033, 6609],
		armorpen: [3036, 6694],
		magicpen: [3036]
	},
	TANK: {
		armor: [
			3143,
			3075,
			3110
		],
		mr: [4401, 3065],
		antiheal: [3075],
		armorpen: [],
		magicpen: []
	}
};
var NEED_TAG = {
	armor: (t) => t.includes("Armor"),
	mr: (t) => t.includes("SpellBlock"),
	antiheal: (t) => t.includes("AntiHeal"),
	armorpen: (t) => t.includes("ArmorPenetration"),
	magicpen: (t) => t.includes("MagicPenetration")
};
function buyerClass(champ) {
	const traits = champ ? traitsFor(champ) : null;
	return traits && traits.front >= 3 ? "TANK" : traits?.dmg === "AP" ? "AP" : "AD";
}
function needFor(t) {
	switch (t.profile) {
		case "AD Burst":
		case "DPS/Crítico":
		case "Bruiser": return "armor";
		case "AP Burst": return "mr";
		case "Cura Alta": return "antiheal";
		case "Tanque/Armadura": return "armorpen";
		case "Tanque/MR": return "magicpen";
	}
}
function reasonFor(need, t, top) {
	const kda = `${t.kills}/${t.deaths}/${t.assists}`;
	if (top && t.goldDiff > 500) return `Prioridade vs ${t.name} ${t.kills}/${t.deaths}`;
	switch (need) {
		case "armor": return `Vs ${t.profile === "DPS/Crítico" ? "crítico" : "dano físico"} ${t.name}`;
		case "mr": return `Vs burst ${t.name}`;
		case "antiheal": return `Anti-cura vs ${t.name}`;
		case "armorpen": return `Vs armadura ${t.name}`;
		case "magicpen": return `Vs MR ${t.name}`;
	}
	return kda;
}
/**
* Escolhe 2 a 3 situacionais. Preferência: itens que os Monos realmente usam
* (lista situacional da build); se nenhum serve para a ameaça, usa o de referência.
*/
function recommendSituational(threats, myChamp, buildSituational, owned, sd, limit = 3) {
	const cls = buyerClass(myChamp);
	const ownedSet = new Set(owned);
	const picks = [];
	const used = /* @__PURE__ */ new Set();
	const needsDone = /* @__PURE__ */ new Set();
	threats.slice(0, 4).forEach((t, idx) => {
		if (picks.length >= limit) return;
		const need = needFor(t);
		if (needsDone.has(need)) return;
		const fromOtp = buildSituational.find((id) => !used.has(id) && NEED_TAG[need](sd.items[String(id)]?.tags ?? []));
		const fallback = (FALLBACK[cls][need] ?? []).find((id) => !used.has(id) && sd.items[String(id)]);
		const item = fromOtp ?? fallback;
		if (!item) return;
		needsDone.add(need);
		used.add(item);
		if (ownedSet.has(item)) return;
		picks.push({
			itemId: item,
			reason: reasonFor(need, t, idx === 0)
		});
	});
	for (const id of buildSituational) {
		if (picks.length >= Math.min(limit, 2)) break;
		if (used.has(id) || ownedSet.has(id) || !isCompletedItem(id, sd)) continue;
		used.add(id);
		picks.push({
			itemId: id,
			reason: "Mais usado pelos Monos"
		});
	}
	return picks;
}
/**
* O item que responde a cada inimigo do radar. Se a build já tem um desse tipo, é ele;
* senão, a mesma escolha de recommendSituational. Inimigos do mesmo tipo dividem o item.
*/
function answerThreats(threats, myChamp, build, owned, sd) {
	const cls = buyerClass(myChamp);
	const fits = (need) => (id) => isCompletedItem(id, sd) && NEED_TAG[need](sd.items[String(id)]?.tags ?? []);
	return threats.map((t) => {
		const need = needFor(t);
		const have = owned.find(fits(need));
		if (have) return {
			...t,
			answer: {
				itemId: have,
				have: "owned"
			}
		};
		const core = build?.coreItems.find(fits(need));
		if (core) return {
			...t,
			answer: {
				itemId: core,
				have: "build"
			}
		};
		const item = build?.situational.find(fits(need)) ?? (FALLBACK[cls][need] ?? []).find((id) => sd.items[String(id)]);
		return item ? {
			...t,
			answer: {
				itemId: item,
				have: null
			}
		} : t;
	});
}
/** Linha do Power Spike: seu próximo pico vs o momento do oponente de lane. */
function powerSpikeLine(myCompleted, myLevel, enemy) {
	return `Seu spike: ${myLevel < 6 ? "Nvl 6" : `${myCompleted + 1} ${myCompleted + 1 === 1 ? "item" : "itens"}`}${enemy ? ` • ${enemy.name}: Nvl ${enemy.level} / ${enemy.completed ? `${enemy.completed}º item` : "sem item"}` : ""}`;
}
function laneSide(p, champs, sd) {
	return {
		championKey: findChampion(p, champs)?.key ?? "",
		level: p.level,
		cs: p.scores.creepScore,
		kills: p.scores.kills,
		deaths: p.scores.deaths,
		assists: p.scores.assists,
		itemGold: itemGold(p, sd)
	};
}
/**
* ADC do time inimigo: quem está na rota de baixo; sem rota informada,
* o atirador inimigo que não é suporte.
*/
function enemyCarry(data, me, champs) {
	const enemies = (data.allPlayers ?? []).filter((p) => p.team !== me.team);
	return enemies.find((p) => laneOf(p) === "BOTTOM") ?? enemies.find((p) => laneOf(p) !== "UTILITY" && findChampion(p, champs)?.tags.includes("Marksman")) ?? null;
}
/** Suporte do time inimigo: rota de suporte; sem rota, o campeão de suporte que não é o ADC. */
function enemySupport(data, me, champs, adc) {
	const enemies = (data.allPlayers ?? []).filter((p) => p.team !== me.team && p !== adc);
	return enemies.find((p) => laneOf(p) === "UTILITY") ?? enemies.find((p) => !laneOf(p) && findChampion(p, champs)?.tags.includes("Support")) ?? null;
}
/** Bot 2v2 ao vivo: a sua dupla contra a dupla inimiga (só quando você é ADC ou suporte). */
function botDuo(data, me, myLane, champs, sd) {
	if (myLane !== "BOTTOM" && myLane !== "UTILITY") return null;
	const players = data.allPlayers ?? [];
	const otherLane = myLane === "BOTTOM" ? "UTILITY" : "BOTTOM";
	const partner = players.find((p) => p !== me && p.team === me.team && laneOf(p) === otherLane) ?? null;
	const eAdc = enemyCarry(data, me, champs);
	const eSup = enemySupport(data, me, champs, eAdc);
	const side = (adc, sup) => {
		const ps = [adc, sup].filter((p) => Boolean(p));
		return {
			adc: adc ? laneSide(adc, champs, sd) : null,
			sup: sup ? laneSide(sup, champs, sd) : null,
			itemGold: ps.reduce((a, p) => a + itemGold(p, sd), 0),
			kills: ps.reduce((a, p) => a + p.scores.kills, 0),
			deaths: ps.reduce((a, p) => a + p.scores.deaths, 0),
			assists: ps.reduce((a, p) => a + p.scores.assists, 0)
		};
	};
	const ally = myLane === "BOTTOM" ? side(me, partner) : side(partner, me);
	if (!eAdc && !eSup) return null;
	return {
		ally,
		enemy: side(eAdc, eSup)
	};
}
function itemGold(p, sd) {
	return p.items.reduce((sum, i) => sum + (sd.items[String(i.itemID)]?.gold ?? 0) * (i.count ?? 1), 0);
}
/** Ouro em itens por time e por rota. */
function teamGold(data, me, sd) {
	const players = data.allPlayers ?? [];
	const sum = (team) => players.filter((p) => p.team === me.team === team).reduce((a, p) => a + itemGold(p, sd), 0);
	const lanes = [
		"TOP",
		"JUNGLE",
		"MIDDLE",
		"BOTTOM",
		"UTILITY"
	].map((lane) => {
		const a = players.find((p) => p.team === me.team && laneOf(p) === lane);
		const e = players.find((p) => p.team !== me.team && laneOf(p) === lane);
		return {
			lane,
			ally: a ? itemGold(a, sd) : 0,
			enemy: e ? itemGold(e, sd) : 0
		};
	});
	return {
		ally: sum(true),
		enemy: sum(false),
		lanes: lanes.filter((l) => l.ally || l.enemy)
	};
}
/** Quem do time inimigo já tem itens de armadura/RM fechados. */
function enemyResists(data, me, champs, sd) {
	const armor = [];
	const mr = [];
	for (const p of (data.allPlayers ?? []).filter((x) => x.team !== me.team)) {
		const done = p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd));
		const name = findChampion(p, champs)?.name ?? p.championName;
		const a = done.filter((id) => sd.items[String(id)]?.tags.includes("Armor")).length;
		const m = done.filter((id) => sd.items[String(id)]?.tags.includes("SpellBlock")).length;
		if (a) armor.push({
			name,
			count: a
		});
		if (m) mr.push({
			name,
			count: m
		});
	}
	armor.sort((x, y) => y.count - x.count);
	mr.sort((x, y) => y.count - x.count);
	const heavy = (l) => l.filter((x) => x.count >= 2).length;
	return {
		armor,
		mr,
		tip: heavy(armor) >= 2 ? "Hora de penetração de armadura" : heavy(mr) >= 2 ? "Hora de penetração mágica" : null
	};
}
/** Objetivos por time, a partir dos eventos da partida. */
function objectives(data, me) {
	const empty = () => ({
		dragons: [],
		barons: 0,
		heralds: 0,
		grubs: 0,
		towers: 0,
		inhibs: 0
	});
	const ally = empty();
	const enemy = empty();
	const players = data.allPlayers ?? [];
	const teamOfName = (name) => {
		if (!name) return null;
		const n = norm(name);
		return players.find((x) => [
			x.riotIdGameName,
			x.summonerName,
			x.riotId,
			x.riotId?.split("#")[0]
		].some((v) => norm(v) === n))?.team ?? null;
	};
	for (const ev of data.events?.Events ?? []) {
		let team = null;
		if (ev.EventName === "TurretKilled" || ev.EventName === "InhibKilled") {
			const owner = ownerTeam(ev.TurretKilled ?? ev.InhibKilled);
			team = owner ? owner === "ORDER" ? "CHAOS" : "ORDER" : null;
		} else team = teamOfName(ev.KillerName);
		if (!team) continue;
		const side = team === me.team ? ally : enemy;
		switch (ev.EventName) {
			case "DragonKill":
				side.dragons.push(ev.DragonType ?? "?");
				break;
			case "BaronKill":
				side.barons++;
				break;
			case "HeraldKill":
				side.heralds++;
				break;
			case "HordeKill":
				side.grubs++;
				break;
			case "TurretKilled":
				side.towers++;
				break;
			case "InhibKilled": side.inhibs++;
		}
	}
	return {
		ally,
		enemy
	};
}
/**
* Próximos objetivos (regras do patch 26): dragão aos 5:00 e 5 min depois de cada abate;
* Ancião 6 min depois da alma (4º dragão de um time) e de cada Ancião; Vastilarvas aos 8:00
* (somem 14:45); Arauto aos 15:00 (some 19:45); Barão aos 20:00 e 6 min depois de cada abate.
* Mesmo que o placar do jogo mostra; nada de tempo escondido.
*/
var OBJECTIVE_RULES = {
	dragonFirst: 300,
	dragonRespawn: 300,
	elderRespawn: 360,
	grubsSpawn: 480,
	grubsDespawn: 885,
	heraldSpawn: 900,
	heraldDespawn: 1185,
	baronSpawn: 1200,
	baronRespawn: 360,
	inhibRespawn: 300
};
/** Dono de uma torre ou inibidor ("Barracks_T1_R1" ou, em patches novos, "..._TOrder_..."). */
function ownerTeam(id) {
	return /_T(1|Order)_/i.test(id ?? "") ? "ORDER" : /_T(2|Chaos)_/i.test(id ?? "") ? "CHAOS" : null;
}
/** Inibidores no chão: quando cada um volta. O placar do próprio jogo mostra o mesmo tempo. */
function inhibitorTimers(data, me) {
	const t = data.gameData?.gameTime ?? 0;
	const down = /* @__PURE__ */ new Map();
	for (const e of data.events?.Events ?? []) if (e.EventName === "InhibKilled" && e.InhibKilled) down.set(e.InhibKilled, e.EventTime);
	else if (e.EventName === "InhibRespawned" && e.InhibRespawned) down.delete(e.InhibRespawned);
	return [...down].map(([id, at]) => {
		const owner = ownerTeam(id);
		const lane = {
			L: "top",
			C: "mid",
			R: "bot"
		}[/_([LCR])\d/.exec(id)?.[1] ?? ""];
		const whose = owner ? owner === me.team ? "Seu inibidor" : "Inibidor inimigo" : "Inibidor";
		return {
			id: `inhib-${id}`,
			label: lane ? `${whose} (${lane})` : whose,
			spawnAt: Math.round(at + OBJECTIVE_RULES.inhibRespawn)
		};
	}).filter((x) => x.spawnAt > t);
}
function upcomingObjectives(data, me) {
	const R = OBJECTIVE_RULES;
	const t = data.gameData?.gameTime ?? 0;
	const events = data.events?.Events ?? [];
	const out = [];
	const drakes = events.filter((e) => e.EventName === "DragonKill" && e.DragonType !== "Elder");
	const elders = events.filter((e) => e.EventName === "DragonKill" && e.DragonType === "Elder");
	const sides = objectives(data, me);
	if ([sides.ally, sides.enemy].some((s) => s.dragons.filter((d) => d !== "Elder").length >= 4)) {
		const last = elders.at(-1)?.EventTime ?? drakes.at(-1)?.EventTime ?? t;
		out.push({
			id: "elder",
			label: "Dragão Ancião",
			spawnAt: Math.round(last + R.elderRespawn)
		});
	} else {
		const last = drakes.at(-1)?.EventTime;
		out.push({
			id: "dragon",
			label: "Dragão",
			spawnAt: Math.round(last !== void 0 ? last + R.dragonRespawn : R.dragonFirst)
		});
	}
	const grubsKilled = events.filter((e) => e.EventName === "HordeKill").length;
	if (t < R.grubsDespawn && grubsKilled < 3) out.push({
		id: "grubs",
		label: "Vastilarvas",
		spawnAt: R.grubsSpawn
	});
	const heraldKilled = events.some((e) => e.EventName === "HeraldKill");
	if (t < R.heraldDespawn && !heraldKilled) out.push({
		id: "herald",
		label: "Arauto",
		spawnAt: R.heraldSpawn
	});
	const lastBaron = events.filter((e) => e.EventName === "BaronKill").at(-1)?.EventTime;
	out.push({
		id: "baron",
		label: "Barão",
		spawnAt: Math.round(lastBaron !== void 0 ? lastBaron + R.baronRespawn : R.baronSpawn)
	});
	out.push(...inhibitorTimers(data, me));
	return out.sort((a, b) => a.spawnAt - b.spawnAt);
}
/** Próxima compra possível: o item inteiro ou o componente mais caro que cabe no ouro. */
function buyAlert(nextId, gold, owned, sd, buyer) {
	if (!nextId) return null;
	const list = itemShopping(nextId, owned, gold, sd, buyer);
	if (!list) return null;
	if (list.canFinish) return {
		itemId: nextId,
		full: true
	};
	const part = list.parts.find((p) => p.status === "first");
	return part ? {
		itemId: part.id,
		full: false
	} : null;
}
/** Novos itens fechados pelos inimigos desde a leitura anterior. */
function newEnemyItems(prev, data, me, champs, sd) {
	const out = [];
	for (const p of (data.allPlayers ?? []).filter((x) => x.team !== me.team)) {
		const key = p.riotId ?? p.summonerName ?? p.championName;
		const now = new Set(p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd) && !sd.items[String(id)]?.tags.includes("Boots")));
		const before = prev.get(key);
		if (before) {
			for (const id of now) if (!before.has(id)) out.push(`${findChampion(p, champs)?.name ?? p.championName} fechou ${sd.items[String(id)]?.name ?? id}`);
		}
		prev.set(key, now);
	}
	return out;
}
// electron/services/overlayService.ts
var POLL_IN_GAME_MS = 2e3;
var POLL_IDLE_MS = 4e3;
/**
* Lê a partida pela Live Client Data API e monta o estado do overlay:
* build do Mono com progresso, skills, power spike, nota, radar e situacionais.
*/
var OverlayService = class {
	live;
	stats;
	builds;
	getChampions;
	getStatic;
	getNotes;
	onState;
	onGame;
	log;
	opts;
	state = null;
	timer = null;
	stopped = false;
	matchupCache = /* @__PURE__ */ new Map();
	inGame = false;
	warned = false;
	enemyItems = /* @__PURE__ */ new Map();
	alerts = [];
	/** Último retrato da partida, para registrar no histórico quando ela acabar. */
	last = null;
	/** Partida montada a partir da Seleção, para a tela de carregamento (antes da API ao vivo abrir). */
	loading = null;
	/** A API ao vivo já respondeu nesta partida: daí em diante, nada de dados da Seleção. */
	seenLive = false;
	/** Retrato aos 10 minutos (CS, mortes e ouro em itens contra o oponente), para o pós-jogo. */
	at10 = null;
	/** Trocas da build que você desfez nesta partida. */
	revertedSwaps = /* @__PURE__ */ new Set();
	constructor(live, stats, builds, getChampions, getStatic, getNotes, onState, onGame, log = () => {}, opts = {}) {
		this.live = live;
		this.stats = stats;
		this.builds = builds;
		this.getChampions = getChampions;
		this.getStatic = getStatic;
		this.getNotes = getNotes;
		this.onState = onState;
		this.onGame = onGame;
		this.log = log;
		this.opts = opts;
	}
	getState() {
		return this.state;
	}
	start() {
		this.stopped = false;
		this.tick();
	}
	stop() {
		this.stopped = true;
		if (this.timer) clearTimeout(this.timer);
	}
	cyclePlayer(delta) {
		this.builds.selectPlayer(this.builds.getSelected() + delta);
		this.refresh();
	}
	/** Desfaz (ou refaz) uma troca da build adaptada. */
	toggleSwap(itemId) {
		if (!this.revertedSwaps.delete(itemId)) this.revertedSwaps.add(itemId);
		this.refresh().catch(() => void 0);
	}
	/**
	* Tela de carregamento: o cliente já está "em partida", mas a API ao vivo do
	* jogo só abre quando a partida carrega. Enquanto isso, o overlay usa o que
	* veio da Seleção de Campeões. null quando a partida acaba.
	*/
	setLoading(data) {
		this.loading = data;
		if (!data) this.seenLive = false;
		this.refresh().catch(() => void 0);
	}
	/** Recalcula já (ex.: a nota mudou). */
	async refresh() {
		const live = await this.live.allGameData();
		if (live) this.seenLive = true;
		const useLoading = !live && !this.seenLive && this.loading !== null;
		await this.update(useLoading ? this.loading : live, useLoading);
	}
	async tick() {
		if (this.stopped) return;
		try {
			await this.refresh();
		} catch {}
		if (this.stopped) return;
		this.timer = setTimeout(() => void this.tick(), this.inGame ? POLL_IN_GAME_MS : POLL_IDLE_MS);
	}
	emit(s) {
		this.state = s;
		this.onState(s);
	}
	async update(data, loading = false) {
		const wasInGame = this.inGame;
		const mode = data ? modeFromMap(data.gameData?.mapNumber) : null;
		if (!data || !mode) {
			if (wasInGame) {
				this.inGame = false;
				this.warned = false;
				this.log("partida terminou");
				const finished = this.last && this.last.rec.durationSec >= 300 ? {
					...this.last.rec,
					at: Date.now(),
					win: this.last.result
				} : null;
				this.last = null;
				this.at10 = null;
				this.enemyItems.clear();
				this.revertedSwaps.clear();
				this.alerts = [];
				this.matchupCache.clear();
				this.emit(null);
				this.onGame(false);
				if (finished) this.opts.onMatchEnd?.(finished);
			}
			return;
		}
		if (!wasInGame) {
			this.inGame = true;
			this.log(loading ? "tela de carregamento: overlay com os dados da Seleção" : "partida detectada");
			this.onGame(true);
		}
		const sd = await this.getStatic();
		const champs = this.getChampions();
		const players = data.allPlayers ?? [];
		const locked = this.builds.lastLocked;
		const me = sd ? findMe(data, champs, locked?.championKey ?? null) : null;
		if (!sd || !me) {
			if (!this.warned) {
				this.warned = true;
				this.log(!sd ? "sem dados do patch ainda" : `jogador não identificado: active=${JSON.stringify(data.activePlayer?.riotId ?? data.activePlayer?.summonerName)} players=${JSON.stringify(players.map((p) => p.riotId ?? p.summonerName))}`);
			}
			this.emit(this.state ?? emptyState());
			return;
		}
		const myChamp = findChampion(me, champs);
		const sr = mode === "SR";
		this.builds.setMode?.(mode);
		const myLane = !sr ? null : laneOf(me) ?? (locked && locked.championKey === myChamp?.key ? locked.lane : null);
		const opponent = myLane ? players.find((p) => p.team !== me.team && laneOf(p) === myLane) ?? null : null;
		const enemyChamp = opponent ? findChampion(opponent, champs) : null;
		let builds = this.builds.getBuilds();
		if (myChamp && (builds?.championKey !== myChamp.key || builds.lane !== myLane)) {
			const want = {
				key: myChamp.key,
				lane: myLane
			};
			this.builds.load(want.key, want.lane).then((b) => {
				if (b.championKey === want.key && b.lane === want.lane) this.refresh().catch(() => void 0);
			});
			builds = null;
		}
		if (builds) this.builds.setOpponent?.(enemyChamp?.key ?? null);
		const player = builds ? this.builds.selectedPlayer() : null;
		const owned = me.items.map((i) => i.itemID);
		const base = player?.build ?? null;
		const enemyChamps = players.filter((p) => p.team !== me.team).map((p) => findChampion(p, champs)).filter((c) => !!c);
		const adapted = base && myChamp && sr && this.opts.adaptBuild?.() !== false ? adaptBuild({
			build: base,
			me: myChamp,
			enemies: enemyChamps,
			owned,
			reverted: this.revertedSwaps,
			sd
		}) : {
			build: base,
			swaps: []
		};
		const skillOrder = adapted.build?.skillOrder.length ? null : builds?.players.find((p) => p.build?.skillOrder.length)?.build ?? null;
		const build = adapted.build && skillOrder ? {
			...adapted.build,
			skillOrder: skillOrder.skillOrder,
			skillPriority: skillOrder.skillPriority
		} : adapted.build;
		const currentGold = Math.floor(data.activePlayer?.currentGold ?? 0);
		const nextId = build?.coreItems.find((id) => !owned.includes(id)) ?? null;
		const nextItem = nextId ? {
			id: nextId,
			missing: Math.max(0, missingPrice(nextId, owned, sd) - currentGold)
		} : null;
		const buyer = loading || !myChamp ? null : this.buyer(data, me, myChamp, build, sd, build?.coreItems.filter((id) => !owned.includes(id))[1] ?? null);
		const shopping = build ? buildShopping({
			gameTime: data.gameData?.gameTime ?? 0,
			loading,
			gold: loading && sr ? 500 : currentGold,
			nextId,
			startItems: build.startItems.length ? build.startItems : builds?.players.find((p) => p.build?.startItems.length)?.build?.startItems ?? [],
			boots: build.boots,
			inventory: me.items.map((i) => ({
				id: i.itemID,
				count: i.count ?? 1
			})),
			sd,
			buyer
		}) : null;
		const abilities = data.activePlayer?.abilities ?? {};
		const abilityLevels = {};
		for (const k of [
			"Q",
			"W",
			"E",
			"R"
		]) abilityLevels[k] = abilities[k]?.abilityLevel ?? 0;
		const level = data.activePlayer?.level ?? me.level;
		const nextIdx = build ? skillProgress(build.skillOrder, abilityLevels, level).next : null;
		const nextSkill = build && nextIdx !== null ? build.skillOrder[nextIdx] : null;
		const threats = buildThreats(data, champs, sd, locked?.championKey ?? null);
		const situational = recommendSituational(threats, myChamp, build?.situational ?? [], owned, sd).filter((s) => !build?.coreItems.includes(s.itemId));
		const completed = (p) => p.items.filter((i) => isCompletedItem(i.itemID, sd) && !sd.items[String(i.itemID)]?.tags.includes("Boots")).length;
		const powerSpike = powerSpikeLine(completed(me), level, opponent && enemyChamp ? {
			name: enemyChamp.name,
			level: opponent.level,
			completed: completed(opponent)
		} : null);
		const wr = myChamp && enemyChamp && myLane ? await this.matchupWr(myChamp, enemyChamp.key, myLane) : null;
		const foes = players.filter((p) => p.team !== me.team).map((p) => ({
			lane: p.position,
			key: findChampion(p, champs)?.key ?? ""
		}));
		this.builds.setEnemies?.(foes.map((f) => f.key), Object.fromEntries(foes.filter((f) => f.key && f.lane).map((f) => [f.lane, f.key])));
		const gameTime = Math.floor(data.gameData?.gameTime ?? 0);
		const now = Date.now();
		const fresh = loading ? [] : newEnemyItems(this.enemyItems, data, me, champs, sd);
		if (this.opts.itemAlerts?.()) for (const text of fresh) this.alerts.push({
			id: `${now}-${text}`,
			text,
			at: now
		});
		this.alerts = this.alerts.filter((a) => now - a.at < 1e4).slice(-3);
		const gameEnd = data.events?.Events?.find((e) => e.EventName === "GameEnd");
		const result = gameEnd?.Result ? gameEnd.Result === "Win" : null;
		const goldDiff = opponent ? itemGold(me, sd) - itemGold(opponent, sd) : null;
		if (!loading && !this.at10 && gameTime >= 600) this.at10 = {
			cs: me.scores.creepScore,
			deaths: me.scores.deaths,
			goldDiff
		};
		if (myChamp && !loading) this.last = {
			rec: {
				mode,
				cs10: this.at10?.cs ?? null,
				deaths10: this.at10?.deaths ?? null,
				goldDiff10: this.at10?.goldDiff ?? null,
				goldDiff,
				championKey: myChamp.key,
				lane: myLane,
				enemyKey: enemyChamp?.key ?? null,
				kills: me.scores.kills,
				deaths: me.scores.deaths,
				assists: me.scores.assists,
				cs: me.scores.creepScore,
				durationSec: gameTime,
				buildLabel: player ? player.alias ?? player.name : null,
				items: (me.items ?? []).map((it) => it.itemID).filter((id) => id > 0),
				allyKey: (() => {
					const partner = myLane === "BOTTOM" ? "UTILITY" : myLane === "UTILITY" ? "BOTTOM" : null;
					const ally = partner ? players.find((p) => p !== me && p.team === me.team && laneOf(p) === partner) : void 0;
					return ally ? findChampion(ally, champs)?.key ?? null : null;
				})()
			},
			result
		};
		const noteKey = myChamp && enemyChamp ? `${myChamp.key}:${enemyChamp.key}` : null;
		const state = {
			inGame: true,
			loading,
			gameTime,
			myChampionKey: myChamp?.key ?? null,
			myLane,
			enemyKey: enemyChamp?.key ?? null,
			verdict: classifyMatchup(wr),
			matchupWr: wr,
			players: (builds?.players ?? []).map((p) => ({
				id: p.id,
				label: buildLabel(p)
			})),
			playerIndex: this.builds.getSelected(),
			build,
			owned,
			currentGold,
			nextItem,
			shopping,
			swaps: adapted.swaps,
			level,
			abilityLevels,
			nextSkill,
			powerSpike,
			laneGold: opponent ? {
				me: estimateGold(me, sd),
				enemy: estimateGold(opponent, sd)
			} : null,
			threats: answerThreats(threats, myChamp, build, owned, sd),
			situational,
			note: noteKey ? this.getNotes()[noteKey] ?? "" : "",
			compact: false,
			isDead: Boolean(me.isDead),
			lane: {
				me: laneSide(me, champs, sd),
				enemy: opponent ? laneSide(opponent, champs, sd) : null
			},
			cs: gameTime >= 60 ? {
				perMin: Math.round(me.scores.creepScore / (gameTime / 60) * 10) / 10,
				target: this.opts.csTarget?.() ?? 7
			} : null,
			buyAlert: shopping?.kind === "start" ? null : buyAlert(nextId, currentGold, owned, sd, buyer),
			teamGold: mode === "ARENA" ? null : teamGold(data, me, sd),
			resists: enemyResists(data, me, champs, sd),
			objectives: sr ? objectives(data, me) : null,
			upcoming: sr && !loading ? upcomingObjectives(data, me) : null,
			mode,
			side: me.team === "ORDER" ? "BLUE" : me.team === "CHAOS" ? "RED" : null,
			lanePlan: sr ? builds?.lanePlan ?? null : null,
			enemyAdc: sr ? (() => {
				const adc = enemyCarry(data, me, champs);
				return adc ? laneSide(adc, champs, sd) : null;
			})() : null,
			botDuo: sr ? botDuo(data, me, myLane, champs, sd) : null,
			alerts: this.alerts,
			profileActive: myChamp ? Boolean(this.opts.hasProfile?.(myChamp.key)) : false,
			champGuide: sr ? champGuide({
				championId: myChamp?.id ?? null,
				championKey: myChamp?.key ?? null,
				gameTime,
				level,
				stats: data.activePlayer?.championStats,
				qAbility: data.activePlayer?.abilities?.Q,
				sd,
				coreItems: build?.coreItems ?? [],
				kaisaReq: myChamp?.id === "Kaisa" ? await this.kaisaReq() : void 0,
				stackOverrides: this.opts.stackTargets?.()
			}) : null
		};
		this.emit(state);
	}
	kaisaReqCache = null;
	async kaisaReq() {
		if (!this.kaisaReqCache && this.opts.kaisaReq) this.kaisaReqCache = await this.opts.kaisaReq().catch(() => ({}));
		return this.kaisaReqCache ?? {};
	}
	/** Você agora, para escolher as peças pelo que mais ajuda. Sem os atributos do jogo, null (vale o preço). */
	buyer(data, me, champ, build, sd, laterId) {
		const st = data.activePlayer?.championStats;
		const base = sd.champStats?.[champ.key];
		if (!build || !base || !st?.attackDamage || !st.attackSpeed) return null;
		const level = data.activePlayer?.level ?? me.level;
		const bonus = bonusStats(st, level, base);
		const sum = (k) => build.coreItems.reduce((a, id) => a + (sd.items[String(id)]?.stats?.[k] ?? 0), 0);
		const traits = traitsFor(champ);
		return {
			laterId,
			stats: {
				level,
				ad: st.attackDamage,
				bonusAd: bonus.ad,
				as: st.attackSpeed,
				baseAs: base.as,
				crit: st.critChance ?? 0,
				ap: bonus.ap,
				haste: st.abilityHaste ?? 0,
				hp: st.maxHealth ?? 1e3
			},
			style: fightStyle({
				championId: champ.id,
				marksman: champ.tags.includes("Marksman"),
				damage: traits.dmg,
				front: traits.front,
				apBuild: sum("ap") > sum("ad"),
				aphelios: champ.id === "Aphelios" ? apheliosWeapon(data.activePlayer?.abilities?.Q) : null,
				kaisaNeedsAd: champ.id === "Kaisa" && bonus.ad < KAISA_DEFAULT_REQ.Q
			}),
			freeSlots: Math.max(0, 6 - me.items.filter((i) => !sd.items[String(i.itemID)]?.tags.includes("Trinket")).length)
		};
	}
	async matchupWr(me, enemyKey, lane) {
		const k = `${me.key}:${enemyKey}:${lane}`;
		if (this.matchupCache.has(k)) return this.matchupCache.get(k);
		this.matchupCache.set(k, null);
		const table = await this.stats.counters(lolalyticsSlug(me.id), lane, lane).catch(() => null);
		const e = table?.vs[enemyKey];
		const wr = table && e ? Math.round(normalizeWr(e.vsWr, table.avgWr) * 10) / 10 : null;
		this.matchupCache.set(k, wr);
		return wr;
	}
};
var LOADING_ME = "voce#carregando";
/**
* Monta uma "partida" com o que se sabe na Seleção de Campeões (campeões e
* rotas), no mesmo formato da API ao vivo, para o overlay da tela de carregamento.
*/
function loadingGameData(d, champs, mapNumber = 11) {
	if (!d?.myChampionKey) return null;
	const byKey = new Map(champs.map((c) => [c.key, c]));
	const toPlayer = (slot, team, i) => {
		const c = slot.championKey ? byKey.get(slot.championKey) : void 0;
		if (!c) return null;
		const riotId = slot.isMe ? LOADING_ME : `${team.toLowerCase()}${i}#carregando`;
		return {
			championName: c.name,
			rawChampionName: `game_character_displayname_${c.id}`,
			riotId,
			summonerName: riotId,
			team,
			position: slot.lane ?? "",
			level: 1,
			items: [],
			scores: {
				kills: 0,
				deaths: 0,
				assists: 0,
				creepScore: 0
			},
			isDead: false
		};
	};
	const allies = d.allies.map((s, i) => toPlayer(s, "ORDER", i));
	const enemies = d.enemies.map((s, i) => toPlayer(s, "CHAOS", i));
	const allPlayers = [...allies, ...enemies].filter((p) => p !== null);
	if (!allPlayers.some((p) => p.riotId === LOADING_ME)) return null;
	return {
		activePlayer: {
			riotId: LOADING_ME,
			summonerName: LOADING_ME,
			level: 1,
			currentGold: 0,
			abilities: {}
		},
		allPlayers,
		events: { Events: [] },
		gameData: {
			gameTime: 0,
			mapNumber,
			gameMode: mapNumber === 12 ? "ARAM" : mapNumber === 30 ? "CHERRY" : "CLASSIC"
		}
	};
}
/** Nome curto da build para o seletor do overlay, com o tipo (Mono, Main, Mais popular…). */
function buildLabel(p) {
	if (p.kind === "Favorita") return `★ ${p.name}`;
	if (p.kind === "Vs oponente") return p.name;
	if (p.kind === "Mais popular") return `Mais popular (${p.region})`;
	const who = p.alias ?? p.name;
	return `${p.kind === "Maior WR" ? "Maior WR: " : ""}${who} • ${p.kind === "Maior WR" ? "" : `${p.kind} • `}${p.region} ${tierLabel(p.tier)}`.replace(/\s+/g, " ").trim();
}
function tierLabel(tier) {
	return {
		CHALLENGER: "Desafiante",
		GRANDMASTER: "Grão-Mestre",
		MASTER: "Mestre",
		DIAMOND: "Diamante",
		EMERALD: "Esmeralda",
		PLATINUM: "Platina"
	}[tier] ?? tier;
}
function emptyState() {
	return {
		inGame: true,
		gameTime: 0,
		myChampionKey: null,
		myLane: null,
		enemyKey: null,
		verdict: "UNKNOWN",
		matchupWr: null,
		players: [],
		playerIndex: 0,
		build: null,
		owned: [],
		currentGold: 0,
		nextItem: null,
		level: 1,
		abilityLevels: {},
		nextSkill: null,
		powerSpike: null,
		laneGold: null,
		threats: [],
		situational: [],
		note: "",
		compact: false,
		isDead: false,
		lane: null,
		cs: null,
		buyAlert: null,
		teamGold: null,
		resists: null,
		objectives: null,
		alerts: [],
		profileActive: false
	};
}
// electron/services/championIndex.ts
/**
* Lista de todos os campeões (aba Campeões): em que rotas cada um joga e o win
* rate dele no elo. Tudo aqui é função pura para dar para testar.
*/
/** % mínimo dos jogos do campeão na rota para a rota aparecer na página dele. */
var LANE_MIN_PCT = 10;
/** % mínimo para o campeão contar como "da rota" no filtro. */
var LANE_MAIN_PCT = 20;
/** Atirador que a maioria joga em outra rota, mas que também é ADC. */
var EXTRA_ADCS = /* @__PURE__ */ new Set(["235"]);
/** Rotas de cada campeão, da mais jogada para a menos jogada. */
function championIndex(lists) {
	const all = {};
	for (const [lane, list] of Object.entries(lists)) {
		if (!list) continue;
		for (const [key, e] of Object.entries(list.champions)) (all[key] ??= []).push({
			lane,
			wr: Math.round(normalizeWr(e.wr, list.avgWr) * 10) / 10,
			games: e.games,
			pct: e.pctLane
		});
	}
	const adcs = adcKeys(lists.BOTTOM ?? null, []);
	const out = {};
	for (const [key, lanes] of Object.entries(all)) {
		lanes.sort((a, b) => b.pct - a.pct);
		const shown = lanes.filter((l, i) => i === 0 || l.pct >= LANE_MIN_PCT || l.lane === "BOTTOM" && adcs.has(key));
		out[key] = {
			lanes: shown,
			filters: shown.filter((l, i) => l.lane === "BOTTOM" ? adcs.has(key) : i === 0 || l.pct >= LANE_MAIN_PCT).map((l) => l.lane)
		};
	}
	return out;
}
/** Quem é ADC: joga a maior parte das partidas no bot. Sem a lista do elo, vale a classe da Riot. */
function adcKeys(bottom, champs) {
	if (!bottom) return new Set(champs.filter((c) => c.tags.includes("Marksman")).map((c) => c.key));
	return new Set(Object.entries(bottom.champions).filter(([key, e]) => e.pctLane >= 50 || EXTRA_ADCS.has(key)).map(([key]) => key));
}
// electron/services/championPage.ts
/** Faixas de duração do Lolalytics (1 = até 15 min … 7 = 40+) agrupadas como na sua tabela. */
var DURATIONS = [
	{
		label: "até 25 min",
		short: "curtas",
		maxMin: 25,
		buckets: [
			"1",
			"2",
			"3"
		]
	},
	{
		label: "25–35 min",
		short: "médias",
		maxMin: 35,
		buckets: ["4", "5"]
	},
	{
		label: "35+ min",
		short: "longas",
		maxMin: 1e400,
		buckets: ["6", "7"]
	}
];
var BUCKET_MID = {
	"1": 13,
	"2": 17.5,
	"3": 22.5,
	"4": 27.5,
	"5": 32.5,
	"6": 37.5,
	"7": 43
};
/** Matchups boas e ruins mostradas na página. */
var MATCHUPS_EACH = 5;
/** Com menos jogos que isto o win rate é só sorte: não entra entre as piores nem as melhores. */
var MIN_EXTREME_GAMES = 50;
/** Abaixo disso a linha do ADC avisa que são poucos jogos no elo. */
var FEW_ELO_GAMES = 150;
var round1 = (n) => Math.round(n * 10) / 10;
function avg(list, f) {
	const v = list.map(f).filter((x) => typeof x === "number" && Number.isFinite(x));
	return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
function kdaOf(list) {
	if (!list.length) return null;
	const k = list.reduce((a, m) => a + m.kills, 0);
	const d = list.reduce((a, m) => a + m.deaths, 0);
	return round1((k + list.reduce((a, m) => a + m.assists, 0)) / Math.max(1, d));
}
function csPerMin(list) {
	const min = list.reduce((a, m) => a + m.durationSec / 60, 0);
	return min > 0 ? round1(list.reduce((a, m) => a + m.cs, 0) / min) : null;
}
var pctFmt = (n) => `${Math.round(n)}%`;
var num = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
/** Suas partidas com o campeão (Summoner's Rift; na rota pedida ou sem rota conhecida). */
function championMatches(all, championKey, lane) {
	return all.filter((m) => m.championKey === championKey && (m.mode ?? "SR") === "SR" && m.win !== null && (!lane || !m.lane || m.lane === lane));
}
/** Rota mais jogada nas suas partidas com o campeão. */
function mainLane(all, championKey) {
	const count = /* @__PURE__ */ new Map();
	for (const m of all) if (m.championKey === championKey && m.lane) count.set(m.lane, (count.get(m.lane) ?? 0) + 1);
	return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
function eloStats(ov) {
	if (!ov) return null;
	const s = ov.stats;
	let games = 0;
	let minutes = 0;
	for (const [k, t] of Object.entries(ov.time)) {
		games += t.games;
		minutes += t.games * (BUCKET_MID[k] ?? 28);
	}
	const dur = games ? minutes / games : null;
	const cs = (s.minions ?? 0) + (s.jungleCS ?? 0);
	return {
		wr: ov.wr ? round1(normalizeWr(ov.wr, ov.avgWr)) : null,
		kda: s.deaths ? round1(((s.kills ?? 0) + (s.assists ?? 0)) / s.deaths) : null,
		csPerMin: dur && cs ? round1(cs / dur) : null,
		deaths: s.deaths ? round1(s.deaths) : null,
		games: ov.n
	};
}
function personalVs(list, pick, key) {
	const g = list.filter((m) => pick(m) === key);
	return {
		myGames: g.length,
		myWins: g.filter((m) => m.win).length
	};
}
function rows(table, avgWr, list, pick, all = false) {
	if (!table) return [];
	const entries = Object.entries(table);
	const total = entries.reduce((a, [, e]) => a + e.n, 0);
	const min = all ? 1 : Math.max(150, total * .004);
	return entries.filter(([, e]) => e.n >= min).map(([key, e]) => ({
		championKey: key,
		wr: round1(normalizeWr(e.vsWr, avgWr)),
		n: e.n,
		...personalVs(list, pick, key)
	}));
}
/**
* As 5 piores e as 5 melhores matchups. Campeão muito forte (ou muito fraco) também
* mostra 5 de cada, e campeão pouco jogado usa os oponentes mais comuns dele.
*/
function extremes(solid, everyone) {
	const want = 10;
	const sorted = [...solid.length >= want ? solid : everyone.filter((r) => r.n >= MIN_EXTREME_GAMES).sort((a, b) => b.n - a.n).slice(0, Math.max(want, solid.length))].sort((a, b) => a.wr - b.wr);
	const bad = Math.min(MATCHUPS_EACH, Math.ceil(sorted.length / 2));
	const good = Math.min(MATCHUPS_EACH, sorted.length - bad);
	return {
		worst: sorted.slice(0, bad),
		best: good ? sorted.slice(-good).reverse() : []
	};
}
function durationRows(list, ov) {
	let min = 0;
	return DURATIONS.map((d) => {
		const lo = min;
		min = d.maxMin;
		const g = list.filter((m) => m.durationSec / 60 >= lo && m.durationSec / 60 < d.maxMin);
		let games = 0;
		let wins = 0;
		for (const b of d.buckets) {
			games += ov?.time[b]?.games ?? 0;
			wins += ov?.time[b]?.wins ?? 0;
		}
		const eloWr = ov && games >= 100 ? round1(normalizeWr(wins / games * 100, ov.avgWr)) : null;
		return {
			label: d.label,
			games: g.length,
			wins: g.filter((m) => m.win).length,
			eloWr
		};
	});
}
function legendary(id, sd) {
	const it = sd?.items[String(id)];
	return !!it && it.gold >= 2200 && !it.tags.includes("Boots") && !it.tags.includes("Consumable");
}
/** Suas builds: as 2 combinações de itens completos mais comuns (pelo menos 2 jogos). */
function myBuilds(list, sd) {
	const withItems = list.filter((m) => Array.isArray(m.items) && m.items.length);
	const freq = /* @__PURE__ */ new Map();
	for (const m of withItems) for (const id of new Set(m.items.filter((i) => legendary(i, sd)))) freq.set(id, (freq.get(id) ?? 0) + 1);
	const rank = (id) => freq.get(id) ?? 0;
	const groups = /* @__PURE__ */ new Map();
	for (const m of withItems) {
		const core = [...new Set(m.items.filter((i) => legendary(i, sd)))].sort((a, b) => rank(b) - rank(a) || a - b).slice(0, 3);
		if (core.length < 2) continue;
		const key = [...core].sort((a, b) => a - b).join("_");
		const g = groups.get(key) ?? {
			items: core,
			games: 0,
			wins: 0
		};
		g.games++;
		if (m.win) g.wins++;
		groups.set(key, g);
	}
	return [...groups.values()].filter((g) => g.games >= 2).sort((a, b) => b.games - a.games).slice(0, 2).map((g, i) => ({
		label: i === 0 ? "Sua build" : "Sua 2ª build",
		items: g.items,
		games: g.games,
		wins: g.wins,
		wr: round1(g.wins / g.games * 100),
		source: "mine"
	}));
}
function eloBuilds(ov) {
	if (!ov) return [];
	const out = [];
	const add = (label, c) => {
		if (c && c.set.length && !out.some((b) => b.items.join() === c.set.join())) out.push({
			label,
			items: c.set,
			games: c.n,
			wins: Math.round(c.n * c.wr / 100),
			wr: round1(normalizeWr(c.wr, ov.avgWr)),
			source: "elo"
		});
	};
	add("Mais jogada no elo", ov.core);
	add("Maior WR no elo", ov.winCore);
	return out;
}
/** Componentes da build core, do mais caro ao mais barato (o que dá para comprar com o ouro da volta). */
function coreShopping(core, sd) {
	if (!sd) return [];
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	const walk = (id, forItem) => {
		for (const c of sd.items[String(id)]?.from ?? []) {
			if (!seen.has(c) && sd.items[String(c)]) {
				seen.add(c);
				out.push({
					gold: sd.items[String(c)].gold,
					itemId: c,
					forItem
				});
			}
			walk(c, forItem);
		}
	};
	for (const id of core.slice(0, 2)) walk(id, id);
	return out.sort((a, b) => b.gold - a.gold).slice(0, 6);
}
function enemyTip(wr, fewGames, rangeDiff) {
	const parts = [];
	if (wr === null) parts.push("Sem jogos suficientes no elo");
	else if (fewGames) parts.push("Poucos jogos no elo, o número ainda varia");
	else if (wr >= 52) parts.push("Você ganha: force trocas cedo");
	else if (wr <= 48) parts.push("Matchup difícil: jogue seguro e farme");
	else parts.push("Equilibrado: quem farmar melhor ganha");
	if (rangeDiff !== null && rangeDiff > 0) parts.push(`Tem ${rangeDiff} a mais de alcance, não fique parado no alcance dele`);
	else if (rangeDiff !== null && rangeDiff < 0) parts.push(`Você tem ${-rangeDiff} a mais de alcance, cutuque de longe`);
	return `${parts.join(". ")}.`;
}
function insights(p) {
	const bad = [];
	const good = [];
	let w = 0;
	const { mine, elo } = p;
	if (mine.games < 5) return {
		weaknesses: [],
		strengths: []
	};
	w = 3;
	const otherDeaths10 = avg(p.others, (m) => m.deaths10);
	if (mine.deaths10 !== null) {
		const ref = otherDeaths10 !== null ? ` (sua média com outros campeões: ${num(round1(otherDeaths10))})` : "";
		if (mine.deaths10 >= 1.5 || otherDeaths10 !== null && mine.deaths10 >= otherDeaths10 + .5) bad.push({
			w,
			tone: "bad",
			text: `Você morre ${num(mine.deaths10)} vezes antes dos 10 min${ref}.`
		});
		else if (mine.deaths10 <= .7) good.push({
			w,
			tone: "good",
			text: `Lane segura: só ${num(mine.deaths10)} mortes antes dos 10 min.`
		});
	}
	w = 2;
	const goal10 = p.csTarget * 10;
	if (mine.cs10 !== null) {
		if (mine.cs10 <= goal10 - 5) bad.push({
			w,
			tone: "bad",
			text: `CS aos 10 em ${Math.round(mine.cs10)}, ${Math.round(goal10 - mine.cs10)} abaixo da sua meta (${goal10}).`
		});
		else if (mine.cs10 >= goal10) good.push({
			w,
			tone: "good",
			text: `CS aos 10 em ${Math.round(mine.cs10)}, acima da sua meta (${goal10}).`
		});
	}
	if (mine.csPerMin !== null && elo?.csPerMin) {
		const d = round1(mine.csPerMin - elo.csPerMin);
		if (d <= -.5) bad.push({
			w,
			tone: "bad",
			text: `CS/min ${num(mine.csPerMin)}, ${num(-d)} abaixo da média do elo (${num(elo.csPerMin)}).`
		});
		else if (d >= .3) good.push({
			w,
			tone: "good",
			text: `CS/min ${num(mine.csPerMin)}, acima da média do elo (${num(elo.csPerMin)}).`
		});
	}
	if (mine.kda !== null && elo?.kda) {
		if (mine.kda <= elo.kda * .85) bad.push({
			w,
			tone: "bad",
			text: `KDA ${num(mine.kda)}, abaixo da média do elo (${num(elo.kda)}).`
		});
		else if (mine.kda >= elo.kda * 1.15) good.push({
			w,
			tone: "good",
			text: `KDA ${num(mine.kda)}, acima da média do elo (${num(elo.kda)}).`
		});
	}
	w = 1;
	if (mine.deaths !== null && elo?.deaths) {
		if (mine.deaths >= elo.deaths + 1) bad.push({
			w,
			tone: "bad",
			text: `${num(mine.deaths)} mortes por partida (média do elo: ${num(elo.deaths)}).`
		});
		else if (mine.deaths <= elo.deaths - 1) good.push({
			w,
			tone: "good",
			text: `Morre pouco: ${num(mine.deaths)} por partida (média do elo: ${num(elo.deaths)}).`
		});
	}
	w = 3;
	if (mine.goldDiff10 !== null) {
		if (mine.goldDiff10 <= -300) bad.push({
			w,
			tone: "bad",
			text: `Chega aos 10 min com ${Math.round(-mine.goldDiff10)} de ouro em itens atrás do oponente.`
		});
		else if (mine.goldDiff10 >= 300) good.push({
			w,
			tone: "good",
			text: `Chega aos 10 min com ${Math.round(mine.goldDiff10)} de ouro em itens na frente do oponente.`
		});
	}
	for (const d of p.durations) {
		if (d.games < 4) continue;
		const wr = d.wins / d.games * 100;
		if (wr <= 40) bad.push({
			w,
			tone: "bad",
			text: `WR de ${pctFmt(wr)} em partidas de ${d.label} (${d.games} jogos).`
		});
		else if (wr >= 60) good.push({
			w,
			tone: "good",
			text: `${pctFmt(wr)} de vitória em partidas de ${d.label} (${d.games} jogos).`
		});
	}
	w = 1;
	if (mine.wr !== null && elo?.wr && mine.games >= 8) {
		if (mine.wr >= elo.wr + 5) good.push({
			w,
			tone: "good",
			text: `WR ${num(round1(mine.wr))}%, acima do elo (${num(elo.wr)}%).`
		});
		else if (mine.wr <= elo.wr - 5) bad.push({
			w,
			tone: "bad",
			text: `WR ${num(round1(mine.wr))}%, abaixo do elo (${num(elo.wr)}%).`
		});
	}
	w = 3;
	const byEnemy = /* @__PURE__ */ new Map();
	for (const m of p.list) if (m.enemyKey) {
		const e = byEnemy.get(m.enemyKey) ?? {
			g: 0,
			w: 0
		};
		e.g++;
		if (m.win) e.w++;
		byEnemy.set(m.enemyKey, e);
	}
	const worst = [...byEnemy.entries()].filter(([, e]) => e.g >= 3 && e.w / e.g <= .34).sort((a, b) => a[1].w / a[1].g - b[1].w / b[1].g)[0];
	if (worst) bad.push({
		w,
		tone: "bad",
		text: `Contra ${p.names[worst[0]] ?? "um campeão"} você tem ${worst[1].w}V ${worst[1].g - worst[1].w}D.`
	});
	const best = [...byEnemy.entries()].filter(([, e]) => e.g >= 3 && e.w / e.g >= .75).sort((a, b) => b[1].w / b[1].g - a[1].w / a[1].g)[0];
	if (best) good.push({
		w,
		tone: "good",
		text: `Contra ${p.names[best[0]] ?? "um campeão"} você tem ${best[1].w}V ${best[1].g - best[1].w}D.`
	});
	const top = (list) => list.sort((a, b) => b.w - a.w).slice(0, 4).map(({ tone, text }) => ({
		tone,
		text
	}));
	return {
		weaknesses: top(bad),
		strengths: top(good)
	};
}
function buildChampionPage(i) {
	const list = championMatches(i.matches, i.championKey, i.lane);
	const others = i.matches.filter((m) => m.championKey !== i.championKey && (m.mode ?? "SR") === "SR");
	const wins = list.filter((m) => m.win).length;
	const at = (f) => {
		const v = avg(list, f);
		return v === null ? null : round1(v);
	};
	const mine = {
		games: list.length,
		wins,
		wr: list.length ? round1(wins / list.length * 100) : null,
		kda: kdaOf(list),
		csPerMin: csPerMin(list),
		deaths10: at((m) => m.deaths10),
		cs10: at((m) => m.cs10),
		goldDiff10: at((m) => m.goldDiff10),
		deaths: at((m) => m.deaths)
	};
	const elo = eloStats(i.overview);
	const recent = [...list].sort((a, b) => a.at - b.at).slice(-30);
	const evolution = recent.map((m, idx) => {
		const win = recent.slice(Math.max(0, idx - 9), idx + 1);
		return {
			at: m.at,
			win: !!m.win,
			wrRolling: round1(win.filter((x) => x.win).length / win.length * 100),
			csPerMin: m.durationSec > 0 ? round1(m.cs / (m.durationSec / 60)) : null
		};
	});
	const durations = durationRows(list, i.overview);
	const [early, , late] = durations;
	let durationTip = null;
	if (early.games >= 3 && late.games >= 3) {
		const e = early.wins / early.games;
		const l = late.wins / late.games;
		if (l - e >= .15 && l >= .5) durationTip = "Você escala bem: segure o começo e jogue pelo fim.";
		else if (e - l >= .15 && e >= .5) durationTip = "Você ganha mais em partidas curtas: pressione cedo e tente fechar o jogo.";
	}
	const avgWr = i.counters?.avgWr ?? i.overview?.avgWr ?? 50;
	const vsRows = rows(i.counters?.vs, avgWr, list, (m) => m.enemyKey);
	const everyVs = rows(i.counters?.vs, avgWr, list, (m) => m.enemyKey, true);
	const { worst: counters, best: strongAgainst } = extremes(vsRows, everyVs);
	const synLane = !i.lane ? null : i.lane === "BOTTOM" ? "UTILITY" : i.lane === "UTILITY" ? "BOTTOM" : i.lane === "JUNGLE" ? "MIDDLE" : "JUNGLE";
	const synRows = synLane ? rows(i.team?.byLane[synLane], avgWr, list, (m) => m.allyKey) : [];
	const synergy = synLane && synRows.length ? {
		lane: synLane,
		rows: synRows.sort((a, b) => b.wr - a.wr).slice(0, 5)
	} : null;
	const totalN = vsRows.reduce((a, r) => a + r.n, 0) || 1;
	const banScore = (r) => {
		return Math.max(0, 50 - (r.wr ?? 50)) * Math.sqrt(r.n / totalN) + (r.myGames >= 2 ? Math.max(0, .5 - r.myWins / r.myGames) * 2 : 0);
	};
	const bans = vsRows.filter((r) => banScore(r) > 0).sort((a, b) => banScore(b) - banScore(a)).slice(0, 3);
	let spikes = null;
	if (i.overview) {
		const ov = i.overview;
		spikes = {
			durations: DURATIONS.map((d) => {
				let g = 0;
				let w = 0;
				for (const b of d.buckets) {
					g += ov.time[b]?.games ?? 0;
					w += ov.time[b]?.wins ?? 0;
				}
				return {
					label: d.label,
					wr: g >= 100 ? round1(normalizeWr(w / g * 100, ov.avgWr)) : null
				};
			}),
			slots: [
				1,
				2,
				3
			].map((slot) => ov.slots.find((s) => s.slot === slot)).filter((s) => !!s).map((s) => ({
				slot: s.slot,
				id: s.id,
				wr: round1(normalizeWr(s.wr, ov.avgWr)),
				pr: round1(s.pr)
			}))
		};
	}
	const myRange = i.sd?.champStats?.[i.championKey]?.range ?? null;
	let enemyAdcs = [];
	if (i.lane === "BOTTOM" && i.counters) {
		const adcs = i.adcKeys ?? /* @__PURE__ */ new Set();
		const solid = new Set(vsRows.map((r) => r.championKey));
		const found = new Set(everyVs.map((r) => r.championKey));
		const missing = [...adcs].filter((k) => !found.has(k)).map((key) => ({
			championKey: key,
			wr: null,
			n: 0,
			...personalVs(list, (m) => m.enemyKey, key)
		}));
		enemyAdcs = [...everyVs.filter((r) => adcs.has(r.championKey) || solid.has(r.championKey)), ...missing].filter((r) => r.championKey !== i.championKey).sort((a, b) => b.n - a.n).map((r) => {
			const range = i.sd?.champStats?.[r.championKey]?.range ?? null;
			const rangeDiff = range !== null && myRange !== null ? range - myRange : null;
			const fewGames = r.n < FEW_ELO_GAMES;
			return {
				...r,
				adc: adcs.has(r.championKey),
				fewGames,
				range,
				rangeDiff,
				tip: enemyTip(r.wr, fewGames, rangeDiff)
			};
		});
	}
	const def = stackDef(i.championId);
	const targets = def ? stackTargets(def, i.stackOverrides) : null;
	const stackHistory = list.filter((m) => typeof m.stacks === "number").sort((a, b) => a.at - b.at).map((m) => {
		const minutes = round1(m.durationSec / 60);
		return {
			at: m.at,
			minutes,
			stacks: m.stacks,
			target: targets ? Math.round(targetAt(targets, minutes)) : null
		};
	});
	const lanes = [.../* @__PURE__ */ new Set([
		...i.poolLanes,
		...i.eloLanes ?? [],
		...i.matches.filter((m) => m.championKey === i.championKey && m.lane).map((m) => m.lane)
	])];
	return {
		championKey: i.championKey,
		lane: i.lane,
		lanes,
		fewGames: list.length < 5,
		mine,
		elo,
		evolution,
		durations,
		durationTip,
		...insights({
			list,
			others,
			mine,
			elo,
			durations,
			csTarget: i.csTarget,
			counters,
			names: i.names
		}),
		builds: [...myBuilds(list, i.sd), ...eloBuilds(i.overview)],
		counters,
		strongAgainst,
		synergy,
		bans,
		spikes,
		shopping: coreShopping(i.overview?.core?.set ?? [], i.sd),
		enemyAdcs,
		myRange,
		stackHistory
	};
}
// electron/services/providers/monoGames.ts
var BASE$1 = "https://b2c-api-cdn.deeplol.gg/match";
var LIST_TTL_MS = 432e5;
var MAX_AGE_MS = 5184e6;
var PAGE = 20;
var MAX_GAMES = 40;
var MAX_CONCURRENT = 6;
/** Partidas de Summoner's Rift que valem: solo, flex e normal alternada. */
var QUEUES = /* @__PURE__ */ new Set([
	420,
	440,
	400
]);
var SKILL = [
	"",
	"Q",
	"W",
	"E",
	"R"
];
var LANE_OF = Object.fromEntries(Object.entries(DEEPLOL_LANE).map(([lane, name]) => [name, lane]));
var PLATFORM = {
	KR: "KR",
	RU: "RU"
};
/** O OtpPlayer guarda a região sem o número (BR, EUW); a API quer a plataforma (BR1). */
var platformOf = (region) => PLATFORM[region] ?? `${region}1`;
/** Resumo de uma partida do ponto de vista do player (null se não serve). */
function parseMonoGame(raw, puuid, championKey) {
	const m = raw;
	const info = m?.match_basic_dict;
	const me = m?.participants_list?.find((p) => p.puu_id === puuid);
	if (!info || !me || info.is_remake || !QUEUES.has(info.queue_id) || String(me.champion_id) !== championKey) return null;
	const r = me.rune_detail_dict;
	const perks = [
		0,
		1,
		2,
		3,
		4,
		5
	].map((i) => r?.[`perk_${i}`] ?? 0);
	const spells = me.spell_id_dict;
	if (!r || perks.some((id) => !id) || !spells?.spell_1 || !spells.spell_2) return null;
	const enemies = {};
	for (const p of m.participants_list) {
		const lane = LANE_OF[p.position];
		if (p.side !== me.side && lane) enemies[lane] = String(p.champion_id);
	}
	return {
		id: info.match_id,
		at: Math.round(info.creation_timestamp * 1e3),
		lane: LANE_OF[me.position] ?? null,
		win: Boolean(me.is_win),
		enemies,
		runes: {
			primaryStyleId: r.perk_primary_style,
			subStyleId: r.perk_sub_style,
			selectedPerkIds: [...perks, ...orderShards([
				r.stat_perk_0,
				r.stat_perk_1,
				r.stat_perk_2
			].filter(Boolean))]
		},
		spells: [spells.spell_1, spells.spell_2],
		buys: (me.item_seq_list ?? []).filter((i) => i.type === "ITEM_PURCHASED").map((i) => [i.item_id, i.minute]),
		skills: (me.skill_seq_list ?? []).filter((s) => s.type === "NORMAL").map((s) => SKILL[s.skill_id] ?? "").join("")
	};
}
var MonoGames = class {
	cacheDir;
	fetcher;
	lastError = null;
	running = 0;
	queue = [];
	inflight = /* @__PURE__ */ new Map();
	constructor(cacheDir, fetcher) {
		this.cacheDir = cacheDir;
		this.fetcher = fetcher;
	}
	/** Partidas recentes do player com o campeão. Guardadas em disco; só as novas são baixadas. */
	games(player, championKey) {
		const key = `${player.id}:${championKey}`;
		const hit = this.inflight.get(key);
		if (hit) return hit;
		const p = this.load(player, championKey).finally(() => this.inflight.delete(key));
		this.inflight.set(key, p);
		return p;
	}
	async load(player, championKey) {
		const file = join(this.cacheDir, `${player.id.slice(0, 32).replace(/[^\w-]/g, "_")}_${player.region}_${championKey}.json`);
		let old = {
			at: 0,
			games: [],
			skip: []
		};
		try {
			old = {
				...old,
				...JSON.parse(await readFile(file, "utf8"))
			};
		} catch {}
		if (Date.now() - old.at < LIST_TTL_MS) return old.games;
		const platform = platformOf(player.region);
		const ids = [];
		let listed = true;
		for (let offset = 0; offset < MAX_GAMES; offset += PAGE) {
			const q = new URLSearchParams({
				puu_id: player.id,
				platform_id: platform,
				offset: String(offset),
				count: String(PAGE),
				queue_type: "ALL",
				champion_id: championKey,
				only_list: "1",
				last_updated_at: String(Math.floor(Date.now() / 1e3))
			});
			const page = await this.json(`${BASE$1}/matches?${q}`);
			if (!page) listed = false;
			const rows = page?.match_id_list ?? [];
			ids.push(...rows.filter((x) => Date.now() - x.match_creation_time * 1e3 < MAX_AGE_MS).map((x) => x.match_id));
			if (rows.length < PAGE) break;
		}
		if (!ids.length) return old.games;
		const known = new Map(old.games.map((g) => [g.id, g]));
		const skip = new Set(old.skip);
		let failed = false;
		const out = (await Promise.all([...new Set(ids)].map(async (id) => {
			if (known.has(id)) return known.get(id);
			if (skip.has(id)) return null;
			const raw = await this.json(`${BASE$1}/match-cached?${new URLSearchParams({
				match_id: id,
				platform_id: platform
			})}`);
			if (!raw) {
				failed = true;
				return null;
			}
			const g = parseMonoGame(raw, player.id, championKey);
			if (!g) skip.add(id);
			return g;
		}))).filter((g) => g !== null);
		const at = listed && !failed ? Date.now() : 0;
		await mkdir(this.cacheDir, { recursive: true }).catch(() => void 0);
		await writeFile(`${file}.tmp`, JSON.stringify({
			at,
			games: out,
			skip: [...skip].filter((id) => ids.includes(id))
		}), "utf8").then(() => rename(`${file}.tmp`, file)).catch(() => void 0);
		return out;
	}
	async json(url) {
		if (this.running >= MAX_CONCURRENT) await new Promise((r) => this.queue.push(r));
		this.running++;
		try {
			const res = await this.fetcher(url);
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const out = await res.json();
			this.lastError = null;
			return out;
		} catch (e) {
			this.lastError = `DeepLoL: ${e.message}`;
			return null;
		} finally {
			this.running--;
			this.queue.shift()?.();
		}
	}
};
// electron/services/updater.ts
/**
* Atualização automática: baixa a pasta out/ da versão nova (só JavaScript,
* HTML e imagens do app, nunca um .exe) do branch "release" do GitHub,
* confere o hash de cada arquivo e deixa pronta em userData/updates/<versão>.
* O launcher.cjs abre essa versão na próxima vez que o app iniciar.
*/
var REPO = "GuiAlvrenga/lol-draft-companion";
var BASE = process.env.UPDATE_BASE_URL ?? `https://raw.githubusercontent.com/${REPO}/release`;
var CHECK_EVERY_MS = 216e5;
/** Depois de uma falha (rede, cache do GitHub), tenta de novo bem antes das 6 h. */
var RETRY_AFTER_MS = 6e5;
function isNewer(a, b) {
	const pa = a.split(".").map(Number);
	const pb = b.split(".").map(Number);
	for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
	return false;
}
var Updater = class {
	userData;
	currentVersion;
	fetcher;
	onStatus;
	log;
	status;
	timer = null;
	busy = false;
	retry = null;
	constructor(userData, currentVersion, fetcher, onStatus, log = () => {}) {
		this.userData = userData;
		this.currentVersion = currentVersion;
		this.fetcher = fetcher;
		this.onStatus = onStatus;
		this.log = log;
		this.status = {
			current: currentVersion,
			latest: null,
			state: "idle",
			progress: 0,
			error: null,
			notes: null
		};
	}
	getStatus() {
		return this.status;
	}
	start() {
		this.check();
		this.timer = setInterval(() => void this.check(), CHECK_EVERY_MS);
	}
	stop() {
		if (this.timer) clearInterval(this.timer);
		if (this.retry) clearTimeout(this.retry);
	}
	/**
	* Endereço fixo no commit atual do branch release. O cache do GitHub pode
	* servir o manifesto antigo com arquivos novos por alguns minutos depois de
	* uma publicação; preso a um commit, manifesto e arquivos sempre batem.
	*/
	async pinnedBase() {
		if (process.env.UPDATE_BASE_URL) return BASE;
		try {
			const res = await this.fetcher(`https://api.github.com/repos/${REPO}/commits/release`);
			if (!res.ok) return BASE;
			const sha = (await res.json()).sha;
			return sha && /^[0-9a-f]{40}$/.test(sha) ? `https://raw.githubusercontent.com/${REPO}/${sha}` : BASE;
		} catch {
			return BASE;
		}
	}
	set(patch) {
		this.status = {
			...this.status,
			...patch
		};
		this.onStatus(this.status);
	}
	/** Procura versão nova e, se houver, já baixa em segundo plano. */
	async check() {
		if (this.busy || this.status.state === "ready") return this.status;
		this.busy = true;
		this.set({
			state: "checking",
			error: null
		});
		try {
			const base = await this.pinnedBase();
			const res = await this.fetcher(`${base}/out/version.json?t=${Date.now()}`);
			if (res.status === 404) throw new Error("Nenhuma versão publicada ainda (ou o repositório está privado).");
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const manifest = await res.json();
			if (!manifest?.version || !Array.isArray(manifest.files)) throw new Error("Manifesto inválido");
			if (!isNewer(manifest.version, this.currentVersion)) {
				this.set({
					state: "upToDate",
					latest: manifest.version
				});
				return this.status;
			}
			this.set({
				state: "downloading",
				latest: manifest.version,
				progress: 0
			});
			await this.download(manifest, base);
			this.set({
				state: "ready",
				progress: 1
			});
			this.log(`atualização ${manifest.version} baixada`);
		} catch (e) {
			this.set({
				state: "error",
				error: e.message
			});
			this.log(`falha na atualização: ${e.message}`);
			if (this.timer && !this.retry) this.retry = setTimeout(() => {
				this.retry = null;
				this.check();
			}, RETRY_AFTER_MS);
		} finally {
			this.busy = false;
		}
		return this.status;
	}
	async download(m, base) {
		if (!/^\d+\.\d+\.\d+$/.test(m.version)) throw new Error("Versão inválida");
		const root = join(this.userData, "updates");
		const tmp = join(root, `${m.version}.tmp`);
		const final = join(root, m.version);
		await rm(tmp, {
			recursive: true,
			force: true
		});
		let done = 0;
		const total = m.files.reduce((a, f) => a + f.size, 0) || 1;
		for (const f of m.files) {
			if (f.path.includes("..") || f.path.startsWith("/") || /^[a-z]:/i.test(f.path)) throw new Error(`Caminho inválido: ${f.path}`);
			const res = await this.fetcher(`${base}/out/${f.path.split("/").map(encodeURIComponent).join("/")}?v=${m.version}`);
			if (!res.ok) throw new Error(`HTTP ${res.status} em ${f.path}`);
			const body = Buffer.from(await res.arrayBuffer());
			if (createHash("sha256").update(body).digest("hex") !== f.sha256) throw new Error(`Arquivo corrompido: ${f.path}`);
			const dest = join(tmp, ...f.path.split("/"));
			await mkdir(dirname(dest), { recursive: true });
			await writeFile(dest, body);
			done += f.size;
			this.set({ progress: Math.min(.99, done / total) });
		}
		await writeFile(join(tmp, "version.json"), JSON.stringify(m));
		await writeFile(join(tmp, "package.json"), JSON.stringify({ type: "module" }));
		await rm(final, {
			recursive: true,
			force: true
		});
		await rename(tmp, final);
		await writeFile(join(root, "current.json"), JSON.stringify({ version: m.version }));
		for (const name of await readdir(root).catch(() => [])) {
			if (name === "current.json" || name === m.version || name === this.currentVersion) continue;
			await rm(join(root, name), {
				recursive: true,
				force: true
			}).catch(() => void 0);
		}
	}
};
/** Versão do bundle que está rodando (out/version.json ao lado do main). */
async function runningVersion(mainDir, fallback) {
	try {
		return JSON.parse(await readFile(join(mainDir, "..", "version.json"), "utf8")).version ?? fallback;
	} catch {
		return fallback;
	}
}
// electron/services/winSystem.ts
/**
* Modo administrador no Windows, sem instalador e sem .exe novo.
*
* Por que: com o jogo em foco, o LoL não deixa chegar o atalho global (Ctrl+X)
* de um app comum. Rodando como administrador, o atalho volta a funcionar.
*
* Como: duas tarefas do Agendador de Tarefas do Windows, criadas uma vez (o
* Windows pede permissão nessa hora). Elas abrem o mesmo Electron de sempre,
* já como administrador e sem pedir permissão de novo:
*  - "LoL Draft Companion": aberta pelo próprio app quando você usa o atalho
*    normal (o app percebe que não está como administrador e se reabre por ela);
*  - "LoL Draft Companion (Windows)": abre escondido quando você entra no
*    Windows, e o app aparece quando o LoL abrir.
*/
var TASK_APP = "LoL Draft Companion";
var TASK_LOGIN = "LoL Draft Companion (Windows)";
/** Argumento que marca "aberto pela tarefa": nunca se reabre de novo (evita laço). */
var FROM_TASK_ARG = "--from-task";
var HIDDEN_ARG = "--hidden";
var defaultExec = (file, args, env) => new Promise((resolve) => {
	execFile(file, args, {
		windowsHide: true,
		timeout: 12e4,
		env: env ? {
			...process.env,
			...env
		} : process.env
	}, (err, stdout) => {
		resolve({
			code: err ? typeof err.code === "number" ? Number(err.code) : 1 : 0,
			stdout: String(stdout ?? "")
		});
	});
});
function xmlEscape(s) {
	return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
/** Argumento de linha de comando do Windows com aspas quando precisa. */
function quoteArg(s) {
	return /[\s"]/.test(s) ? `"${s.replace(/"/g, "\\\"")}"` : s;
}
/** XML da tarefa (formato do Agendador de Tarefas, versão 1.2). */
function taskXml(t) {
	const args = [
		quoteArg(t.appPath),
		FROM_TASK_ARG,
		...t.atLogon ? [HIDDEN_ARG] : []
	].join(" ");
	const triggers = t.atLogon ? `<Triggers><LogonTrigger><Enabled>true</Enabled><UserId>${xmlEscape(t.user)}</UserId><Delay>PT15S</Delay></LogonTrigger></Triggers>` : "<Triggers />";
	return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>${t.atLogon ? "Abre o LoL Draft Companion escondido ao entrar no Windows; ele aparece quando o LoL abrir." : "Abre o LoL Draft Companion como administrador (necessário para o atalho do overlay funcionar dentro do jogo)."}</Description>
  </RegistrationInfo>
  ${triggers}
  <Principals>
    <Principal id="Author">
      <UserId>${xmlEscape(t.user)}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>false</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>4</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xmlEscape(t.execPath)}</Command>
      <Arguments>${xmlEscape(args)}</Arguments>
      <WorkingDirectory>${xmlEscape(t.appPath)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
}
/** O schtasks lê o XML em UTF-16 (com BOM); assim acentos no caminho não quebram. */
function utf16(s) {
	return Buffer.concat([Buffer.from([255, 254]), Buffer.from(s, "utf16le")]);
}
/** Script que cria as duas tarefas. Só ASCII: o caminho vem de %~dp0. */
var INSTALL_CMD = [
	"@echo off",
	`schtasks /Create /TN "${TASK_APP}" /XML "%~dp0app.xml" /F > "%~dp0install.log" 2>&1 || exit /b 11`,
	`schtasks /Create /TN "${TASK_LOGIN}" /XML "%~dp0login.xml" /F >> "%~dp0install.log" 2>&1 || exit /b 12`,
	"exit /b 0",
	""
].join("\r\n");
/**
* Abre o script como administrador. O caminho vai por variável de ambiente
* para não ter problema de aspas. Recusar a permissão faz o Start-Process falhar.
*/
var ELEVATE_PS = "$ErrorActionPreference = 'Stop'; try { $p = Start-Process -FilePath $env:ComSpec -ArgumentList '/c', ('\"' + $env:DC_INSTALL_CMD + '\"') -Verb RunAs -WindowStyle Hidden -Wait -PassThru } catch { exit 1 }; if ($null -eq $p) { exit 1 }; exit $p.ExitCode";
var WinSystem = class {
	execPath;
	appPath;
	exec;
	platform;
	dir;
	elevatedCache = null;
	constructor(userData, execPath, appPath, exec = defaultExec, platform = process.platform) {
		this.execPath = execPath;
		this.appPath = appPath;
		this.exec = exec;
		this.platform = platform;
		this.dir = join(userData, "tasks");
	}
	get windows() {
		return this.platform === "win32";
	}
	/** Processo com integridade Alta (administrador) ou de Sistema. */
	async isElevated() {
		if (!this.windows) return false;
		if (this.elevatedCache !== null) return this.elevatedCache;
		const r = await this.exec("whoami", ["/groups"]);
		this.elevatedCache = r.code === 0 && /S-1-16-(12288|16384)/.test(r.stdout);
		return this.elevatedCache;
	}
	/** As tarefas existem e apontam para esta pasta e este Electron. */
	async taskInstalled() {
		if (!this.windows) return false;
		try {
			const info = JSON.parse(await readFile(join(this.dir, "installed.json"), "utf8"));
			if (info.execPath !== this.execPath || info.appPath !== this.appPath) return false;
		} catch {
			return false;
		}
		return (await this.exec("schtasks", [
			"/Query",
			"/TN",
			TASK_APP
		])).code === 0;
	}
	/** Cria as tarefas; o Windows mostra o pedido de permissão. */
	async install() {
		if (!this.windows) return {
			ok: false,
			error: "Só no Windows."
		};
		await mkdir(this.dir, { recursive: true });
		const user = [process.env.USERDOMAIN, process.env.USERNAME].filter(Boolean).join("\\");
		if (!user) return {
			ok: false,
			error: "Não consegui descobrir o usuário do Windows."
		};
		const base = {
			user,
			execPath: this.execPath,
			appPath: this.appPath
		};
		await writeFile(join(this.dir, "app.xml"), utf16(taskXml({
			...base,
			atLogon: false
		})));
		await writeFile(join(this.dir, "login.xml"), utf16(taskXml({
			...base,
			atLogon: true
		})));
		const cmd = join(this.dir, "install.cmd");
		await writeFile(cmd, INSTALL_CMD);
		const r = await this.exec("powershell.exe", [
			"-NoProfile",
			"-NonInteractive",
			"-ExecutionPolicy",
			"Bypass",
			"-WindowStyle",
			"Hidden",
			"-Command",
			ELEVATE_PS
		], { DC_INSTALL_CMD: cmd });
		if (r.code !== 0) {
			let detail = "";
			try {
				detail = (await readFile(join(this.dir, "install.log"), "utf8")).trim().split(/\r?\n/).pop() ?? "";
			} catch {}
			return {
				ok: false,
				error: r.code === 1 && !detail ? "O Windows não deu a permissão (você clicou em Não?)." : `Não consegui criar as tarefas (código ${r.code}). ${detail}`.trim()
			};
		}
		await writeFile(join(this.dir, "installed.json"), JSON.stringify({
			execPath: this.execPath,
			appPath: this.appPath,
			at: Date.now()
		}));
		return {
			ok: true,
			error: null
		};
	}
	/** Abre o app pela tarefa (como administrador). */
	async runTask() {
		return (await this.exec("schtasks", [
			"/Run",
			"/TN",
			TASK_APP
		])).code === 0;
	}
	/** Para testes e diagnóstico. */
	hasInstallMarker() {
		return existsSync(join(this.dir, "installed.json"));
	}
};
// electron/main.ts
protocol.registerSchemesAsPrivileged([{
	scheme: "dd",
	privileges: {
		standard: true,
		secure: true,
		supportFetchAPI: true
	}
}]);
var mainWindow = null;
var store;
var lcu;
var dataDragon;
var matchupStats;
var draft;
var builds;
var overlay;
var overlayWindow;
var lastChampionCount = 0;
var lastShortcut = "";
var updater;
var win;
var matchDetails;
var replay;
var patchChanges;
var tray = null;
var quitting = false;
var trayHintShown = false;
var systemStatus = {
	windows: process.platform === "win32",
	elevated: false,
	taskInstalled: false,
	busy: false,
	error: null
};
/** Última Seleção de Campeões de verdade (não a simulação): alimenta o overlay da tela de carregamento. */
var lastDraft = null;
var lastPhase = null;
var lcuWasConnected = false;
/** Aberto escondido (ao entrar no Windows): só aparece quando o LoL abrir. */
var startHidden = process.argv.includes(HIDDEN_ARG);
/** Aberto pela tarefa do Windows (já como administrador): nunca se reabre de novo. */
var fromTask = process.argv.includes(FROM_TASK_ARG);
var isDev = Boolean(process.env.ELECTRON_RENDERER_URL);
/** Fases do cliente em que a partida já começou (inclui a tela de carregamento). */
var GAME_PHASES = /* @__PURE__ */ new Set([
	"GameStart",
	"InProgress",
	"Reconnect"
]);
/** Fila, Seleção e partida: hora em que o app não abre replay. */
var REPLAY_BUSY = /* @__PURE__ */ new Set([
	"Matchmaking",
	"ReadyCheck",
	"ChampSelect",
	...GAME_PHASES
]);
var gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
	if (process.platform === "win32" && !fromTask && !isDev && !startHidden) try {
		spawn("schtasks", [
			"/Run",
			"/TN",
			TASK_APP
		], {
			detached: true,
			stdio: "ignore",
			windowsHide: true
		}).unref();
	} catch {}
	app.quit();
}
app.on("second-instance", (_e, argv) => {
	if (!argv.includes("--hidden")) showMain();
});
function showMain() {
	if (!mainWindow) {
		createMainWindow(true);
		return;
	}
	if (mainWindow.isMinimized()) mainWindow.restore();
	mainWindow.show();
	mainWindow.focus();
}
function setSystem(patch) {
	systemStatus = {
		...systemStatus,
		...patch
	};
	send("system:status", systemStatus);
}
/** Ícone perto do relógio: o app continua rodando com a janela fechada e aparece quando o LoL abre. */
function createTray() {
	if (tray) return;
	try {
		tray = new Tray(nativeImage.createFromDataURL(TRAY_ICON_PNG));
	} catch {
		tray = null;
		return;
	}
	tray.setToolTip("LoL Draft Companion");
	tray.setContextMenu(Menu.buildFromTemplate([
		{
			label: "Abrir LoL Draft Companion",
			click: () => showMain()
		},
		{ type: "separator" },
		{
			label: "Sair",
			click: () => {
				quitting = true;
				app.quit();
			}
		}
	]));
	tray.on("click", () => showMain());
}
/**
* Sem as tarefas do Windows, "abrir com o Windows" usa a entrada comum de
* inicialização (sem administrador). Com as tarefas, quem abre é a tarefa.
*/
function syncLoginItem() {
	if (!win.windows || isDev) return;
	const want = store.settings.startWithWindows && !systemStatus.taskInstalled;
	try {
		app.setLoginItemSettings({
			openAtLogin: want,
			path: process.execPath,
			args: [app.getAppPath(), HIDDEN_ARG],
			name: "LoL Draft Companion"
		});
	} catch (e) {
		log(`inicialização com o Windows: ${e.message}`);
	}
}
/** Reabre o app pela tarefa (como administrador) e encerra esta cópia. */
async function relaunchElevated() {
	globalShortcut.unregisterAll();
	app.releaseSingleInstanceLock();
	if (await win.runTask()) {
		log("reabrindo como administrador pela tarefa do Windows");
		quitting = true;
		setTimeout(() => {
			tray?.destroy();
			app.exit(0);
		}, 300);
		return true;
	}
	app.requestSingleInstanceLock();
	log("não consegui abrir pela tarefa do Windows");
	return false;
}
function onPhase(phase) {
	if (phase === lastPhase) return;
	const prev = lastPhase;
	lastPhase = phase;
	log(`fase do cliente: ${prev ?? "-"} -> ${phase ?? "-"}`);
	if (phase === "ChampSelect" || phase === "Lobby" || phase === "Matchmaking" || phase === "ReadyCheck") lcu.getGameMapId().then((map) => {
		const mode = modeFromMap(map);
		if (!mode) return;
		draft?.setMode(mode);
		builds.setMode(mode);
	});
	if (phase && GAME_PHASES.has(phase) && !(prev && GAME_PHASES.has(prev))) snapshotRank();
	if (phase && GAME_PHASES.has(phase)) {
		const draftNow = lastDraft;
		lcu.getGameMapId().then((map) => {
			const mode = modeFromMap(map);
			if (!mode) return;
			builds.setMode(mode);
			if (lastPhase && GAME_PHASES.has(lastPhase)) overlay.setLoading(loadingGameData(draftNow, dataDragon.getChampions(), map ?? 11));
		});
	} else if (prev && GAME_PHASES.has(prev)) {
		overlay.setLoading(null);
		lastDraft = null;
	}
}
/** Elo antes da partida ranqueada (para calcular o PDL ganho/perdido no fim). */
var rankBefore = null;
async function snapshotRank() {
	rankBefore = null;
	const queueId = await lcu.getQueueId().catch(() => null);
	const queue = queueId === 420 ? "SOLO" : queueId === 440 ? "FLEX" : null;
	if (!queue) return;
	const before = (await lcu.getRanked().catch(() => null))?.[queue];
	if (before) {
		rankBefore = {
			queue,
			before,
			account: currentAccount
		};
		log(`elo antes da partida: ${queue} ${before.tier} ${before.division} ${before.lp} PDL`);
	}
}
/** Página do campeão no Hub: junta o seu histórico com os dados do elo. */
async function championLanes() {
	const lists = await Promise.all(LANES.map((l) => matchupStats.laneList(l.id).catch(() => null)));
	return Object.fromEntries(LANES.map((l, i) => [l.id, lists[i]]));
}
async function championPage(key, wanted) {
	const champs = await dataDragon.getChampions();
	const champ = champs.find((c) => c.key === key);
	if (!champ) return null;
	const data = store.get();
	const matches = mergeMatches(data.history, data.imported);
	const entry = data.pool.find((e) => e.championKey === key);
	const lists = await championLanes();
	const eloLanes = championIndex(lists)[key]?.lanes.map((l) => l.lane) ?? [];
	const lane = wanted ?? entry?.lanes[0] ?? mainLane(matches, key) ?? eloLanes[0] ?? null;
	const slug = lolalyticsSlug(champ.id);
	const [overview, counters, team, sd] = await Promise.all([
		lane ? matchupStats.overview(slug, lane).catch(() => null) : null,
		lane ? matchupStats.counters(slug, lane, lane).catch(() => null) : null,
		lane ? matchupStats.team(slug, lane).catch(() => null) : null,
		dataDragon.getStatic()
	]);
	return buildChampionPage({
		championKey: key,
		championId: champ.id,
		lane,
		poolLanes: entry?.lanes ?? [],
		eloLanes,
		adcKeys: lane === "BOTTOM" ? adcKeys(lists.BOTTOM, champs) : void 0,
		matches,
		overview,
		counters,
		team,
		sd,
		csTarget: data.settings.csTarget,
		stackOverrides: data.settings.stackTargets,
		names: Object.fromEntries(champs.map((c) => [c.key, c.name]))
	});
}
var importing = false;
var importAgain = false;
/** Conta que está no cliente (continua valendo se o cliente fechar durante a partida). */
var currentAccount = null;
var importedFor = null;
/** Lê do cliente as suas partidas antigas, para o ban e o alerta já funcionarem sem esperar jogos novos. */
async function importHistory() {
	if (importing) {
		importAgain = true;
		return;
	}
	importing = true;
	try {
		const dist = await matchupStats.laneDistribution();
		const account = await lcu.getAccountId();
		const games = await lcu.getRecentGames();
		if (await lcu.getAccountId() !== account) return;
		if (account) store.tagAccount(games.map((g) => g.gameId), account);
		const { imported, importSince } = store.get();
		const recs = await importMatches({
			list: async () => games,
			detail: (id) => lcu.getGameDetail(id),
			dist,
			known: new Set(imported.filter((r) => r.vision !== void 0).map((r) => r.gameId ?? 0)),
			since: importSince
		});
		store.addImported(account ? recs.map((r) => ({
			...r,
			account
		})) : recs);
		if (recs.length) log(`${recs.length} partidas antigas lidas do cliente`);
	} catch (e) {
		log(`histórico do cliente: ${e.message}`);
	} finally {
		importing = false;
		if (importAgain) {
			importAgain = false;
			importHistory();
		}
	}
}
/** O cliente leva um tempo para ter a partida que acabou: tenta em 20 s, 1 min e 3 min. */
function importAfterMatch(at) {
	const have = () => store.get().imported.some((r) => Math.abs(r.at - at) < 6e5);
	for (const ms of [
		2e4,
		6e4,
		18e4
	]) setTimeout(() => void (!have() && importHistory()), ms);
}
/** Itens que você usa: os das últimas 30 partidas e os das builds favoritas. */
function myItems() {
	const { history, imported, favorites } = store.get();
	const played = mergeMatches(history, imported).slice(0, 30).flatMap((m) => m.items ?? []);
	const favs = Object.values(favorites).flatMap((f) => [...f.build.coreItems ?? [], ...f.build.boots ? [f.build.boots].flat() : []]);
	return [.../* @__PURE__ */ new Set([...played, ...favs])].filter((id) => Number.isInteger(id) && id > 0);
}
async function patchReport() {
	const version = dataDragon.getStatus().version;
	if (!version) return null;
	const pool = new Set(store.get().pool.map((e) => e.championKey));
	return patchChanges.report(version, dataDragon.getChampions().filter((c) => pool.has(c.key)), myItems()).catch((e) => {
		log(`mudanças do patch: ${e.message}`);
		return null;
	});
}
/** Depois da partida o PDL demora um pouco para atualizar: confere a cada 10 s por até 3 min. */
function trackLp(at, snap) {
	let tries = 0;
	const check = async () => {
		tries++;
		if (snap.account && await lcu.getAccountId() !== snap.account) {
			if (tries < 18) setTimeout(() => void check(), 1e4);
			return;
		}
		const now = (await lcu.getRanked().catch(() => null))?.[snap.queue];
		const changed = now && (now.games !== snap.before.games || now.lp !== snap.before.lp || now.tier !== snap.before.tier || now.division !== snap.before.division);
		if (now && changed) {
			const after = {
				tier: now.tier,
				division: now.division,
				lp: now.lp
			};
			const before = {
				tier: snap.before.tier,
				division: snap.before.division,
				lp: snap.before.lp
			};
			const delta = lpDelta(before, after);
			store.updateHistory(at, { lp: {
				queue: snap.queue,
				before,
				after,
				delta
			} });
			log(`PDL depois da partida: ${delta ?? "?"} (${after.tier} ${after.division} ${after.lp})`);
			return;
		}
		if (tries < 18) setTimeout(() => void check(), 1e4);
	};
	setTimeout(() => void check(), 5e3);
}
/** Log simples em %APPDATA%/LoL Draft Companion/overlay.log para diagnosticar o overlay. */
function log(msg) {
	try {
		const file = join(app.getPath("userData"), "overlay.log");
		try {
			if (statSync(file).size > 524288) writeFileSync(file, "");
		} catch {}
		appendFileSync(file, `${(/* @__PURE__ */ new Date()).toISOString()} ${msg}\n`);
	} catch {}
}
var inGameNow = false;
function gameStatus() {
	return {
		inGame: inGameNow,
		shortcut: store.settings.overlayShortcut,
		shortcutOk: overlayWindow.shortcutOk,
		mode: overlayWindow.getMode()
	};
}
function sendOverlay(s) {
	send("overlay:state", s ? {
		...s,
		compact: overlayWindow.getMode() === "compact"
	} : null);
}
function send(channel, payload) {
	for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, payload);
}
function createMainWindow(showOnReady = true) {
	mainWindow = new BrowserWindow({
		icon: nativeImage.createFromDataURL(APP_ICON_PNG),
		width: 1360,
		height: 840,
		minWidth: 1100,
		minHeight: 680,
		frame: false,
		backgroundColor: "#121417",
		title: "LoL Draft Companion",
		show: false,
		webPreferences: {
			preload: join(import.meta.dirname, "../preload/preload.cjs"),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false
		}
	});
	mainWindow.once("ready-to-show", () => {
		if (showOnReady) mainWindow?.show();
	});
	mainWindow.on("close", (e) => {
		if (quitting || !tray || !store.settings.closeToTray) return;
		e.preventDefault();
		mainWindow?.hide();
		if (!trayHintShown && process.platform === "win32") {
			trayHintShown = true;
			tray.displayBalloon({
				title: "LoL Draft Companion continua aberto",
				content: "Ele fica aqui perto do relógio e aparece quando o LoL abrir. Para fechar de vez: botão direito no ícone, Sair.",
				iconType: "info"
			});
		}
	});
	mainWindow.on("closed", () => {
		mainWindow = null;
		app.quit();
	});
	mainWindow.webContents.setWindowOpenHandler(({ url }) => {
		if (url.startsWith("https://")) shell.openExternal(url);
		return { action: "deny" };
	});
	mainWindow.webContents.on("will-navigate", (e, url) => {
		if (!url.startsWith(process.env.ELECTRON_RENDERER_URL ?? "file://")) e.preventDefault();
	});
	if (process.env.ELECTRON_RENDERER_URL) mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
	else mainWindow.loadFile(join(import.meta.dirname, "../renderer/index.html"));
}
function registerIpc() {
	ipcMain.on("window:minimize", (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
	ipcMain.on("window:toggleMaximize", (e) => {
		const w = BrowserWindow.fromWebContents(e.sender);
		if (w) w.isMaximized() ? w.unmaximize() : w.maximize();
	});
	ipcMain.on("window:close", (e) => BrowserWindow.fromWebContents(e.sender)?.close());
	ipcMain.handle("store:get", () => store.get());
	ipcMain.handle("store:setPool", (_e, pool) => store.setPool(pool));
	ipcMain.handle("store:setSettings", (_e, patch) => store.setSettings(patch));
	ipcMain.handle("store:setNote", (_e, key, text) => store.setNote(String(key), String(text)));
	ipcMain.handle("lcu:getStatus", () => lcu.getStatus());
	ipcMain.handle("draft:getState", () => draft.getState());
	ipcMain.handle("draft:setEnemyLane", (_e, cellId, lane) => draft.setEnemyLane(Number(cellId), lane));
	ipcMain.handle("draft:startDemo", () => draft.startDemo());
	ipcMain.handle("draft:stopDemo", () => draft.stopDemo());
	ipcMain.handle("stats:getPoolReference", () => draft.poolReference());
	ipcMain.handle("builds:get", () => builds.getBuilds());
	ipcMain.handle("builds:getSelected", () => builds.getSelected());
	ipcMain.handle("builds:select", (_e, index) => builds.selectPlayer(Number(index)));
	ipcMain.handle("builds:chooseRune", (_e, index, keystone) => builds.chooseRune(Number(index), Number(keystone)));
	ipcMain.handle("builds:import", () => builds.importSelected({ itemSet: true }));
	ipcMain.handle("builds:toggleFavorite", (_e, index) => {
		const p = builds.favoritePayload(Number(index));
		if (p) store.setFavorite(p.championKey, p.fav);
	});
	ipcMain.handle("builds:chooseStyle", async (_e, id, remember) => {
		const key = builds.getBuilds()?.championKey;
		if (!key) return;
		store.setStyle(key, remember ? id : null);
		await builds.chooseStyle(id);
	});
	ipcMain.handle("overlay:toggleSwap", (_e, itemId) => overlay.toggleSwap(Number(itemId)));
	ipcMain.handle("store:setGoal", (_e, goal) => store.setGoal(goal));
	ipcMain.handle("match:getDetail", (_e, r) => matchDetails.get(Number(r?.gameId), {
		championKey: String(r?.championKey),
		enemyKey: r?.enemyKey ? String(r.enemyKey) : null,
		win: r?.win ?? null
	}));
	ipcMain.handle("match:openReplay", (_e, gameId, second) => replay.open(Number(gameId), Number(second) || 0));
	ipcMain.handle("match:replayApiEnabled", () => replay.isEnabled());
	ipcMain.handle("match:enableReplayApi", () => replay.enable());
	ipcMain.handle("data:getPatchReport", () => patchReport());
	ipcMain.handle("store:setMainAccount", (_e, id) => store.setMainAccount(String(id)));
	ipcMain.handle("store:clearHistory", () => store.clearHistory());
	ipcMain.handle("store:setChampionNote", (_e, key, text) => store.setChampionNote(String(key), String(text ?? "")));
	ipcMain.handle("store:setMatchStacks", (_e, at, stacks) => store.setMatchStacks(Number(at), stacks === null ? null : Number(stacks)));
	ipcMain.handle("champ:importFavorite", (_e, key) => builds.importFavorite(String(key)));
	ipcMain.handle("champ:getIndex", async () => championIndex(await championLanes()));
	ipcMain.handle("champ:getPage", (_e, key, lane) => championPage(String(key), lane ?? null));
	ipcMain.handle("system:getStatus", () => systemStatus);
	ipcMain.handle("system:enableAdmin", async () => {
		if (systemStatus.busy) return systemStatus;
		setSystem({
			busy: true,
			error: null
		});
		const r = await win.install();
		log(r.ok ? "tarefas do Windows criadas" : `falha ao criar as tarefas: ${r.error}`);
		setSystem({
			busy: false,
			error: r.error,
			taskInstalled: r.ok || systemStatus.taskInstalled
		});
		if (r.ok) {
			syncLoginItem();
			if (!systemStatus.elevated && !await relaunchElevated()) setSystem({ error: "As tarefas foram criadas, mas não consegui reabrir o app. Feche e abra pelo atalho." });
		}
		return systemStatus;
	});
	ipcMain.handle("updates:getStatus", () => updater.getStatus());
	ipcMain.handle("updates:check", () => updater.check());
	ipcMain.handle("updates:restart", () => {
		quitting = true;
		tray?.destroy();
		app.relaunch();
		app.exit(0);
	});
	ipcMain.handle("overlay:zoom", (_e, delta) => {
		const next = Math.round((store.settings.overlayScale + (Number(delta) > 0 ? .1 : -.1)) * 10) / 10;
		store.setSettings({ overlayScale: next });
	});
	ipcMain.handle("overlay:saveProfile", () => {
		const key = overlay.getState()?.myChampionKey;
		if (!key) return;
		const s = store.settings;
		store.setProfile(key, {
			blocks: s.overlayBlocks,
			positions: s.overlayPositions,
			savedAt: Date.now()
		});
	});
	ipcMain.handle("overlay:removeProfile", (_e, key) => store.setProfile(String(key), null));
	ipcMain.handle("overlay:getState", () => {
		const s = overlay.getState();
		return s ? {
			...s,
			compact: overlayWindow.getMode() === "compact"
		} : null;
	});
	ipcMain.handle("overlay:setCompact", (_e, compact) => overlayWindow.setMode(compact ? "compact" : "full"));
	ipcMain.handle("overlay:cyclePlayer", (_e, delta) => overlay.cyclePlayer(Number(delta) < 0 ? -1 : 1));
	ipcMain.handle("overlay:hide", () => overlayWindow.toggle());
	ipcMain.handle("overlay:toggle", () => overlayWindow.toggle());
	ipcMain.handle("game:getStatus", () => gameStatus());
	ipcMain.on("overlay:interactive", (_e, v) => overlayWindow.setInteractive(Boolean(v)));
	ipcMain.on("overlay:dragStart", () => overlayWindow.dragStart());
	ipcMain.on("overlay:dragEnd", () => overlayWindow.dragEnd());
	ipcMain.on("overlay:editing", (_e, v) => overlayWindow.setEditing(Boolean(v)));
	ipcMain.handle("overlay:saveNote", (_e, text) => {
		const s = overlay.getState();
		if (s?.myChampionKey && s.enemyKey) return store.setNote(`${s.myChampionKey}:${s.enemyKey}`, String(text));
	});
	ipcMain.handle("data:getStatus", () => dataDragon.getStatus());
	ipcMain.handle("data:getChampions", () => dataDragon.getChampions());
	ipcMain.handle("data:getStatic", async () => {
		const sd = await dataDragon.getStatic();
		if (!sd) return null;
		const enemies = (overlay.getState()?.threats ?? []).map((t) => t.championKey);
		const keys = new Set([
			builds.getBuilds()?.championKey,
			overlay.getState()?.myChampionKey,
			...enemies
		].filter(Boolean));
		const champs = dataDragon.getChampions();
		sd.passives ??= {};
		const passives = sd.passives;
		await Promise.all([...keys].map(async (key) => {
			const c = champs.find((x) => x.key === key);
			if (!c) return;
			sd.abilities[key] = await dataDragon.abilities(c.id);
			const p = await dataDragon.passive(c.id);
			if (p) passives[key] = p;
		}));
		return sd;
	});
	ipcMain.handle("data:refresh", async () => {
		matchupStats.clearMemory();
		const s = await dataDragon.sync(true);
		draft?.refresh();
		return s;
	});
}
app.whenReady().then(async () => {
	if (!gotLock) return;
	const userData = app.getPath("userData");
	app.setAppUserModelId("local.gui.lol-draft-companion");
	win = new WinSystem(userData, process.execPath, app.getAppPath());
	if (win.windows && !isDev) {
		const [elevated, taskInstalled] = await Promise.all([win.isElevated(), win.taskInstalled()]);
		systemStatus = {
			...systemStatus,
			elevated,
			taskInstalled
		};
		log(`início: administrador=${elevated ? "sim" : "não"} tarefas=${taskInstalled ? "sim" : "não"} escondido=${startHidden ? "sim" : "não"} pela-tarefa=${fromTask ? "sim" : "não"}`);
		if (!elevated && taskInstalled && !fromTask && await relaunchElevated()) return;
	}
	updater = new Updater(userData, await runningVersion(import.meta.dirname, app.getVersion()), (url) => net.fetch(url, { cache: "no-store" }), (s) => send("updates:status", s), log);
	store = new LocalStore(userData);
	dataDragon = new DataDragon(userData, (url) => net.fetch(url), () => store.settings.dataCacheTtlHours, (s) => {
		send("data:status", s);
		if (s.championCount !== lastChampionCount) {
			lastChampionCount = s.championCount;
			draft?.refresh();
		}
	});
	matchupStats = new MatchupStats(join(userData, "stats"), (url) => net.fetch(url), () => store.settings.statsTier, () => store.settings.dataCacheTtlHours);
	if (startHidden && !store.settings.startWithWindows) {
		quitting = true;
		app.quit();
		return;
	}
	lcu = new LcuClient(() => store.settings, (s) => {
		send("lcu:status", s);
		if (s.connected && !lcuWasConnected && store.settings.showOnLolOpen && !(s.phase && GAME_PHASES.has(s.phase))) showMain();
		if (!s.connected) importedFor = null;
		const me = s.connected ? s.summoner : null;
		if (me && importedFor !== (me.puuid ?? me.gameName)) {
			importedFor = me.puuid ?? me.gameName;
			importHistory();
		}
		if (me?.puuid) {
			currentAccount = me.puuid;
			store.seeAccount({
				id: me.puuid,
				name: me.gameName,
				tag: me.tagLine,
				icon: me.profileIconId
			});
		}
		lcuWasConnected = s.connected;
		onPhase(s.connected ? s.phase : null);
	}, (session) => draft?.setSession(session), log);
	matchDetails = new MatchDetails(join(userData, "matches"), (id) => lcu.getGameDetail(id), (id) => lcu.getGameTimeline(id), log);
	replay = new ReplayService({
		request: (method, path, body) => lcu.request(method, path, body),
		api: new ReplayApi(),
		installPath: () => store.settings.leagueInstallPath,
		busy: () => inGameNow || lastPhase !== null && REPLAY_BUSY.has(lastPhase),
		onStatus: (s) => send("match:replay", s),
		log
	});
	patchChanges = new PatchChanges(join(userData, "patch"), (url) => net.fetch(url));
	builds = new BuildService(new OtpBuilds(join(userData, "builds"), (url) => net.fetch(url)), lcu, () => dataDragon.getChampions(), () => store.settings, (b) => send("builds:state", b), (key) => store.get().favorites[key] ?? null, () => dataDragon.getStatic(), matchupStats, (key) => store.get().styles[key] ?? null, new MonoGames(join(userData, "monos"), (url) => net.fetch(url)));
	draft = new DraftService(matchupStats, () => dataDragon.getChampions(), () => store.get().pool, (s) => {
		send("draft:state", s);
		builds.onDraft(s);
		if (s?.active && !s.demo && s.myChampionKey) lastDraft = s;
	}, () => mergeMatches(store.get().history, store.get().imported));
	overlayWindow = new OverlayWindow(() => store.settings, (key) => store.get().overlayProfiles[key]?.positions ?? null, (key, mode, pos) => {
		const profile = key ? store.get().overlayProfiles[key] : void 0;
		if (key && profile) store.setProfile(key, {
			...profile,
			positions: {
				...profile.positions,
				[mode]: pos
			}
		});
		else store.setSettings({ overlayPositions: {
			...store.settings.overlayPositions,
			[mode]: pos
		} });
	}, () => {
		sendOverlay(overlay.getState());
		send("game:status", gameStatus());
	}, log, () => overlay.cyclePlayer(1));
	const liveApi = new LiveClientApi();
	overlay = new OverlayService({ allGameData: async () => lastPhase === "WatchInProgress" ? null : liveApi.allGameData() }, matchupStats, builds, () => dataDragon.getChampions(), () => dataDragon.getStatic(), () => store.get().matchupNotes, (s) => {
		if (s) {
			overlayWindow.setChampion(s.myChampionKey);
			overlayWindow.setDead(s.isDead);
			const g = s.champGuide;
			overlayWindow.setGuideExtra(g?.kaisa || g?.stack ? 190 : g?.aphelios?.main ? 140 : 0);
		}
		sendOverlay(s);
	}, (inGame) => {
		inGameNow = inGame;
		overlayWindow.setInGame(inGame);
		send("game:status", gameStatus());
	}, log, {
		itemAlerts: () => store.settings.overlayItemAlerts,
		adaptBuild: () => store.settings.overlayAdaptBuild,
		csTarget: () => store.settings.csTarget,
		hasProfile: (key) => Boolean(store.get().overlayProfiles[key]),
		stackTargets: () => store.settings.stackTargets,
		kaisaReq: async () => {
			const [q, w, e] = await Promise.all([
				dataDragon.spellEffect("Kaisa", 0, 6),
				dataDragon.spellEffect("Kaisa", 1, 2),
				dataDragon.spellEffect("Kaisa", 2, 6)
			]);
			return {
				Q: q,
				W: w,
				E: e
			};
		},
		onMatchEnd: (rec) => {
			const snap = rankBefore;
			rankBefore = null;
			const mine = currentAccount ? {
				...rec,
				account: currentAccount
			} : rec;
			const full = snap ? {
				...mine,
				lp: {
					queue: snap.queue,
					before: {
						tier: snap.before.tier,
						division: snap.before.division,
						lp: snap.before.lp
					},
					after: null,
					delta: null
				}
			} : mine;
			store.addHistory(full);
			send("game:ended", full);
			if (snap) trackLp(full.at, snap);
			importAfterMatch(full.at);
		}
	});
	const shortcutSig = () => [
		store.settings.overlayShortcut,
		store.settings.overlayCycleShortcut,
		store.settings.overlayModeShortcut
	].join("|");
	lastShortcut = shortcutSig();
	store.onChange((data) => {
		send("store:changed", data);
		draft?.refresh();
		builds.reassemble();
		overlayWindow.refreshSettings();
		overlay.refresh();
		syncLoginItem();
		if (shortcutSig() !== lastShortcut) {
			lastShortcut = shortcutSig();
			overlayWindow.updateShortcut();
		}
	});
	protocol.handle("dd", async (req) => {
		const url = new URL(req.url);
		if (url.host !== "cdn") return new Response("not found", { status: 404 });
		const img = await dataDragon.getImage(url.pathname).catch(() => null);
		if (!img) return new Response("not found", { status: 404 });
		return new Response(new Uint8Array(img.body), { headers: {
			"content-type": img.type,
			"cache-control": "max-age=31536000"
		} });
	});
	registerIpc();
	createTray();
	syncLoginItem();
	createMainWindow(!startHidden);
	if (startHidden) log("aberto escondido; esperando o LoL");
	lcu.start();
	overlay.start();
	dataDragon.sync();
	if (!process.env.ELECTRON_RENDERER_URL) updater.start();
	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
	});
});
app.on("before-quit", () => {
	quitting = true;
});
app.on("will-quit", () => {
	tray?.destroy();
	updater?.stop();
	overlay?.stop();
	overlayWindow?.destroy();
});
app.on("window-all-closed", () => {
	lcu?.stop();
	if (process.platform !== "darwin") app.quit();
});
export {};
