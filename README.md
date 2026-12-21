# LoL Draft Companion

App desktop pessoal para League of Legends: Champion Pool em tiers, recomendações de Draft, builds dos Top 1/2/3 Monos e overlay in-game (`Ctrl+X`). Roda 100% local e usa só as APIs locais oficiais do cliente (LCU e Live Client Data). Nada de leitura de memória ou injeção no jogo.

## Fase 1: base, LCU e Hub

- Electron + React + TypeScript + Tailwind, com o design system grafite/dourado.
- **Conexão com o cliente do LoL (LCU):** detecta o cliente pelo processo `LeagueClientUx` (porta e token na linha de comando) ou pelo `lockfile` da pasta de instalação, e escuta eventos pelo WebSocket. Reconecta sozinho quando o cliente abre/fecha.
- **Data Dragon com cache por patch:** baixa campeões, itens, runas e feitiços em pt-BR para a pasta de dados do app. Respeita a validade configurada e tem o botão "Atualizar Dados do Patch". Imagens são guardadas em disco na primeira vez que aparecem. Sem internet, usa o cache.
- **Hub:** Champion Pool em Tier 1 (Main), Tier 2 (Conforto) e Tier 3 (Situacional), com filtro por rota, busca de campeão, tags, condições de pick (ex.: `Vs Full AD`) e arrastar-e-soltar entre tiers. O WR pessoal vem das últimas ~100 partidas de Summoner's Rift do histórico do cliente.
- **Configurações:** atalho do overlay (gravado ao pressionar), Modo Compacto, Auto-Accept (com atraso opcional), toggles de runas/Item Set (usados na Fase 3), validade do cache e pasta do LoL.
- **Auto-Accept:** aceita a fila quando aparece o ready-check. Antes de aceitar, confere de novo se você não recusou durante o atraso.

## Fase 2: Tela de Draft e motor de matchups

- **Seleção de Campeões ao vivo:** o app troca sozinho para a tela de Draft quando a seleção começa (e volta ao Hub quando termina). Mostra o 5v5 com bans, hovers e a sua posição em destaque.
- **Rotas dos inimigos:** o cliente não diz a rota do inimigo, então ela é inferida pela distribuição de rotas de cada campeão (a combinação mais provável para o time todo). O botão **Trocar Laner (Flex)** corrige quem vai na sua rota.
- **Recomendações (Sua Pool / Meta Geral):** nota de 0 a 100 combinando matchup de lane (35%), desempenho contra o time inimigo (25%), comp/sinergia com aliados + o que falta no time (25%) e força no meta (15%). Na aba Sua Pool entra o peso do tier: Tier 1 +8, Tier 2 +3 e Tier 3 +12 só quando a condição cadastrada se cumpre (senão −8).
- **Classificação de matchups** do time todo pelas faixas da spec (≥ 52% favorável, 48,5–51,9% skill matchup, ≤ 48,4% desfavorável).
- **Raio-X da Comp:** AD/AP, CC, frontline, late game, alertas (ex.: "precisa de AP") e estilo das comps. Usa uma tabela curada de perfis de campeão (`electron/services/championTraits.ts`).
- **Ban sugerido:** quem mais countera a sua pool na sua rota, pesado pelo quanto aparece.
- **Notas de matchup:** campo na tela de Draft e aba Notas para revisar.
- **Simular um Draft:** na tela de Draft, sem fila, gera uma seleção de exemplo para ver tudo funcionando.

### De onde vêm os números

Estatísticas de elo alto do [Lolalytics](https://lolalytics.com) (Esmeralda+ por padrão; dá para trocar no Hub), com cache em disco. Os win rates são **ajustados à média do elo**: no Esmeralda+ a média fica em ~51,6%, então o app desconta essa diferença para que 50% signifique equilibrado. Por isso um número pode aparecer ~1,5 ponto abaixo do site. Matchups com poucos jogos puxam para 50% na nota.

Próximas fases: builds dos Top Monos e importação 1-clique (3), overlay e radar de ameaças (4).

## Como rodar (Windows)

Requisitos: [Node.js 22+](https://nodejs.org) e o LoL instalado.

```bash
npm install
npm run dev        # abre o app em modo desenvolvimento
```

Se aparecer `Error: Electron uninstall`, rode `node node_modules\electron\install.js` (o `npm run dev` já faz isso sozinho a partir de agora).

Dica: não coloque a pasta dentro do OneDrive; a sincronização atrapalha o `npm install`.

Para gerar o instalador e a versão portátil em `release/`:

```bash
npm run dist
```

Dica: o overlay da Fase 4 exige o jogo em **Modo Janela Sem Bordas**.

## Outros comandos

```bash
npm test           # testes (LCU, Auto-Accept, Data Dragon, pool, motor do Draft com dados reais gravados)
npm run typecheck
npm run build
```

## Onde ficam os dados

Tudo em `%APPDATA%/LoL Draft Companion/`:

- `store.json`: pool, configurações e notas de matchup
- `ddragon/`: cache do patch (JSON + imagens)
- `stats/`: cache das estatísticas do Lolalytics

## Estrutura

```text
electron/
  main.ts                 janela, IPC e protocolo dd:// (imagens com cache)
  preload.ts              ponte segura (contextBridge)
  services/
    lcuClient.ts          lockfile/processo, WebSocket, Auto-Accept, histórico, Seleção de Campeões
    draftService.ts       liga a sessão da LCU ao motor e busca as estatísticas
    draftEngine.ts        rotas, nota 0-100, matchups, Raio-X, ban sugerido (funções puras)
    championTraits.ts     perfil de cada campeão (dano, CC, frontline, late)
    providers/
      matchupStats.ts     Lolalytics (listas por rota, counters, sinergia) com cache
    dataDragon.ts         download e cache por patch
    localStore.ts         persistência em JSON
shared/types.ts           tipos comuns ao main e à interface
src/
  screens/HubScreen.tsx   Champion Pool em 3 tiers
  screens/DraftScreen.tsx Draft 5v5, recomendações, matchups, Raio-X, notas
  screens/NotesScreen.tsx notas de matchup
  components/             TopBar, cards, modal de campeão, painel de configurações
  store/appStore.ts       estado global (zustand)
tests/                    testes com vitest
```
