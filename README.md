# LoL Draft Companion

App desktop pessoal para League of Legends: Champion Pool em tiers, recomendações de Draft, builds dos Top 1/2/3 Monos e overlay in-game (`Ctrl+X`). Roda 100% local e usa só as APIs locais oficiais do cliente (LCU e Live Client Data). Nada de leitura de memória ou injeção no jogo.

## Estado atual: Fase 1

- Electron + React + TypeScript + Tailwind, com o design system grafite/dourado.
- **Conexão com o cliente do LoL (LCU):** detecta o cliente pelo processo `LeagueClientUx` (porta e token na linha de comando) ou pelo `lockfile` da pasta de instalação, e escuta eventos pelo WebSocket. Reconecta sozinho quando o cliente abre/fecha.
- **Data Dragon com cache por patch:** baixa campeões, itens, runas e feitiços em pt-BR para a pasta de dados do app. Respeita a validade configurada e tem o botão "Atualizar Dados do Patch". Imagens são guardadas em disco na primeira vez que aparecem. Sem internet, usa o cache.
- **Hub:** Champion Pool em Tier 1 (Main), Tier 2 (Conforto) e Tier 3 (Situacional), com filtro por rota, busca de campeão, tags, condições de pick (ex.: `Vs Full AD`) e arrastar-e-soltar entre tiers. O WR pessoal vem das últimas ~100 partidas de Summoner's Rift do histórico do cliente.
- **Configurações:** atalho do overlay (gravado ao pressionar), Modo Compacto, Auto-Accept (com atraso opcional), toggles de runas/Item Set (usados na Fase 3), validade do cache e pasta do LoL.
- **Auto-Accept:** aceita a fila quando aparece o ready-check. Antes de aceitar, confere de novo se você não recusou durante o atraso.

Próximas fases: Draft ao vivo e motor de matchups (2), builds dos Top Monos e importação 1-clique (3), overlay e radar de ameaças (4).

## Como rodar (Windows)

Requisitos: [Node.js 22+](https://nodejs.org) e o LoL instalado.

```bash
npm install
npm run dev        # abre o app em modo desenvolvimento
```

Para gerar o instalador e a versão portátil em `release/`:

```bash
npm run dist
```

Dica: o overlay da Fase 4 exige o jogo em **Modo Janela Sem Bordas**.

## Outros comandos

```bash
npm test           # testes (lockfile, Auto-Accept, cache do Data Dragon, pool)
npm run typecheck
npm run build
```

## Onde ficam os dados

Tudo em `%APPDATA%/LoL Draft Companion/`:

- `store.json`: pool, configurações e notas de matchup
- `ddragon/`: cache do patch (JSON + imagens)

## Estrutura

```text
electron/
  main.ts                 janela, IPC e protocolo dd:// (imagens com cache)
  preload.ts              ponte segura (contextBridge)
  services/
    lcuClient.ts          lockfile/processo, WebSocket, Auto-Accept, histórico
    dataDragon.ts         download e cache por patch
    localStore.ts         persistência em JSON
shared/types.ts           tipos comuns ao main e à interface
src/
  screens/HubScreen.tsx   Champion Pool em 3 tiers
  components/             TopBar, cards, modal de campeão, painel de configurações
  store/appStore.ts       estado global (zustand)
tests/                    testes com vitest
```
