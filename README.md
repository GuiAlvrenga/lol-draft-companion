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

## Fase 3: builds dos Top Monos e importação 1-clique

- **Top Players:** na tela de Draft, os melhores especialistas (OTPs) do campeão em foco na sua rota, buscados no KR, EUW, NA e no servidor da sua conta, ordenados por elo e PDL. Só SoloQ, nada de jogo profissional.
- **Runas & Feitiços, Build e Ordem de Skills** do player selecionado: build inicial, botas + core, situacionais com mini-tag de função e a grade de skills do 1 ao 18.
- **Importar Runas, Feitiços e Build:** cria a página de runas `DRAFT: <campeão>` (reaproveita a mesma página nas próximas vezes; se não houver espaço, substitui a página atual), troca os feitiços na Seleção e grava um Item Set na loja do jogo.
- **Automático:** com **Auto-importar Runas** e/ou **Item Set na Loja** ligados, isso acontece sozinho quando você trava o campeão.
- Fonte: [DeepLoL](https://www.deeplol.gg) (ranking de maestria por campeão e build de cada player), com cache de 12 h. O OneTricks.gg bloqueia acesso automático. A build de cada card de player é a geral dele no campeão; a recomendada contra o oponente sai das partidas uma a uma (1.13.0).

## Fase 4: overlay in-game e Radar de Ameaças

- **Overlay `Ctrl+X`:** janela transparente sempre por cima do jogo. O clique passa direto para o jogo, menos nos botões do painel. O atalho só fica registrado enquanto há partida rolando.
- **Modo Compacto:** faixa mínima com próximo item (e quanto ouro falta) e a próxima skill. Com **Modo Compacto fixo** ligado, a faixa fica sempre visível na partida e o `Ctrl+X` abre o painel completo.
- **Painel completo:** build do Mono com check nos itens que você já tem e `Falta: X ouro`, runas ativas, linha de skills 1–18 com o próximo ponto em destaque, Power Spike, nota da matchup (editável ali mesmo) e o seletor `< Build: Player >` para trocar de Mono sem sair do jogo.
- **Radar de Ameaças (ao vivo):** lê a [Live Client Data API](https://developer.riotgames.com/docs/lol#game-client-api) a cada 2 s. O ouro de cada inimigo é estimado pelo valor dos itens + nível + CS (a API não informa o ouro dos outros), comparado com a média da partida. Também mostra KDA, perfil de dano (AD Burst, AP Burst, Crítico, Tanque, Cura Alta…) e itens fechados.
- **Situacionais recomendados:** 2 a 3 itens priorizados pelas ameaças vivas, de preferência entre os situacionais que os Monos realmente usam, com o motivo (ex.: `Prioridade vs Viego 7/1`, `Vs burst Syndra`, `Vs MR Ornn`).
- Durante a partida aparece **"Em partida • Abrir overlay"** no topo da janela principal: clicar nele abre/fecha o overlay (útil se o atalho não funcionar). Se o chip ficar vermelho, o Windows não deixou registrar o atalho porque outro programa já usa; troque o atalho nas configurações.
- Diagnóstico: o app grava `%APPDATA%/LoL Draft Companion/overlay.log` (partida detectada, atalho registrado, overlay aberto).
- Funciona só em Summoner's Rift. **O jogo precisa estar em Modo Janela Sem Bordas** (Configurações → Vídeo → Modo de janela); em tela cheia nenhuma janela fica por cima.

## Novidades da 1.14.0

- **Página inicial nova**: o seu main (o primeiro do Tier 1) aparece grande, com as suas vitórias, os jogos e as últimas partidas. O resto da pool fica embaixo, com a arte de cada campeão.
- **PDL, meta da semana e patch** em quadros pequenos no canto de cima. O patch abre o que mudou para você.
- **Arrastar continua**: solte em um tier para trocar, ou na foto grande para virar o seu main. O filtro por rota saiu da página inicial.

## Novidades da 1.13.0

- **Draft travado em lista e detalhe**: as builds ficam em uma lista na esquerda, e a build aberta aparece inteira ao lado, com runas, feitiços e itens na ordem. Cada item mostra o minuto em que os Monos costumam fechar e em quantos jogos fizeram. Abrir uma build é só para ver; o botão Importar é que escolhe.
- **Abas no lugar de rolagem**: Build, Skills e situacionais, Quem jogou (cada Mono contra o seu oponente, com vitórias, derrotas e itens), Times e Sua nota.
- **O que muda**: ao abrir um Mono, o que ele faz de diferente da recomendada.
- **Plano da lane e spikes** no alto da coluna da direita, junto do 2v2 e do seu resultado contra aquele campeão.
- **A primeira build é o que os Monos fazem contra o seu oponente**: o app lê as partidas recentes dos 10 Monos do campeão (até 40 de cada) e recomenda runa, feitiços e itens pelo que eles usaram em partidas parecidas com a sua: mesmo oponente, oponente do mesmo tipo, suporte e time inimigo parecidos. Vale para todos os campeões e substitui a build genérica do Lolalytics.
- **A conta aparece**: em quantos jogos eles usaram a runa, os feitiços e cada item recomendado. Com poucos jogos contra aquele campeão, o app diz isso e usa os do mesmo tipo (magos, tanques…).
- **Outras runas em cada build**, com o número de jogos. Clicar troca a build inteira pela daquela runa, e o botão importa essa versão.
- **Runa e itens da mesma build**: antes o card de um Mono podia juntar a runa de uma build com os itens de outra.
- A primeira leitura de um campeão leva de 10 a 40 segundos; depois só as partidas novas são baixadas.

## Novidades da 1.12.3

- **Painel do overlay reorganizado** (desenho de Gui): compras, build e ameaças na esquerda; objetivos, bot 2v2 e o resto na direita.
- **Build em 6 espaços**, como o inventário. O próximo item ganha cor conforme o ouro. Item trocado por causa do time inimigo leva o outro no canto: clicar inverte os dois.
- **Ameaças com o item situacional** de cada inimigo. Aparecem 3; "ver os 5" mostra todos. Os itens do inimigo ficam ao clicar nele.
- **Farm no topo do painel**, igual ao da faixa. A lista de compras perdeu os textos "mais útil agora" e "pode esperar".

## Novidades da 1.12.2

- **Faixa mais curta**: ela agora tem o tamanho do que mostra, sem espaço vazio no fim. Cresce e encolhe conforme a partida.

## Novidades da 1.12.1

- **A skill na faixa segue a sua build**: a build que você escolhe no Draft (ou que foi importada) não é mais trocada sozinha pela "Vs oponente" quando o oponente aparece, nem volta para a primeira da lista na partida.
- **Upou fora da ordem?** A faixa e o painel agora olham quantos pontos você tem em cada habilidade e pedem o que falta da build. Antes contavam só o total de pontos.
- **Ordem de skill da "Mais popular" e dos estilos**: vem de quem joga com aqueles itens. Quando a amostra não tem ordem, o app não inventa mais uma.

## Novidades da 1.12.0

- **Aba Campeões**: todos os campeões do jogo, com busca, filtro por rota e ordem por nome, win rate ou mais jogados. Clicar abre a página do campeão nas matchups, mesmo que ele não esteja na sua pool.
- **Matchups boas e ruins**: sempre as 5 melhores e as 5 piores da rota, também para campeão muito forte ou pouco jogado.
- **Contra todos os ADCs**: a página de um ADC lista a matchup contra cada um dos outros ADCs, com win rate, jogos, alcance e dica. Magos e outros que aparecem no bot ficam em um botão à parte.

## Novidades da 1.11.0

- **Compra de peças no overlay**: a peça em destaque agora é a que mais aumenta o seu dano na hora, e não a mais cara que cabe no ouro. A conta usa os seus atributos na partida (dano, vel. de ataque, crítico), o preço e o jeito do campeão. Cada peça mostra o ganho estimado.
- Se só couber peça fraca (ex.: Capa da Agilidade de primeira), o app olha uma peça do item seguinte da build ou mostra quanto falta para a peça forte.
- A build "Mais popular" segue a ordem em que os Monos costumam comprar os itens.

## Novidades da 1.10.0

- **Escolha de build no Draft**: cada build virou um card maior com foto, motivo para pegar, runa e itens. **Usar** escolhe a build e já importa. Clicar no card abre os detalhes: mais motivos, o que muda da mais popular, seu resultado com ela, itens com nome, runas e skills.
- A foto é o ícone de perfil do jogador. Nas builds que não são de um jogador aparece o campeão.

## Novidades da 1.9.1

- Correção: no Draft travado, o card Bot lane 2v2 não fica mais com os textos um em cima do outro enquanto o seu suporte ou o suporte deles não trava. As listas de suportes agora descem para baixo quando a coluna é estreita.

## Novidades da 1.9.0

- **Draft depois de travar**: a build, as runas e o botão Importar aparecem primeiro. À direita ficam a sua nota e a bot lane 2v2. "Ver a sua pool" traz a pool de volta.
- **Histórico em três partes**: Partidas (já abre nas últimas), PDL e calendário, e Campeões e matchups.
- **Próximos objetivos no topo do overlay** (painel). As runas somem depois de 1:30 de jogo.
- **Card do Hub**: conta todo o seu histórico, mesmo com o LoL fechado, e mostra os últimos 5 resultados.
- **Correções**: a página do campeão não diz mais "Você escala bem" com win rate abaixo de 50% no fim do jogo; número igual à média não aparece mais como "pior"; o topo do app fica em uma linha durante a partida; os números usam vírgula em todo lugar.

## Novidades da 1.8.0

- **Sua pool no Draft, mais clara**: no topo fica a melhor escolha, com a win rate contra o ADC deles, contra o suporte deles, com o seu suporte, com o seu time e contra o time deles. Embaixo, a pool inteira lado a lado, com uma coroa no melhor de cada coluna. Clicar em um campeão mostra os números dele no quadro de cima.
- **Nota com os suportes**: na rota de baixo, a nota agora dá peso próprio ao seu suporte e ao suporte deles. Nas outras rotas a conta não mudou.

## Novidades da 1.7.0

- **Suas contas** (Histórico): o app identifica cada conta que entra no cliente. O calendário e a evolução de PDL mostram só a principal; clicar em uma smurf mostra as partidas dela. A estrela troca a principal. As partidas antigas (as últimas 60 de cada conta) são separadas quando a conta entra uma vez com o app aberto. Tudo fica no seu computador.
- **Radar com os 5 inimigos** (overlay): clicar em um abre duas dicas curtas contra o campeão e como ele está na partida (ouro, CS, cura).
- **Objetivos com os ícones do LoL** (overlay): dragões por tipo e o que falta para a alma, Barão, Arauto, Vastilarvas, torres e inibidores. Os próximos objetivos viraram retratos com um anel que enche até nascer.
- **Faixa**: ícones no lugar dos textos, o KDA dos dois com o retrato de cada um e o minion azul ou vermelho conforme o seu lado do mapa. O saldo da dupla fica só no painel.

## Novidades da 1.6.1

- **Item inicial na faixa**: no começo da partida a faixa mostra os itens iniciais da build (Doran's, poções) em verde até você comprar. Antes ela já apontava para uma peça do primeiro item grande.
- **Últimas partidas** (Histórico): verde ou vermelho pelo resultado, o seu campeão com o oponente no canto, KDA, itens do fim da partida e PDL com seta.
- Correção: o botão Auto-Accept não fica mais em cima do aviso "LoL Conectado".

## Novidades da 1.6.0

- **Rever suas mortes** (Histórico): lista de cada morte com o minuto e o campeão. Um clique abre o replay 20 s antes, pela Replay API oficial da Riot. Para pular sozinho, clique em **Ativar** uma vez: o app põe `EnableReplayApi=1` no `game.cfg` e guarda uma cópia do arquivo. Nunca abre na fila nem em partida.
- **Raio-X da partida** (Histórico): ouro minuto a minuto contra o oponente de rota, dano, participação em abates e visão, comparados com a sua média.
- **Meta da semana** (Histórico): escolha um foco e o app confere em cada partida, por 7 dias.
- **O que mudou no patch** (Hub): só os campeões da sua pool e os itens que você usa.
- **Volta do inibidor** (overlay): entra nos próximos objetivos.
- **Regras da Riot**: a taxa de vitória dos itens da Arena saiu, porque a Riot não permite. As builds da Arena agora são as mais usadas. O overlay também deixou de dizer quando pressionar: mostra só a diferença de ouro da dupla.
- O número do patch agora aparece como nas notas da Riot (26.24).
- Correção: assistir a um replay não abre mais o overlay nem entra no histórico.

## Novidades da 1.5.3

- **Rolagem do overlay**: a rodinha e a barra funcionam mesmo quando o painel abre ou muda com o mouse já em cima dele. A barra ficou mais larga, para arrastar.
- **Auto-Accept**: não depende mais só do aviso do cliente. O app confere a fase da fila, tenta de novo se o cliente recusar e confirma que aceitou. Cada passo fica no `overlay.log`.

## Novidades da 1.4.1

- Faixa e painel: o ícone do item fica **verde** quando o ouro já paga o item ou uma peça dele.
- O aviso agora desconta também as peças pequenas que você já tem.

## Novidades da 1.4.0

- **Lista de compras** (overlay): as peças que faltam para o próximo item, o preço de cada uma (descontando o que você já tem), o que o ouro atual paga e qual comprar primeiro. No começo da partida mostra os itens iniciais; depois dos 4 min lembra da bota. Dá para esconder em Configurações → blocos do overlay.
- **Build adaptada**: conforme o time inimigo (muita cura, tanques, só dano físico ou mágico, muito controle), troca no máximo uma bota e um item, e diz o motivo. Nunca mexe no primeiro item nem no que você já comprou. Um clique desfaz. Dá para desligar nas Configurações.
- **Ban e alerta pelo seu histórico**: com 3 jogos ou mais contra um campeão, o seu resultado entra no ban sugerido. Quando o seu provável oponente trava, um card mostra como você costuma ir contra ele. Só usa as suas partidas; nada sobre quem está jogando.
- **Partidas antigas**: ao conectar no cliente, o app lê as suas últimas partidas de Summoner's Rift (só campeões e os seus números).
- **Análise escrita e calendário** (Histórico): resumo da partida, o que foi bem, o que melhorar e um foco para a próxima, comparando com a sua média. O calendário mostra vitórias, derrotas e PDL por dia, com filtro de fila e campeão.
- **Build por estilo**: campeões que jogam de mais de um jeito (Kayn vermelho/azul, Varus crítico/ao contato) mostram um card por estilo, somando as partidas dos Monos. Dá para lembrar a escolha.
- Correção: Serrespada Quimiopunk e Armadura de Espinhos agora contam como itens contra cura.

## Novidades da 1.3.0

- **Plano da lane**: no Draft (e no overlay até os 14 min), quem é mais forte cedo (até 25 min), no meio (25–35) e no fim (35+) contra o seu oponente, com uma dica e os power spikes dos dois. Vem do win rate por duração da partida no Lolalytics, no elo escolhido.
- **Build contra o oponente**: nova build "Vs <campeão>", a mais jogada nessa matchup específica (runas, feitiços, itens e skills). Quando chega, vira a selecionada (a não ser que você tenha uma favorita ou já tenha escolhido outra).
- **Próximo objetivo**: o overlay mostra quando nasce o próximo dragão (ou Ancião), as Vastilarvas, o Arauto e o Barão, com as regras do patch 26 (Barão aos 20:00). A faixa fina mostra o que nasce em até 90 s.
- **Mais atalhos**: Ctrl+Z troca a build do overlay e Ctrl+B alterna entre a faixa e o painel. Dá para trocar ou desligar (Backspace) nas Configurações.
- **Evolução de PDL**: em ranqueadas (Solo/Duo e Flex), o app guarda o PDL antes e depois de cada partida e mostra um gráfico por dia no Histórico.
- **Pós-jogo completo**: CS aos 10 min, mortes até os 10 min e ouro em itens contra o oponente (aos 10 min e no fim), comparados com a sua média.
- **Nota rápida**: no fim da partida, um campo para anotar o que aprendeu na matchup. A nota volta no Draft e no overlay na próxima vez.
- **ARAM e Arena**: builds próprias do Lolalytics (ARAM: runas, feitiços, itens e skills; Arena: os 4 itens mais usados e os que mais tiram 1º lugar). O overlay também funciona nesses modos, sem o que é de rota.

## Novidades da 1.2.1

- **Ctrl+X dentro do jogo, de outro jeito:** mesmo com o app como administrador, o LoL bloqueia o atalho global do Windows. Agora, durante a partida, o app também lê o teclado direto (função `GetAsyncKeyState` do Windows), pelo PowerShell do próprio Windows. Não entra DLL nem .exe novo, então o Controle Inteligente de Aplicativos não bloqueia. Esse leitor só roda durante a partida e fecha sozinho junto com o app. O `overlay.log` registra se ele abriu ("leitor de teclas pronto") e cada aperto ("atalho pressionado (teclado)").

## Novidades da 1.2.0

- **Ctrl+X dentro do jogo:** com o jogo em foco, o LoL não deixa atalhos de apps comuns chegarem. A solução é o app rodar como administrador. Na primeira vez, clique em **Ativar** no aviso do topo (ou em Configurações → Windows → Modo administrador). O Windows pede permissão uma vez e o app cria duas tarefas no Agendador de Tarefas:
  - `LoL Draft Companion`: o atalho de sempre abre o app por ela, já como administrador e sem pedir permissão de novo;
  - `LoL Draft Companion (Windows)`: abre o app escondido quando você entra no Windows.
  Nada de .exe novo nem instalador: as tarefas abrem o mesmo Electron do `npm install`, então o Controle Inteligente de Aplicativos não bloqueia. Para desfazer, apague as duas tarefas no Agendador de Tarefas.
- **Abre junto com o LoL:** o app fica escondido perto do relógio e aparece sozinho quando o cliente do LoL abre. O X da janela só esconde; para fechar de vez, botão direito no ícone perto do relógio → Sair. Dá para desligar tudo isso em Configurações → Windows.
- **Overlay na tela de carregamento:** a API ao vivo do jogo só abre depois do carregamento, então nessa hora o overlay usa o que veio da Seleção de Campeões: itens iniciais, ordem de skills, runas, matchup, nota, radar pela comp e situacionais. Quando a partida abre, ele troca sozinho para os dados ao vivo.

## Novidades da 1.1.0

- **Builds:** até 10 Monos por campeão, mais a **build mais popular** (junta o que os Monos mais usam) e a de **maior WR**. Cada card diz quem é: **Mono** (60%+ das partidas no campeão), **Main** (30%+) ou **Especialista**, com servidor, elo, partidas, WR e tag de streamer/pro.
- **Build contra o time inimigo:** a build que mais tem o que a comp pede (armadura, RM, anticura, penetração) ganha a etiqueta "Melhor vs …".
- **Favoritas:** a estrela salva a build como sua para aquele campeão; ela aparece primeiro e é a que o auto-import usa.
- **Overlay:**
  - abre sozinho quando a partida começa (compacto por padrão), em cima à esquerda, ao lado dos objetivos;
  - arraste pela alça ⠿ e mude o tamanho com − e +; ele lembra a posição;
  - faixa fina com próximo item, ouro que falta, próxima skill e CS/min, que acende quando dá para comprar;
  - você vs. seu oponente de lane, ouro em itens por time e por rota, resistências inimigas, objetivos;
  - aviso quando um inimigo fecha item (desligado por padrão);
  - layout por momento (lane no começo, itens e ameaças depois de 14 min);
  - opacidade, modo fantasma (o clique passa para o jogo), esconder ou só mostrar quando você morre;
  - escolha de blocos e **perfis por campeão** ("Salvar layout" no topo durante a partida).
- **Histórico:** resumo da partida ao terminar, WR por campeão e por matchup, meta de CS/min.
- **Atualização automática** (veja abaixo).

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

Dica: o overlay exige o jogo em **Modo Janela Sem Bordas**.

## Se o Windows bloquear o app (Controle Inteligente de Aplicativos)

O `.exe` gerado pelo `npm run dist` não tem assinatura digital, e o Controle Inteligente de Aplicativos pode bloqueá-lo. Nesse caso, use o Electron oficial que o `npm install` baixa (o mesmo que roda no `npm run dev`):

```bash
npm install
npm run build
npm run atalho     # cria o atalho "LoL Draft Companion" na Área de Trabalho e no Menu Iniciar
```

O atalho abre o app sem janela do cmd. Depois de atualizar o código, rode `npm install` e `npm run build` de novo; o atalho continua valendo.

## Atualização automática (a partir da 1.1.0)

O app procura versão nova ao abrir e a cada 6 horas. Quando acha, baixa sozinho e mostra **"Versão X pronta • Reiniciar"** no topo (também em Configurações → Atualizações do App). Um clique reinicia já na versão nova.

- Só baixa os arquivos do próprio app (JavaScript, HTML e imagens) do branch `release` deste repositório, conferindo o hash de cada um. Nenhum `.exe` novo, então o Controle Inteligente de Aplicativos não bloqueia.
- O branch `release` é publicado pelo GitHub Actions a cada push no `main` (`.github/workflows/release.yml`). Precisa do repositório público para o app baixar sem senha.
- As versões baixadas ficam em `%APPDATA%/LoL Draft Companion/updates/`. Apagar essa pasta volta para a versão que veio com o código.
- Se uma versão nova trouxer dependência nova (raro), aí sim é preciso baixar o ZIP e rodar `npm install` e `npm run build` de novo.

## Outros comandos

```bash
npm test           # testes (LCU, Auto-Accept, Data Dragon, pool, Draft, builds, importação, radar e overlay)
npm run typecheck
npm run build
```

## Onde ficam os dados

Tudo em `%APPDATA%/LoL Draft Companion/`:

- `store.json`: pool, configurações e notas de matchup
- `ddragon/`: cache do patch (JSON + imagens)
- `stats/`: cache das estatísticas do Lolalytics
- `builds/`: cache das builds dos Monos (DeepLoL)
- `monos/`: resumo das partidas recentes dos Monos (DeepLoL)

## Estrutura

```text
electron/
  main.ts                 janelas, IPC e protocolo dd:// (imagens com cache)
  preload.ts              ponte segura (contextBridge)
  overlayWindow.ts        janela do overlay: transparente, always-on-top, click-through, atalho global
  services/
    buildService.ts       Monos do campeão em foco + importação (runas, feitiços, Item Set)
    liveClientApi.ts      Live Client Data API (127.0.0.1:2999)
    overlayService.ts     estado do overlay durante a partida
    threatEngine.ts       ouro estimado, perfil de ameaça, situacionais, power spike
    lcuClient.ts          lockfile/processo, WebSocket, Auto-Accept, histórico, Seleção de Campeões
    draftService.ts       liga a sessão da LCU ao motor e busca as estatísticas
    draftEngine.ts        rotas, nota 0-100, matchups, Raio-X, ban sugerido (funções puras)
    championTraits.ts     perfil de cada campeão (dano, CC, frontline, late)
    providers/
      matchupStats.ts     Lolalytics (listas por rota, counters, sinergia) com cache
      otpBuilds.ts        DeepLoL (ranking de Monos e build de cada player) com cache
    dataDragon.ts         download e cache por patch
    localStore.ts         persistência em JSON
shared/types.ts           tipos comuns ao main e à interface
src/
  screens/HubScreen.tsx   Champion Pool em 3 tiers
  screens/DraftScreen.tsx Draft 5v5, recomendações, matchups, Raio-X, notas
  screens/NotesScreen.tsx notas de matchup
  screens/OverlayScreen.tsx overlay in-game (completo e compacto)
  components/             TopBar, cards, modal de campeão, configurações, BuildPanel, ícones de build
  store/appStore.ts       estado global (zustand)
tests/                    testes com vitest
```
