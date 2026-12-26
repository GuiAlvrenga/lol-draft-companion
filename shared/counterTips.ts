/**
 * Duas dicas curtas por campeão inimigo, para ler em um segundo durante a partida.
 * São sobre as habilidades dele (o que evitar), e não ordens para o momento do jogo.
 *
 * Formato: "Id|Tecla texto|Tecla texto" (P = passiva).
 */
const TABLE = `
Aatrox|Q São 3 golpes; o dano maior é na ponta. Fique colado ou bem longe.|W A corrente puxa de volta. Saia da área marcada logo.
Ahri|E O charme para no primeiro que acertar. Fique atrás dos minions.|R São até 3 avanços. Ela é mais fraca sem eles.
Akali|W Dentro da fumaça ninguém a mira. Saia de perto e espere acabar.|E Se a shuriken acertar, ela volta em você. Os minions bloqueiam.
Akshan|E Ele se balança em volta da parede. Encostar nele derruba.|R Os tiros da ult param em quem estiver na frente, até minion.
Alistar|Q Combo dele: cabeçada e soco no chão. Fique longe do alcance do W.|R Na ult ele quase não toma dano. Bata em outro até acabar.
Ambessa|P Ela avança a cada habilidade usada. Sem habilidade, fica parada.|R A ult pega o mais distante em linha reta. Não fique alinhado.
Amumu|Q São 2 bandagens. Fique atrás dos minions.|R A ult prende todos em volta. Não fique junto do seu time.
Anivia|P Ela vira ovo quando morre. Guarde dano para quebrar o ovo.|Q A bola de gelo é lenta e só atordoa quando explode.
Annie|P Com o brilho em volta dela, a próxima habilidade atordoa.|R Flash com o urso pega de surpresa. Respeite a distância.
Aphelios|P As armas mudam o que ele faz. A roxa prende e a verde atira longe.|R A ult para no primeiro campeão e explode. Não fique junto.
Ashe|R A flecha atravessa o mapa e atordoa mais quanto mais longe vem.|W A rajada é bloqueada pelos minions.
AurelionSol|Q O sopro precisa de tempo no mesmo alvo. Saia da linha.|E O buraco negro puxa para o centro e executa quem está fraco.
Aurora|Q O dano volta para ela na segunda parte. Saia da linha.|R A área da ult deixa você lento, e ela pula de um lado ao outro.
Azir|W Os soldados é que batem. Longe deles o dano é pequeno.|R A parede da ult empurra para o time dele. Cuidado se ele avançar.
Bard|Q Atordoa se pegar dois alvos ou uma parede atrás de você.|R A ult congela todo mundo, até torre. Dá para esperar parado.
Belveth|E Parada girando, ela toma menos dano. Afaste-se até acabar.|R Com a forma verdadeira ela fica bem mais forte por um tempo.
Blitzcrank|Q O gancho para no primeiro alvo. Fique atrás dos minions.|E Colado em você, o próximo soco joga para cima.
Brand|P Três habilidades seguidas fazem uma explosão em volta de você.|Q Só atordoa se você já estiver pegando fogo.
Braum|P Quatro acertos atordoam. Afaste-se depois do primeiro.|E O escudo segura todos os tiros. Bata por trás ou espere.
Briar|W No frenesi ela corre atrás do mais próximo, sem controle.|E O grito joga longe e dói mais contra a parede.
Caitlyn|W Armadilha dá tiro forte de longe. Olhe onde pisa.|E A rede a joga para trás. Depois disso ela fica sem fuga.
Camille|E O gancho precisa de uma parede perto. Lute longe delas.|R A ult prende você numa área e ninguém entra.
Cassiopeia|W Dentro da área verde você não consegue usar avanço.|R De costas para ela, a ult não petrifica. Vire na hora.
Chogath|Q O chão avisa antes de subir. Continue andando.|R A mordida é dano verdadeiro. Cuidado com a vida baixa.
Corki|W O voo é a única fuga dele. Depois disso fica exposto.|R Os mísseis param no primeiro alvo. Fique atrás dos minions.
Darius|Q O dano forte é na ponta do machado. Cole nele ou saia de vez.|P Cinco sangramentos deixam a ult muito forte. Saia antes.
Diana|Q A lua faz uma curva. Se acertar, ela pode avançar duas vezes.|R A ult puxa todos em volta e dói mais com mais gente.
DrMundo|Q O cutelo para no primeiro alvo. Fique atrás dos minions.|P Ele ignora o primeiro controle e solta um frasco no chão.
Draven|Q Ele precisa pegar o machado onde ele cai. Mire nesse lugar.|E Empurra para o lado e corta avanços.
Ekko|W A área demora a aparecer e atordoa quem ficar dentro.|R A ult o leva de volta para onde estava há 4 segundos.
Elise|E O casulo para no primeiro alvo. Fique atrás dos minions.|R Em forma de aranha ela pode subir e sumir por um instante.
Evelynn|W O coração em cima de você vira charme depois de um tempo.|P Ela fica invisível a partir do nível 6. Olhe o mapa.
Ezreal|E O salto é a única fuga dele. Depois disso fica exposto.|Q O tiro para no primeiro alvo. Fique atrás dos minions.
Fiddlesticks|R A ult vem de onde você não vê e demora para começar.|W Ele suga vida parado. Atordoar corta a cura.
Fiora|W Ela bloqueia tudo por um instante e devolve o controle.|P Ela acerta pontos fracos em volta de você. Encoste-os na parede.
Fizz|E No tridente ele não pode ser atingido. Espere ele descer.|R O peixe gruda em você e o tubarão sobe depois. Afaste-se do time.
Galio|E Ele recua antes do soco. Dá tempo de sair da linha.|R A ult cai em cima de um aliado dele. Saia do círculo.
Gangplank|E Barril explode com um tiro. Você também pode quebrar.|W A laranja tira qualquer controle dele.
Garen|Q Ele silencia e corre atrás. Mantenha distância.|R A ult dói mais quanto menos vida você tem.
Gnar|P A raiva cheia avisa que ele vai virar o grande.|R O grandão joga contra a parede e atordoa. Lute longe delas.
Gragas|E A barrigada para no primeiro alvo. Os minions seguram.|R O barril joga você na direção do time dele.
Graves|P O tiro dele é uma nuvem de chumbo. De longe dói muito menos.|W A fumaça tira a sua visão. Saia de dentro dela.
Gwen|W Dentro da névoa só quem está perto a acerta. Espere passar.|Q O meio da tesourada é dano verdadeiro. Fique na ponta.
Hecarim|E Ele chega correndo e empurra. O dano cresce com a distância.|R A ult faz todos fugirem com medo. Não fique junto do time.
Heimerdinger|Q Ele é forte perto das torretas. Quebre uma de cada vez.|E A granada atordoa no centro. Continue andando.
Hwei|E É a tecla de controle dele: medo, prisão ou puxão.|R A ult gruda em você e cresce. Afaste-se do seu time.
Illaoi|E Se ela puxar o seu espírito, afaste-se dele ou mate um tentáculo.|R Na ult os tentáculos batem rápido. Saia de perto.
Irelia|E São duas lâminas. O atordoamento pega entre elas.|Q Ela reseta o avanço em minion com pouca vida ou alvo marcado.
Ivern|Q A raiz para no primeiro alvo e deixa o time dele pular em você.|R A Margarida joga para cima. Bata nela de longe.
Janna|Q O tornado cresce enquanto carrega. Saia da linha.|R A ult empurra e cura. Ela corta a sua entrada.
JarvanIV|E Bandeira e depois lança: ele puxa a si mesmo e joga para cima.|R A ult fecha você numa arena. Guarde o avanço ou flash.
Jax|E Ele esquiva dos ataques básicos e depois atordoa. Afaste-se.|R Com a ult ele fica mais resistente e bate mais forte.
Jayce|E Se o tiro passar pelo portão, vem mais rápido e mais forte.|Q De martelo ele pula em você. Guarde distância.
Jhin|W Prende quem foi atingido há pouco. Saia da linha.|P O quarto tiro dói muito. Afaste-se quando ele for dar.
Jinx|E As armadilhas prendem. Ela não tem nenhum avanço para fugir.|P Se ela ajudar a matar, corre e atira muito mais rápido.
KSante|Q Na terceira vez ele puxa de longe. Saia da linha.|R A ult carrega você pela parede. Fique longe delas.
Kaisa|Q Dói muito mais se você estiver isolado. Fique perto dos minions.|W Tiro reto de muito longe. Os minions bloqueiam.
Kalista|E Cada lança em você soma dano. Afaste-se quando tiver muitas.|R Ela puxa o suporte e joga em você. Cuidado com ele perto dela.
Karma|Q Explode ao acertar minion também. Não fique colado neles.|W A corrente só prende se você ficar perto. Afaste-se.
Karthus|Q Dói o dobro em alvo sozinho. Continue andando.|R A ult acerta no mapa todo. Volte se estiver com pouca vida.
Kassadin|R Ele se teleporta sem parar, e cada vez dói e custa mais.|P Ele toma menos dano mágico. Dano físico funciona melhor.
Katarina|E Ela pula para as adagas no chão. Não fique em cima delas.|R Atordoar ou empurrar corta a ult.
Kayle|R A ult deixa um deles sem tomar dano. Espere acabar.|P Fraca no começo e muito forte no nível 16.
Kayn|R Ele entra num campeão e não pode ser atingido até sair.|E Ele atravessa paredes. Cuidado com as costas.
Kennen|P Três acertos atordoam. Saia de perto depois do segundo.|R A ult atordoa quem fica dentro. Não fique junto do time.
Khazix|Q Dói bem mais em alvo sozinho. Fique perto de aliados.|R Ele fica invisível duas ou três vezes seguidas.
Kindred|R Dentro do círculo ninguém morre. Espere acabar para finalizar.|E Três ataques depois da marca dão um golpe forte.
Kled|P Quando perde a montaria, fica mais fraco. Não deixe ele recuperar.|Q A corda puxa se você ficar perto. Afaste-se logo.
KogMaw|W Com ele ligado, atira de muito longe por alguns segundos.|P Quando morre, corre e explode. Afaste-se do corpo.
Leblanc|W Ela volta para onde estava. O ponto de volta fica no chão.|E A corrente prende se você não se afastar a tempo.
LeeSin|Q Se acertar, ele voa até você. Os minions bloqueiam.|R O chute joga você no time dele ou contra os seus.
Leona|E A espada passa por minions e a leva até o último campeão.|R O centro da ult atordoa. As bordas só deixam lento.
Lillia|Q O dano forte é na ponta do giro. Perto dela dói menos.|R Quem tem o pó dorme. Saia de perto antes de levar dano.
Lissandra|E A garra a leva para a frente depois de um tempo. Fique de olho.|R A ult prende um alvo, ou deixa ela sem tomar dano.
Locke|Q Os pregos marcam e os ataques dele explodem as marcas.|R A ult executa quem está com pouca vida.
Lucian|E Ele avança para trocar rápido. Depois disso fica sem fuga.|R A ult vai reto. Ande para o lado ou fique atrás dos minions.
Lulu|W Ela transforma você e corta o ataque por um instante.|R A ult salva o aliado e joga para cima quem está perto.
Lux|Q Prende até dois alvos. Só um minion na frente não basta.|R O laser é reto e longo. Ande para o lado depois da raiz.
Malphite|R A ult é rápida e joga todos para cima. Não fique junto do time.|E Ele deixa os seus ataques mais lentos quando está perto.
Malzahar|R A ult prende você no lugar. Limpar controle solta.|P O escudo dele segura uma habilidade. Quebre com algo fraco.
Maokai|W Ele se joga em você e não erra. Mantenha distância.|E As mudas no mato explodem mais forte. Cuidado ao entrar.
MasterYi|Q Ele some e ninguém o atinge por um instante.|R Lentidão não funciona na ult. Atordoar sim.
Mel|W Ela devolve os tiros. Espere acabar antes da sua habilidade forte.|E O centro do orbe prende. Continue andando.
Milio|R A ult cura e tira o controle do time dele.|Q A bola empurra você para longe. Saia da linha.
MissFortune|R Atordoar ou empurrar corta a ult. Saia do cone.|Q O tiro pula para quem está atrás. Não fique atrás de minion fraco.
MonkeyKing|W O clone fica parado e ele some. Espere ele aparecer.|R A ult joga para cima quem está em volta, duas vezes.
Mordekaiser|R Ele leva você para um duelo e rouba atributos. Guarde a sua fuga.|E O puxão demora um pouco. Ande para o lado.
Morgana|Q A raiz é longa e para no primeiro alvo. Fique atrás dos minions.|E O escudo dela evita controle. Espere acabar.
Naafiri|W Ela fica inalvejável por um instante. Espere passar.|Q A segunda adaga dói mais se você já estiver sangrando.
Nami|Q A bolha é lenta para cair. Continue andando.|R A onda é larga e joga para cima. Saia pelo lado.
Nasus|Q Ele cresce matando minions. Na lane, é fraco no começo.|W Ele deixa você e os seus ataques muito lentos.
Nautilus|Q A âncora para no primeiro alvo ou na parede.|P O primeiro ataque dele em você prende.
Neeko|E A raiz atravessa minions e fica mais forte depois deles.|R Ela pode começar a ult disfarçada. Saia do círculo.
Nidalee|Q A lança dói mais de longe. Fique atrás dos minions.|W Se pisar na armadilha ou levar a lança, ela pula em você.
Nilah|W Ela esquiva dos ataques básicos. Espere a névoa acabar.|R A ult puxa todos para perto dela.
Nocturne|E Ele amarra você e dá medo. Afaste-se para quebrar.|R A ult tira a visão do seu time e ele voa em alguém.
Nunu|W A bola cresce enquanto rola. Atordoar ou uma parede param.|R A ult demora a carregar. Saia da área.
Olaf|R Controle não funciona nele durante a ult. Afaste-se.|Q Ele quer pegar o machado de volta. Não fique perto dele.
Orianna|R A ult sai da bola, e não dela. Olhe onde a bola está.|Q Ela move a bola e o dano vem junto.
Ornn|E Ele joga para cima se bater numa parede. Lute longe delas.|R A ult volta: a segunda batida é que joga para cima.
Pantheon|W Ele pula e atordoa sem errar. Mantenha distância.|E De frente ele bloqueia tudo. Bata por trás ou espere.
Poppy|E Ela empurra e atordoa contra a parede. Lute longe delas.|W Perto dela os seus avanços param.
Pyke|Q O gancho para no primeiro alvo. Fique atrás dos minions.|R O X executa quem está com pouca vida. Saia do X.
Qiyana|R A ult atordoa perto de parede, rio e mato. Lute em campo aberto.|Q Com a grama ela some, com o rio ela prende.
Quinn|E Ela salta em você e volta para longe. O seu avanço é cortado.|P Alvo marcado toma um ataque mais forte.
Rakan|W O salto demora um pouco para jogar para cima. Saia da área.|R Correndo na ult, ele encanta em quem encostar.
Rammus|E Ele provoca e você é obrigado a bater. Mantenha distância.|W Com ele ligado, bater nele machuca você.
RekSai|W Saindo do chão, ela joga para cima. Afaste-se quando chegar.|E Com a fúria cheia, a mordida é dano verdadeiro.
Rell|W Ela cai em cima e joga para cima. Depois fica a pé e lenta.|R A ult puxa todos em volta. Não fique junto do time.
Renata|R Na ult você bate no seu próprio time. Afaste-se deles.|W Quem ela protege volta por um instante depois de morrer.
Renekton|W Com a fúria cheia, atordoa por mais tempo e quebra escudo.|E Ele avança duas vezes se acertar algo na primeira.
Rengar|P No mato ele pula em você. Ande longe dos arbustos.|R Ele fica invisível e o alvo mais perto vê um aviso.
Riven|Q O terceiro golpe joga para cima. Afaste-se antes dele.|W Atordoa em volta dela. Mantenha distância.
Rumble|Q O fogo dói enquanto você fica na frente dele. Saia pelo lado.|R A ult deixa uma linha de fogo no chão. Saia dela logo.
Ryze|W Prende você se já tiver levado o E antes.|R Ele leva o time todo pelo portal. Olhe o mapa.
Samira|W Ela corta os tiros por um instante. Espere acabar.|R Ela precisa do combo S para a ult. Atordoar corta.
Sejuani|P Quatro acertos do time dela congelam você.|R A ult atordoa mais quanto mais longe vem.
Senna|W A raiz para no primeiro alvo e pega quem está perto.|P Ela cresce com as almas. Quanto mais longo o jogo, mais alcance.
Seraphine|R O charme vai mais longe a cada campeão que toca.|E Se você já estiver lento, ela prende.
Sett|W O soco do meio é dano verdadeiro. Saia para o lado.|E Ele puxa os dois lados e atordoa se pegar gente em ambos.
Shaco|Q Ele some e bate forte pelas costas. Não fique de costas.|W As caixas dão medo. Uma sentinela detectora mostra onde estão.
Shen|E Ele avança e provoca. Atravessa minions.|R A ult dele salva um aliado em qualquer lugar do mapa.
Shyvana|R Virando dragão, ela avança e faz todos fugirem.|E A bola de fogo é forte de dragão. Saia da linha.
Singed|E Ele joga você para trás dele. Mantenha distância.|Q Não corra atrás dele: o veneno fica no caminho.
Sion|Q Quanto mais carrega, mais tempo você fica no ar. Saia da área.|P Depois de morrer ele ainda bate por um tempo. Afaste-se.
Sivir|E O escudo dela segura uma habilidade. Gaste com algo fraco.|Q O bumerangue vai e volta. Saia da linha duas vezes.
Skarner|E Ele empurra até a parede e atordoa. Lute longe delas.|R A ult prende e arrasta até 3. Limpar controle solta.
Smolder|P Ele cresce com acúmulos. É fraco no começo do jogo.|E Voando, ele passa por cima das paredes.
Sona|R A ult atordoa em linha reta. Não fique alinhado com o time.|P O ataque com brilho dói mais ou deixa você fraco ou lento.
Soraka|E Na área dela você fica sem habilidades e pode ficar preso.|W Ela cura gastando a própria vida. Fica fraca sem o Q.
Swain|E A mão volta e prende. Depois ele puxa você.|R Na ult ele se cura perto de vocês. Afaste-se.
Sylas|E A corrente puxa ele até você. Os minions bloqueiam.|R Ele rouba a ult de alguém do seu time.
Syndra|E Ela empurra as esferas, e elas atordoam. Saia da linha delas.|R A ult dói mais com mais esferas no chão.
TahmKench|Q Três acertos e a língua atordoa. Os minions bloqueiam.|R Com 3 acúmulos ele pode engolir você.
Taliyah|E Avançar por cima das pedras atordoa. Ande em vez de pular.|W Ela joga você para o lado que quiser. Continue andando.
Talon|P Três habilidades e um ataque dão um sangramento forte.|R Ele fica invisível e as lâminas voltam nele.
Taric|E O atordoamento demora um pouco. Saia da linha.|R Depois de um tempo, o time dele fica sem tomar dano.
Teemo|Q Cego, os seus ataques básicos erram.|R Cogumelos ficam invisíveis. Uma sentinela detectora mostra.
Thresh|Q O gancho para no primeiro alvo. Fique atrás dos minions.|E Ele empurra ou puxa e corta avanços.
Tristana|E A bomba explode mais forte a cada ataque dela em você.|W Matar ou explodir a bomba devolve o pulo.
Trundle|R Ele rouba a resistência do alvo, geralmente do tanque.|E O pilar corta o seu caminho e empurra.
Tryndamere|R Na ult ele não morre. Afaste-se por 5 segundos.|W De costas para ele, você fica lento.
TwistedFate|W A carta dourada atordoa. Ela aparece em cima da cabeça dele.|R A ult mostra todos e ele se teleporta. Olhe o mapa.
Twitch|Q Ele chega invisível e atira muito rápido ao sair.|E Seis venenos fazem o dano máximo. Afaste-se antes.
Udyr|E Ele corre e atordoa no primeiro ataque. Mantenha distância.|R A tempestade segue em volta dele. Saia da área.
Urgot|E Ele avança e joga você para trás dele.|R Se a broca acertar e você ficar com pouca vida, é execução.
Varus|Q Quanto mais carrega, mais longe e mais forte. Saia da linha.|R A ult prende e se espalha. Afaste-se do seu time.
Vayne|E Ela empurra e atordoa contra a parede. Lute longe delas.|P O terceiro ataque seguido é dano verdadeiro.
Veigar|E A borda da jaula atordoa. Fique parado no meio ou longe.|R A ult dói mais quanto menos vida você tem.
Velkoz|Q O tiro se divide para os lados. Olhe os dois ângulos.|R Atordoar ou empurrar corta a ult.
Vex|P Com o brilho, ela dá medo e corta avanços.|R Se a sombra acertar, ela voa até você. Saia da linha.
Vi|Q O soco carregado atravessa minions. Saia da linha.|R A ult vai até o alvo e nada a para.
Viego|W Carrega e pula em linha reta para atordoar. Ande para o lado.|P Se alguém do seu time morre, ele vira esse campeão e se cura.
Viktor|W O campo atordoa quem fica dentro. Saia logo.|E O laser é uma linha no chão e pode explodir depois.
Vladimir|W Na poça ninguém o atinge. Guarde a sua habilidade forte.|Q Com a barra vermelha, o próximo Q cura e dói muito mais.
Volibear|Q Ele corre e atordoa no ataque. Mantenha distância.|R A ult desliga a torre perto dele por um tempo.
Warwick|R O salto é reto e vai longe. Saia da linha.|P Ele se cura muito com pouca vida.
Xayah|E As penas voltam e prendem. Não fique na linha delas.|R No ar ninguém a atinge, e caem penas em cone.
Xerath|E O atordoamento para no primeiro alvo. Fique atrás dos minions.|R Ele atira de muito longe. Mude de direção a cada tiro.
XinZhao|Q O terceiro ataque joga para cima. Afaste-se antes.|R Na ult ele não toma dano de quem está longe.
Yasuo|W A parede segura todos os tiros. Espere ou dê a volta.|Q O terceiro Q é um tornado. Saia da linha.
Yone|E Ele volta para o corpo no fim. Guarde dano para esse momento.|R A ult é uma linha longa e puxa todos.
Yorick|W A parede prende você. Dá para quebrar com ataques.|R A donzela é forte junto dele. Lute longe dela.
Yunara|R Com a ult, todas as habilidades ficam mais fortes por um tempo.|E Fora da ult, ela não tem avanço para fugir.
Yuumi|W Grudada em alguém, ninguém a mira. Foque quem ela segue.|Q O tiro para no primeiro alvo. Fique atrás dos minions.
Zaahen|W Ele puxa você em linha reta. Saia da linha.|P Ele fica mais forte quanto mais a luta dura.
Zac|E Ele pula de muito longe. Olhe o mato e as paredes.|P Quando morre, vira pedaços. Quebre antes de juntarem.
Zed|R A marca explode no fim. O dano maior vem depois da ult.|W A sombra repete tudo e ele pode trocar de lugar com ela.
Zeri|E Ela salta paredes. Longe delas, foge muito menos.|W Passando por uma parede, vira um laser longo.
Ziggs|W A carga empurra você e também derruba torre com pouca vida.|R A ult dói mais no centro. Saia da área.
Zilean|Q Duas bombas no mesmo lugar atordoam. Afaste-se da primeira.|R A ult dele faz um aliado reviver. Espere acabar.
Zoe|E A bolha dá sono e atravessa paredes. Os minions bloqueiam.|Q Dói mais quanto mais longe vem. Fique atrás dos minions.
Zyra|E As raízes prendem em linha reta. Saia da linha.|P Sementes viram plantas que batem. Pise nelas para quebrar.
`

export interface CounterTip {
  key: 'P' | 'Q' | 'W' | 'E' | 'R'
  text: string
}

let parsed: Map<string, CounterTip[]> | null = null

export function counterTipIds(): string[] {
  return [...tips().keys()]
}

function tips(): Map<string, CounterTip[]> {
  parsed ??= new Map(
    TABLE.trim()
      .split('\n')
      .map((line) => {
        const [id, ...list] = line.split('|')
        return [id, list.map((t) => ({ key: t[0] as CounterTip['key'], text: t.slice(2) }))]
      }),
  )
  return parsed
}

/** Dicas contra o campeão (id do Data Dragon). Lançamento novo, ainda sem dica, devolve lista vazia. */
export function counterTips(championId: string): CounterTip[] {
  return tips().get(championId) ?? []
}
