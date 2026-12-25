/**
 * Conteúdo do tutorial do sistema, nos cinco idiomas. Fonte única: o script
 * tools/gerar-tutorial.cjs grava este texto no grupo MM3.TUTORIAL de cada lang/*.json.
 *
 * Os nomes de botões e abas ficam como [[Grupo.Chave]]: o sistema troca pelo texto da
 * própria interface no idioma do usuário (ACTOR.* e ITEM.* ficam fora do grupo MM3).
 */
const L = (intro, ...items) => (intro ? `<p>${intro}</p>` : '') + (items.length ? `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '');

// Ordem das seções (a mesma de SECTIONS em module/helpers/tutorial.mjs)
const ORDER = ['inicio', 'ficha', 'poderes', 'vantagens', 'ataques', 'area', 'condicoes', 'combate', 'regras', 'limites', 'biblioteca', 'opcoes', 'idiomas'];

const ptbr = {
  Titre:'Tutorial do MnM 3e Automated',
  Botao:'Tutorial',
  Indice:'Índice',
  Fechar:'Fechar',
  Diario:'Salvar como Diário',
  Salvo:'Diário "{name}" criado. Todos os jogadores podem ler.',
  Aviso:'Dica: o botão Tutorial, no diretório de Diários, explica como usar o sistema.',
  inicio:{Titre:'Primeiros passos', Texto:L(
    'O MnM 3e Automated automatiza <b>Mutants & Masterminds 3ª edição</b>: custos de poderes e perícias, ataques, resistência, condições e recuperação são calculados na hora.',
    'Os atores são [[ACTOR.TypePersonnage]], [[ACTOR.TypeVehicule]] e [[ACTOR.TypeQg]]; os itens são [[ITEM.TypePouvoir]], [[ITEM.TypeTalent]], [[ITEM.TypeModificateur]] e [[ITEM.TypeEquipement]].',
    'Crie personagens pela aba Atores, como em qualquer sistema. O token já nasce vinculado: a ficha aberta pelo token e a da aba Atores são a mesma.',
    'Passe o mouse sobre um token e aperte <b>T</b> para marcá-lo como alvo antes de atacar ou de usar um poder.',
    'Algumas ações dependem do mestre conectado: o mestre ativo aplica status em personagens que o jogador não controla, conclui cartões de salvamento e entrega pontos heroicos.'
  )},
  ficha:{Titre:'A ficha do personagem', Texto:L(
    'No cabeçalho da ficha ficam os botões [[POWER.Titre]], [[VANTAGE.Titre]], [[REGRAS.Titre]] e [[EFFORT.Titre]]. As abas são [[TABS.Informations]], [[TABS.CaracComp]], [[TABS.PouvoirsTalentsEquipements]], [[NP.Aba]], [[CONDICAO.Aba]] e [[TABS.Options]].',
    'Clique em uma característica, defesa ou perícia para rolar o d20 já com o total somado. Perícias com usos especiais (por exemplo, Atletismo: Correr ou Escalar) abrem antes um menu para escolher o uso, a CD, circunstâncias e opções.',
    'A barra de pontos de poder mostra o total gasto. O custo de poderes, vantagens e perícias é calculado sozinho.',
    'A aba [[CONDICAO.Aba]] lista as condições do personagem; a aba [[NP.Aba]] confere os limites do nível de poder.',
    'O atalho que pede a CD na rolagem é escolhido nas configurações do sistema ([[SETTING.DCRoll]]).'
  )},
  poderes:{Titre:'Poderes e o construtor', Texto:L(
    null,
    'No fim da lista de poderes, [[BTN.AddPwr]] abre o construtor: escolha o efeito, a graduação, os extras e as falhas e veja o custo total na hora. O nome e o custo base do efeito já vêm sugeridos. Use [[CONSTRUTOR.Personalizado]] para um poder só com custo e modificadores.',
    'Cada efeito tem <b>exclusivos</b>: opções que só existem nele (os do [[POWER.teleporte.Nom]], por exemplo, são diferentes dos de outros efeitos). Os que têm automação mostram um ícone de raio.',
    'Ao abrir um poder, a aba [[CONSTRUTOR.AbaPoder]] tem o construtor e os dados do poder (tipo padrão, alternativo ou dinâmico, ação, alcance e duração). Mudar a graduação, um extra ou o efeito salva sozinho e o custo na ficha acompanha.',
    'A aba [[CONSTRUTOR.AbaDescricao]] guarda descritores, texto e extras ou falhas escritos à mão. A aba [[CONSTRUTOR.AbaAutomacao]] guarda o modelo de ataque, a área, a aflição, o enfraquecer, a imunidade e as variantes de efeito.',
    '[[POUVOIR.Alternatif]]: marque o extra no poder alternativo e ligue-o ao principal; ligar um desliga o outro. Trocar de arranjo mais de uma vez no mesmo turno pede confirmação.',
    '[[VARIABLE.Titre]]: o botão do poder abre o menu para criar poderes na reserva, ativar e desligar. [[VARIABLE.Monter]] cria um poder temporário que some ao trocar. Poderes do Variável só se ligam por esse menu.',
    'O botão [[POWER.Titre]] da ficha lista os poderes que têm uso próprio ([[POWER.teleporte.Nom]], [[POWER.criar.Nom]], [[POWER.absorcao.Nom]], [[POWER.invocar.Nom]] e outros): [[POWER.Utiliser]] executa e mostra o resultado no chat; [[POWER.Montrer]] só mostra o lembrete.'
  )},
  vantagens:{Titre:'Vantagens', Texto:L(
    null,
    '[[BTN.AddTl]] abre o construtor de vantagens: escolha a vantagem, o nome e a graduação. Algumas pedem uma perícia ([[VANTAGE.maestriaPericia.Nom]], [[VANTAGE.esforcoSupremo.Nom]], [[VANTAGE.fascinar.Nom]]) ou um ataque ([[BIBLIOTHEQUE.Critique.Nom]]). A descrição aparece embaixo; Use [[CONSTRUTOR.PersonalizadaV]] para uma vantagem só de texto.',
    'Trocar a vantagem depois, pelo botão Construtor da janela dela, atualiza as regras automáticas.',
    'O botão [[VANTAGE.Titre]] da ficha lista as vantagens com uso: [[VANTAGE.Utiliser]] executa ([[VANTAGE.sorte.Nom]], [[VANTAGE.inspirar.Nom]], [[VANTAGE.lideranca.Nom]], [[VANTAGE.segundaChance.Nom]] e outras) e [[VANTAGE.Montrer]] mostra a descrição no chat.',
    'Vantagens passivas aparecem como opções nas janelas de perícia e de ataque (por exemplo, [[VANTAGE.sortePrincipiante.Nom]] e [[VANTAGE.esforcoSupremo.Nom]]).',
    'Usos que custam ponto heroico descontam da ficha e avisam quando não há pontos.',
    'A vantagem [[VANTAGE.equipamento.Nom]] dá 5 pontos de equipamento por graduação.'
  )},
  ataques:{Titre:'Atacar e resistir', Texto:L(
    null,
    'Marque o alvo (<b>T</b>) e clique no ataque. A mensagem mostra o d20, o total, a defesa do alvo, o acerto, o crítico e os graus de sucesso.',
    'Ataques à distância têm alcance: no alcance médio o ataque sofre −2 e no longo −5. Além do longo, o mestre confirma antes de rolar.',
    'No acerto aparece o <b>cartão de salvamento</b>: uma linha por alvo e por efeito, com o retrato, a defesa e a CD. Clique no d20 da linha para rolar a resistência; a linha trava depois da rolagem. Alt+clique abre a janela de modificador. [[SALVAMENTO.RolarTodos]] (só o mestre) rola todos os pendentes.',
    'Falhar na resistência aplica as condições do grau de falha. O Dano soma ferimentos e, conforme os graus, [[STATUS.Dazed]], [[STATUS.Chanceling]] e [[STATUS.Neutralized]]. A Aflição aplica as condições dos seus três graus e o alvo tenta se recuperar no fim do turno dele.',
    'Extras como [[MODIFICADOR.penetrante.Nom]], [[MODIFICADOR.teleguiado.Nom]], [[MODIFICADOR.ricochetear.Nom]] e [[MODIFICADOR.sonifero.Nom]] são aplicados sozinhos; os demais extras e falhas deixam um lembrete no chat.'
  )},
  area:{Titre:'Efeitos em área', Texto:L(
    null,
    'Poderes com o extra Área ([[AREA.explosao]], [[AREA.cilindro]], [[AREA.nuvem]], [[AREA.cone]], [[AREA.linha]], [[AREA.moldavel]] e [[AREA.percepcao]]) não têm teste de ataque. Ao usar, uma prévia segue o mouse: clique para posicionar (cone e linha pedem a origem e depois a direção). Botão direito ou Esc cancela sem gastar nada.',
    'Alcance Perto sai do usuário na hora, sem clique. À distância, o limite é a graduação × 30 m.',
    'Cada alvo dentro da área recebe no chat o botão da defesa escolhida (CD 10 + graduação). Passar no teste reduz o efeito à metade da graduação; falhar aplica inteira. Com a defesa "Nenhuma", os botões de dano e aflição vêm direto.',
    'A área fica marcada no mapa até o mesmo personagem usar outra.',
    'Moldável e Percepção usam os alvos marcados à mão com <b>T</b>.'
  )},
  condicoes:{Titre:'Condições', Texto:L(
    null,
    'A aba [[CONDICAO.Aba]] mostra as condições ativas com ícone, nome e regra. O quadro "[[CONDICAO.Resumo]]" resume penalidades, defesas, movimento e ações. Escolha uma condição na lista do fim da aba e aplique; o X retira. O token acompanha.',
    'Condições combinadas (como [[STATUS.Exhausted]]) trazem juntas as básicas ([[STATUS.Decreased]], [[STATUS.Slow]]).',
    '[[STATUS.Decreased]] dá −2 e [[STATUS.Disabled]] −5 em testes de perícia, característica, ataque e resistência (não somam). [[STATUS.Prone]] e [[STATUS.Defenseless]] mudam os ataques contra o alvo; acertar um alvo [[STATUS.Defenseless]] é crítico.',
    '[[STATUS.Stunned]], [[STATUS.Asleep]], [[STATUS.Paralysis]], [[STATUS.Neutralized]], [[STATUS.Surprised]], [[STATUS.Enthralled]], [[STATUS.Dying]] e a morte: rolar perícia, ataque ou poder pede confirmação. Testes de defesa rolam direto.',
    '[[STATUS.Dazed]], [[STATUS.Influenced]] e [[STATUS.Controlled]]: o sistema avisa que as ações são limitadas e pede confirmação para uma segunda ação diferente no mesmo turno.',
    '[[STATUS.Dying]]: o teste de Fortitude CD 15 sai ao aplicar e a cada turno. Três graus de falha levam à morte; com [[VANTAGE.duroDeMatar.Nom]], estabiliza sozinho.'
  )},
  combate:{Titre:'No combate', Texto:L(
    null,
    'No rastreador de combate, a linha de quem está no turno mostra "andado / ação de movimento (máx.)". Passar da velocidade avisa que gastou a ação padrão. O mestre zera a contagem clicando na linha; Ctrl+Z devolve o último passo.',
    '[[EFFORT.Titre]]: escolha o benefício no seu turno. No início do próximo turno o mestre pergunta se gasta um ponto heroico; sem gastar, o personagem fica [[STATUS.Tired]], depois [[STATUS.Exhausted]] e [[STATUS.Neutralized]].',
    'As manobras ficam dentro das perícias: [[MANOEUVRE.fintar]] em [[COMPETENCES.Duperie]], [[MANOEUVRE.desmoralizar]] em [[COMPETENCES.Intimidation]], [[MANOEUVRE.agarrar]], [[MANOEUVRE.derrubar]] e [[MANOEUVRE.desarmar]] nas perícias de combate. O menu da perícia abre com a escolha. O status temporário de uma manobra sai no fim do turno de quem a usou, em uma rodada seguinte.',
    '[[MANOEUVRE.defesa]] (vantagem), [[MANOEUVRE.mirarPerto]] e [[REGRAS.Ajudar]] dão bônus de curta duração que o sistema soma sozinho e retira no momento certo.',
    'Aflições, [[STATUS.Dying]] e a absorção de energia também acompanham os turnos do rastreador.'
  )},
  regras:{Titre:'Botão Regras', Texto:L(
    'O botão [[REGRAS.Titre]] da ficha reúne regras do Módulo Básico:',
    '[[REGRAS.Queda]]: dano e CD da queda, com botão de resistência.',
    '[[REGRAS.Equipe]]: cada ajudante marcado rola contra CD 10; o próximo teste do líder soma o bônus.',
    '[[REGRAS.Ajudar]]: o aliado marcado ganha bônus em um ataque, ou em Esquiva e Aparar.',
    '[[REGRAS.EquipeAtaque]] (mestre): combina ataques recentes que acertaram o mesmo alvo com o mesmo efeito e salvamento.',
    '[[REGRAS.Contra]]: teste oposto contra o poder do alvo; vencendo, o poder dele desliga.',
    '[[REGRAS.Perigos]]: calor, frio, fome e sede, sufocamento, vácuo, doença, veneno, radiação e fogo, com CD crescente e condições por grau.'
  )},
  limites:{Titre:'Limites de NP', Texto:L(
    'Defina o nível de poder (NP) no topo da ficha. A aba [[NP.Aba]] mostra cada defesa, ataque + efeito e perícia com valor / limite.',
    'Perícias vão até NP + 10; ataque + efeito até 2 × NP (efeito sem teste de ataque, até o NP); somas de defesas até 2 × NP.',
    'Passou do limite: a linha fica vermelha, a aba ganha um número e o campo do NP ganha contorno vermelho.',
    'Jogadores recebem um aviso quando passam do limite. Personagens só do mestre não são obrigados a seguir os limites.'
  )},
  biblioteca:{Titre:'Biblioteca de itens', Texto:L(
    null,
    'No diretório de Itens, o mestre usa o botão [[BIBLIOTHEQUE.Bouton]] para criar as pastas com poderes, vantagens, modificadores e equipamentos do Módulo Básico, e as pastas de atores com veículos e quartéis-generais. Importar de novo não duplica.',
    'Arrastar um item da biblioteca para a ficha cria o que faz sentido: armas viram ataques com dano e crítico, armaduras e escudos somam às defesas e os pontos de equipamento gastos sobem.',
    'Veículos e QGs arrastados para um personagem viram equipamento, pagos com os pontos de equipamento.',
    'Os itens são criados no idioma do mestre no momento da importação.'
  )},
  opcoes:{Titre:'Configurações do sistema', Texto:L(
    'Em Configurar Configurações → MnM 3e Automated:',
    '<b>[[TEMA.Config]]</b>: as fichas abertas escurecem na hora, só para quem ligou.',
    '<b>[[TOKENS.Config]]</b>: novos personagens nascem com o token vinculado.',
    'Há opções para o tipo de rolagem, o atalho que pede a CD, o cálculo de velocidade, o sistema de medida, o dano cumulativo, a fonte, a cor do menu e o ícone de pausa.'
  )},
  idiomas:{Titre:'Idiomas', Texto:L(
    'O sistema tem textos em português, inglês, francês, espanhol e italiano. Cada pessoa escolhe o idioma nas configurações do próprio Foundry (opção Idioma) e vê tudo no que escolheu.',
    '<b>Muda com o idioma:</b> botões, abas, nomes de efeitos, vantagens e condições, mensagens do chat, avisos e este tutorial.',
    '<b>Não muda:</b> nomes e textos que você mesmo digitou, itens já importados da biblioteca (ficam no idioma de quando foram criados), mensagens antigas do chat e Diários salvos.',
    'As regras seguem o Módulo Básico; fora do português, os nomes são traduções do sistema.'
  )},
};

const en = {
  Titre:'MnM 3e Automated Tutorial',
  Botao:'Tutorial',
  Indice:'Contents',
  Fechar:'Close',
  Diario:'Save as Journal',
  Salvo:'Journal "{name}" created. All players can read it.',
  Aviso:'Tip: the Tutorial button in the Journal directory explains how to use the system.',
  inicio:{Titre:'Getting started', Texto:L(
    'MnM 3e Automated automates <b>Mutants & Masterminds 3rd edition</b>: power and skill costs, attacks, resistance, conditions and recovery are worked out for you.',
    'Actors are [[ACTOR.TypePersonnage]], [[ACTOR.TypeVehicule]] and [[ACTOR.TypeQg]]; items are [[ITEM.TypePouvoir]], [[ITEM.TypeTalent]], [[ITEM.TypeModificateur]] and [[ITEM.TypeEquipement]].',
    'Create characters in the Actors tab as usual. Tokens are linked from the start: the sheet opened from the token and the one in the Actors tab are the same.',
    'Hover over a token and press <b>T</b> to target it before attacking or using a power.',
    'Some actions need the GM online: the active GM applies statuses to characters a player does not control, finishes saving throw cards and hands out hero points.'
  )},
  ficha:{Titre:'The character sheet', Texto:L(
    'The sheet header has the [[POWER.Titre]], [[VANTAGE.Titre]], [[REGRAS.Titre]] and [[EFFORT.Titre]] buttons. The tabs are [[TABS.Informations]], [[TABS.CaracComp]], [[TABS.PouvoirsTalentsEquipements]], [[NP.Aba]], [[CONDICAO.Aba]] and [[TABS.Options]].',
    'Click an ability, defense or skill to roll the d20 with the total already added. Skills with special uses (for example, Athletics: Run or Climb) first open a menu to pick the use, the DC, circumstances and options.',
    'The power point bar shows the total spent. The cost of powers, advantages and skills is calculated automatically.',
    'The [[CONDICAO.Aba]] tab lists the character\'s conditions; the [[NP.Aba]] tab checks the power level limits.',
    'The shortcut that asks for the DC when rolling is chosen in the system settings ([[SETTING.DCRoll]]).'
  )},
  poderes:{Titre:'Powers and the builder', Texto:L(
    null,
    'At the end of the power list, [[BTN.AddPwr]] opens the builder: pick the effect, rank, extras and flaws and see the total cost right away. The effect\'s name and base cost are suggested for you. Use [[CONSTRUTOR.Personalizado]] for a power with only cost and modifiers.',
    'Each effect has <b>exclusives</b>: options that only exist for it (those of [[POWER.teleporte.Nom]], for example, differ from those of other effects). Those with automation show a lightning icon.',
    'When you open a power, the [[CONSTRUTOR.AbaPoder]] tab has the builder and the power data (standard, alternate or dynamic type, action, range and duration). Changing the rank, an extra or the effect saves by itself and the cost on the character sheet follows.',
    'The [[CONSTRUTOR.AbaDescricao]] tab holds descriptors, text and hand-written extras or flaws. The [[CONSTRUTOR.AbaAutomacao]] tab holds the attack model, area, affliction, weaken, immunity and effect variants.',
    '[[POUVOIR.Alternatif]]: tick the extra on the alternate power and link it to the main one; turning one on turns the other off. Switching arrangement more than once in the same turn asks for confirmation.',
    '[[VARIABLE.Titre]]: the power\'s button opens the menu to create powers in the pool, activate and switch off. [[VARIABLE.Monter]] creates a temporary power that disappears when you switch. Powers of the Variable can only be turned on from that menu.',
    'The [[POWER.Titre]] button on the sheet lists powers with their own use ([[POWER.teleporte.Nom]], [[POWER.criar.Nom]], [[POWER.absorcao.Nom]], [[POWER.invocar.Nom]] and others): [[POWER.Utiliser]] runs it and posts the result in chat; [[POWER.Montrer]] only shows the reminder.'
  )},
  vantagens:{Titre:'Advantages', Texto:L(
    null,
    '[[BTN.AddTl]] opens the advantage builder: pick the advantage, name and rank. Some ask for a skill ([[VANTAGE.maestriaPericia.Nom]], [[VANTAGE.esforcoSupremo.Nom]], [[VANTAGE.fascinar.Nom]]) or an attack ([[BIBLIOTHEQUE.Critique.Nom]]). The description shows below; Use [[CONSTRUTOR.PersonalizadaV]] for a text-only advantage.',
    'Changing the advantage later, with the Builder button on its window, updates the automatic rules.',
    'The [[VANTAGE.Titre]] button on the sheet lists advantages with a use: [[VANTAGE.Utiliser]] runs it ([[VANTAGE.sorte.Nom]], [[VANTAGE.inspirar.Nom]], [[VANTAGE.lideranca.Nom]], [[VANTAGE.segundaChance.Nom]] and others) and [[VANTAGE.Montrer]] shows the description in chat.',
    'Passive advantages show up as options in the skill and attack windows (for example, [[VANTAGE.sortePrincipiante.Nom]] and [[VANTAGE.esforcoSupremo.Nom]]).',
    'Uses that cost a hero point deduct it from the sheet and warn when there are none.',
    'The [[VANTAGE.equipamento.Nom]] advantage gives 5 equipment points per rank.'
  )},
  ataques:{Titre:'Attacking and resisting', Texto:L(
    null,
    'Target (<b>T</b>) and click the attack. The message shows the d20, the total, the target\'s defense, the hit, the critical and the degrees of success.',
    'Ranged attacks have range: at medium range the attack takes −2 and at long range −5. Beyond long range, the GM confirms before it rolls.',
    'On a hit, the <b>saving throw card</b> appears: one line per target and per effect, with the portrait, the defense and the DC. Click the line\'s d20 to roll the resistance; the line locks after the roll. Alt+click opens the modifier window. [[SALVAMENTO.RolarTodos]] (GM only) rolls all pending ones.',
    'Failing the resistance applies the conditions of the failure degree. Damage adds wounds and, by degree, [[STATUS.Dazed]], [[STATUS.Chanceling]] and [[STATUS.Neutralized]]. Affliction applies the conditions of its three degrees and the target tries to recover at the end of their turn.',
    'Extras such as [[MODIFICADOR.penetrante.Nom]], [[MODIFICADOR.teleguiado.Nom]], [[MODIFICADOR.ricochetear.Nom]] and [[MODIFICADOR.sonifero.Nom]] are applied by themselves; other extras and flaws leave a reminder in chat.'
  )},
  area:{Titre:'Area effects', Texto:L(
    null,
    'Powers with the Area extra ([[AREA.explosao]], [[AREA.cilindro]], [[AREA.nuvem]], [[AREA.cone]], [[AREA.linha]], [[AREA.moldavel]] and [[AREA.percepcao]]) have no attack roll. When used, a preview follows the mouse: click to place it (cone and line ask for the origin and then the direction). Right-click or Esc cancels without spending anything.',
    'Close range comes out of the user right away, with no click. At a distance, the limit is rank × 30 m.',
    'Each target inside the area gets the button for the chosen defense in chat (DC 10 + rank). Passing the check halves the effect rank; failing applies it in full. With the "None" defense, the damage and affliction buttons come straight away.',
    'The area stays marked on the map until the same character uses another one.',
    'Shapeable and Perception use the targets you mark by hand with <b>T</b>.'
  )},
  condicoes:{Titre:'Conditions', Texto:L(
    null,
    'The [[CONDICAO.Aba]] tab shows active conditions with icon, name and rule. The "[[CONDICAO.Resumo]]" box sums up penalties, defenses, movement and actions. Pick a condition from the list at the bottom of the tab and apply it; the X removes it. The token follows.',
    'Combined conditions (such as [[STATUS.Exhausted]]) bring their basic ones along ([[STATUS.Decreased]], [[STATUS.Slow]]).',
    '[[STATUS.Decreased]] gives −2 and [[STATUS.Disabled]] −5 on skill, ability, attack and resistance checks (they do not stack). [[STATUS.Prone]] and [[STATUS.Defenseless]] change attacks against the target; hitting a [[STATUS.Defenseless]] target is a critical.',
    '[[STATUS.Stunned]], [[STATUS.Asleep]], [[STATUS.Paralysis]], [[STATUS.Neutralized]], [[STATUS.Surprised]], [[STATUS.Enthralled]], [[STATUS.Dying]] and death: rolling a skill, attack or power asks for confirmation. Defense checks roll straight away.',
    '[[STATUS.Dazed]], [[STATUS.Influenced]] and [[STATUS.Controlled]]: the system warns that actions are limited and asks for confirmation for a second, different action in the same turn.',
    '[[STATUS.Dying]]: the Fortitude DC 15 check comes out when applied and every turn. Three degrees of failure lead to death; with [[VANTAGE.duroDeMatar.Nom]], the character stabilizes on their own.'
  )},
  combate:{Titre:'In combat', Texto:L(
    null,
    'In the combat tracker, the row of whoever has the turn shows "walked / move action (max.)". Going over the speed warns that the standard action was used. The GM resets the count by clicking the row; Ctrl+Z gives back the last step.',
    '[[EFFORT.Titre]]: choose the benefit on your turn. At the start of the next turn the GM asks whether to spend a hero point; if not spent, the character becomes [[STATUS.Tired]], then [[STATUS.Exhausted]] and [[STATUS.Neutralized]].',
    'Maneuvers live inside the skills: [[MANOEUVRE.fintar]] in [[COMPETENCES.Duperie]], [[MANOEUVRE.desmoralizar]] in [[COMPETENCES.Intimidation]], [[MANOEUVRE.agarrar]], [[MANOEUVRE.derrubar]] and [[MANOEUVRE.desarmar]] in the combat skills. The skill menu opens with the choice. A maneuver\'s temporary status ends at the end of the user\'s turn, in a later round.',
    '[[MANOEUVRE.defesa]] (advantage), [[MANOEUVRE.mirarPerto]] and [[REGRAS.Ajudar]] give short-lived bonuses that the system adds by itself and removes at the right moment.',
    'Afflictions, [[STATUS.Dying]] and energy absorption also follow the tracker\'s turns.'
  )},
  regras:{Titre:'Rules button', Texto:L(
    'The [[REGRAS.Titre]] button on the sheet gathers rules from the Core Book:',
    '[[REGRAS.Queda]]: fall damage and DC, with a resistance button.',
    '[[REGRAS.Equipe]]: each marked helper rolls against DC 10; the leader\'s next check adds the bonus.',
    '[[REGRAS.Ajudar]]: the marked ally gets a bonus on an attack, or on Dodge and Parry.',
    '[[REGRAS.EquipeAtaque]] (GM): combines recent attacks that hit the same target with the same effect and save.',
    '[[REGRAS.Contra]]: opposed check against the target\'s power; winning turns their power off.',
    '[[REGRAS.Perigos]]: heat, cold, hunger and thirst, suffocation, vacuum, disease, poison, radiation and fire, with rising DCs and conditions by degree.'
  )},
  limites:{Titre:'Power level limits', Texto:L(
    'Set the power level (PL) at the top of the sheet. The [[NP.Aba]] tab shows each defense, attack + effect and skill with value / limit.',
    'Skills go up to PL + 10; attack + effect up to 2 × PL (effect with no attack roll, up to PL); sums of defenses up to 2 × PL.',
    'Over the limit: the line turns red, the tab gets a number and the PL field gets a red outline.',
    'Players get a warning when they pass the limit. GM-only characters are not required to follow the limits.'
  )},
  biblioteca:{Titre:'Item library', Texto:L(
    null,
    'In the Items directory, the GM uses the [[BIBLIOTHEQUE.Bouton]] button to create the folders with the Core Book powers, advantages, modifiers and equipment, and the actor folders with vehicles and headquarters. Importing again does not duplicate.',
    'Dragging a library item onto a sheet creates what makes sense: weapons become attacks with damage and critical, armor and shields add to defenses and the equipment points used go up.',
    'Vehicles and headquarters dragged onto a character become equipment, paid for with equipment points.',
    'Items are created in the GM\'s language at the time of import.'
  )},
  opcoes:{Titre:'System settings', Texto:L(
    'In Configure Settings → MnM 3e Automated:',
    '<b>[[TEMA.Config]]</b>: open sheets darken right away, only for whoever turned it on.',
    '<b>[[TOKENS.Config]]</b>: new characters are created with a linked token.',
    'There are options for the dice roll type, the shortcut that asks for the DC, speed calculation, measurement system, stacked damage, font, menu color and pause icon.'
  )},
  idiomas:{Titre:'Languages', Texto:L(
    'The system has texts in Portuguese, English, French, Spanish and Italian. Each person picks the language in their own Foundry settings (Language option) and sees everything in the one they chose.',
    '<b>Changes with the language:</b> buttons, tabs, names of effects, advantages and conditions, chat messages, warnings and this tutorial.',
    '<b>Does not change:</b> names and texts you typed yourself, items already imported from the library (they stay in the language they were created in), old chat messages and saved Journals.',
    'The rules follow the Core Book; outside Portuguese, the names are translations made by the system.'
  )},
};

const es = {
  Titre:'Tutorial de MnM 3e Automated',
  Botao:'Tutorial',
  Indice:'Índice',
  Fechar:'Cerrar',
  Diario:'Guardar como Diario',
  Salvo:'Diario "{name}" creado. Todos los jugadores pueden leerlo.',
  Aviso:'Consejo: el botón Tutorial, en el directorio de Diarios, explica cómo usar el sistema.',
  inicio:{Titre:'Primeros pasos', Texto:L(
    'MnM 3e Automated automatiza <b>Mutants & Masterminds 3.ª edición</b>: los costes de poderes y habilidades, los ataques, la resistencia, las condiciones y la recuperación se calculan al instante.',
    'Los actores son [[ACTOR.TypePersonnage]], [[ACTOR.TypeVehicule]] y [[ACTOR.TypeQg]]; los objetos son [[ITEM.TypePouvoir]], [[ITEM.TypeTalent]], [[ITEM.TypeModificateur]] y [[ITEM.TypeEquipement]].',
    'Crea personajes en la pestaña Actores, como siempre. El token nace vinculado: la ficha abierta desde el token y la de la pestaña Actores son la misma.',
    'Pasa el ratón sobre un token y pulsa <b>T</b> para marcarlo como objetivo antes de atacar o usar un poder.',
    'Algunas acciones necesitan al director conectado: el director activo aplica estados a personajes que el jugador no controla, termina las tarjetas de salvación y entrega puntos de héroe.'
  )},
  ficha:{Titre:'La ficha del personaje', Texto:L(
    'En la cabecera de la ficha están los botones [[POWER.Titre]], [[VANTAGE.Titre]], [[REGRAS.Titre]] y [[EFFORT.Titre]]. Las pestañas son [[TABS.Informations]], [[TABS.CaracComp]], [[TABS.PouvoirsTalentsEquipements]], [[NP.Aba]], [[CONDICAO.Aba]] y [[TABS.Options]].',
    'Pulsa una característica, defensa o habilidad para tirar el d20 con el total ya sumado. Las habilidades con usos especiales (por ejemplo, Atletismo: Correr o Trepar) abren antes un menú para elegir el uso, la CD, las circunstancias y las opciones.',
    'La barra de puntos de poder muestra el total gastado. El coste de poderes, ventajas y habilidades se calcula solo.',
    'La pestaña [[CONDICAO.Aba]] lista las condiciones del personaje; la pestaña [[NP.Aba]] comprueba los límites del nivel de poder.',
    'El atajo que pide la CD al tirar se elige en los ajustes del sistema ([[SETTING.DCRoll]]).'
  )},
  poderes:{Titre:'Poderes y el constructor', Texto:L(
    null,
    'Al final de la lista de poderes, [[BTN.AddPwr]] abre el constructor: elige el efecto, el rango, los extras y los defectos y ve el coste total al momento. El nombre y el coste base del efecto ya vienen sugeridos. Usa [[CONSTRUTOR.Personalizado]] para un poder solo con coste y modificadores.',
    'Cada efecto tiene <b>exclusivos</b>: opciones que solo existen en él (los de [[POWER.teleporte.Nom]], por ejemplo, son distintos de los de otros efectos). Los que tienen automatización muestran un icono de rayo.',
    'Al abrir un poder, la pestaña [[CONSTRUTOR.AbaPoder]] tiene el constructor y los datos del poder (tipo estándar, alternativo o dinámico, acción, alcance y duración). Cambiar el rango, un extra o el efecto se guarda solo y el coste en la ficha lo acompaña.',
    'La pestaña [[CONSTRUTOR.AbaDescricao]] guarda descriptores, texto y extras o defectos escritos a mano. La pestaña [[CONSTRUTOR.AbaAutomacao]] guarda el modelo de ataque, el área, la aflicción, el debilitar, la inmunidad y las variantes de efecto.',
    '[[POUVOIR.Alternatif]]: marca el extra en el poder alternativo y vincúlalo al principal; encender uno apaga el otro. Cambiar de arreglo más de una vez en el mismo turno pide confirmación.',
    '[[VARIABLE.Titre]]: el botón del poder abre el menú para crear poderes en la reserva, activar y apagar. [[VARIABLE.Monter]] crea un poder temporal que desaparece al cambiar. Los poderes del Variable solo se encienden desde ese menú.',
    'El botón [[POWER.Titre]] de la ficha lista los poderes con uso propio ([[POWER.teleporte.Nom]], [[POWER.criar.Nom]], [[POWER.absorcao.Nom]], [[POWER.invocar.Nom]] y otros): [[POWER.Utiliser]] lo ejecuta y muestra el resultado en el chat; [[POWER.Montrer]] solo muestra el recordatorio.'
  )},
  vantagens:{Titre:'Ventajas', Texto:L(
    null,
    '[[BTN.AddTl]] abre el constructor de ventajas: elige la ventaja, el nombre y el rango. Algunas piden una habilidad ([[VANTAGE.maestriaPericia.Nom]], [[VANTAGE.esforcoSupremo.Nom]], [[VANTAGE.fascinar.Nom]]) o un ataque ([[BIBLIOTHEQUE.Critique.Nom]]). La descripción aparece abajo; Usa [[CONSTRUTOR.PersonalizadaV]] para una ventaja solo de texto.',
    'Cambiar la ventaja después, con el botón Constructor de su ventana, actualiza las reglas automáticas.',
    'El botón [[VANTAGE.Titre]] de la ficha lista las ventajas con uso: [[VANTAGE.Utiliser]] la ejecuta ([[VANTAGE.sorte.Nom]], [[VANTAGE.inspirar.Nom]], [[VANTAGE.lideranca.Nom]], [[VANTAGE.segundaChance.Nom]] y otras) y [[VANTAGE.Montrer]] muestra la descripción en el chat.',
    'Las ventajas pasivas aparecen como opciones en las ventanas de habilidad y de ataque (por ejemplo, [[VANTAGE.sortePrincipiante.Nom]] y [[VANTAGE.esforcoSupremo.Nom]]).',
    'Los usos que cuestan un punto de héroe lo descuentan de la ficha y avisan cuando no quedan.',
    'La ventaja [[VANTAGE.equipamento.Nom]] da 5 puntos de equipo por rango.'
  )},
  ataques:{Titre:'Atacar y resistir', Texto:L(
    null,
    'Marca el objetivo (<b>T</b>) y pulsa el ataque. El mensaje muestra el d20, el total, la defensa del objetivo, el impacto, el crítico y los grados de éxito.',
    'Los ataques a distancia tienen alcance: en alcance medio el ataque sufre −2 y en largo −5. Más allá del largo, el director confirma antes de tirar.',
    'Al impactar aparece la <b>tarjeta de salvación</b>: una línea por objetivo y por efecto, con el retrato, la defensa y la CD. Pulsa el d20 de la línea para tirar la resistencia; la línea se bloquea tras la tirada. Alt+clic abre la ventana de modificador. [[SALVAMENTO.RolarTodos]] (solo el director) tira todas las pendientes.',
    'Fallar la resistencia aplica las condiciones del grado de fallo. El Daño suma heridas y, según los grados, [[STATUS.Dazed]], [[STATUS.Chanceling]] y [[STATUS.Neutralized]]. La Aflicción aplica las condiciones de sus tres grados y el objetivo intenta recuperarse al final de su turno.',
    'Extras como [[MODIFICADOR.penetrante.Nom]], [[MODIFICADOR.teleguiado.Nom]], [[MODIFICADOR.ricochetear.Nom]] y [[MODIFICADOR.sonifero.Nom]] se aplican solos; los demás extras y defectos dejan un recordatorio en el chat.'
  )},
  area:{Titre:'Efectos de área', Texto:L(
    null,
    'Los poderes con el extra Área ([[AREA.explosao]], [[AREA.cilindro]], [[AREA.nuvem]], [[AREA.cone]], [[AREA.linha]], [[AREA.moldavel]] y [[AREA.percepcao]]) no tienen tirada de ataque. Al usarlos, una vista previa sigue al ratón: pulsa para colocarla (cono y línea piden el origen y luego la dirección). Clic derecho o Esc cancela sin gastar nada.',
    'El alcance Cercano sale del usuario al instante, sin clic. A distancia, el límite es el rango × 30 m.',
    'Cada objetivo dentro del área recibe en el chat el botón de la defensa elegida (CD 10 + rango). Superar la tirada reduce el efecto a la mitad del rango; fallar lo aplica entero. Con la defensa "Ninguna", los botones de daño y aflicción vienen directos.',
    'El área queda marcada en el mapa hasta que el mismo personaje use otra.',
    'Moldeable y Percepción usan los objetivos que marcas a mano con <b>T</b>.'
  )},
  condicoes:{Titre:'Condiciones', Texto:L(
    null,
    'La pestaña [[CONDICAO.Aba]] muestra las condiciones activas con icono, nombre y regla. El cuadro "[[CONDICAO.Resumo]]" resume penalizaciones, defensas, movimiento y acciones. Elige una condición en la lista del final de la pestaña y aplícala; la X la quita. El token la acompaña.',
    'Las condiciones combinadas (como [[STATUS.Exhausted]]) traen juntas las básicas ([[STATUS.Decreased]], [[STATUS.Slow]]).',
    '[[STATUS.Decreased]] da −2 y [[STATUS.Disabled]] −5 en tiradas de habilidad, característica, ataque y resistencia (no se acumulan). [[STATUS.Prone]] y [[STATUS.Defenseless]] cambian los ataques contra el objetivo; impactar a un objetivo [[STATUS.Defenseless]] es crítico.',
    '[[STATUS.Stunned]], [[STATUS.Asleep]], [[STATUS.Paralysis]], [[STATUS.Neutralized]], [[STATUS.Surprised]], [[STATUS.Enthralled]], [[STATUS.Dying]] y la muerte: tirar habilidad, ataque o poder pide confirmación. Las tiradas de defensa se hacen directas.',
    '[[STATUS.Dazed]], [[STATUS.Influenced]] y [[STATUS.Controlled]]: el sistema avisa de que las acciones son limitadas y pide confirmación para una segunda acción distinta en el mismo turno.',
    '[[STATUS.Dying]]: la tirada de Fortaleza CD 15 sale al aplicarlo y en cada turno. Tres grados de fallo llevan a la muerte; con [[VANTAGE.duroDeMatar.Nom]], se estabiliza solo.'
  )},
  combate:{Titre:'En combate', Texto:L(
    null,
    'En el rastreador de combate, la fila de quien tiene el turno muestra "recorrido / acción de movimiento (máx.)". Pasarse de la velocidad avisa de que se gastó la acción estándar. El director pone la cuenta a cero pulsando la fila; Ctrl+Z devuelve el último paso.',
    '[[EFFORT.Titre]]: elige el beneficio en tu turno. Al inicio del siguiente turno el director pregunta si se gasta un punto de héroe; si no, el personaje queda [[STATUS.Tired]], luego [[STATUS.Exhausted]] y [[STATUS.Neutralized]].',
    'Las maniobras están dentro de las habilidades: [[MANOEUVRE.fintar]] en [[COMPETENCES.Duperie]], [[MANOEUVRE.desmoralizar]] en [[COMPETENCES.Intimidation]], [[MANOEUVRE.agarrar]], [[MANOEUVRE.derrubar]] y [[MANOEUVRE.desarmar]] en las habilidades de combate. El menú de la habilidad se abre con la elección. El estado temporal de una maniobra termina al final del turno de quien la usó, en una ronda posterior.',
    '[[MANOEUVRE.defesa]] (ventaja), [[MANOEUVRE.mirarPerto]] y [[REGRAS.Ajudar]] dan bonificadores de corta duración que el sistema suma solo y retira en el momento justo.',
    'Las aflicciones, [[STATUS.Dying]] y la absorción de energía también siguen los turnos del rastreador.'
  )},
  regras:{Titre:'Botón Reglas', Texto:L(
    'El botón [[REGRAS.Titre]] de la ficha reúne reglas del Libro Básico:',
    '[[REGRAS.Queda]]: daño y CD de la caída, con botón de resistencia.',
    '[[REGRAS.Equipe]]: cada ayudante marcado tira contra CD 10; la siguiente tirada del líder suma el bonificador.',
    '[[REGRAS.Ajudar]]: el aliado marcado recibe un bonificador en un ataque, o en Esquiva y Parada.',
    '[[REGRAS.EquipeAtaque]] (director): combina ataques recientes que impactaron al mismo objetivo con el mismo efecto y salvación.',
    '[[REGRAS.Contra]]: tirada opuesta contra el poder del objetivo; si ganas, su poder se apaga.',
    '[[REGRAS.Perigos]]: calor, frío, hambre y sed, asfixia, vacío, enfermedad, veneno, radiación y fuego, con CD creciente y condiciones por grado.'
  )},
  limites:{Titre:'Límites de NP', Texto:L(
    'Define el nivel de poder (NP) en la parte superior de la ficha. La pestaña [[NP.Aba]] muestra cada defensa, ataque + efecto y habilidad con valor / límite.',
    'Las habilidades llegan a NP + 10; ataque + efecto a 2 × NP (efecto sin tirada de ataque, hasta el NP); las sumas de defensas a 2 × NP.',
    'Si se pasa del límite: la línea se pone roja, la pestaña muestra un número y el campo del NP tiene un contorno rojo.',
    'Los jugadores reciben un aviso al pasarse del límite. Los personajes solo del director no están obligados a respetar los límites.'
  )},
  biblioteca:{Titre:'Biblioteca de objetos', Texto:L(
    null,
    'En el directorio de Objetos, el director usa el botón [[BIBLIOTHEQUE.Bouton]] para crear las carpetas con poderes, ventajas, modificadores y equipo del Libro Básico, y las carpetas de actores con vehículos y cuarteles generales. Importar de nuevo no duplica.',
    'Arrastrar un objeto de la biblioteca a la ficha crea lo que corresponde: las armas se convierten en ataques con daño y crítico, las armaduras y escudos suman a las defensas y los puntos de equipo gastados suben.',
    'Los vehículos y cuarteles generales arrastrados a un personaje se convierten en equipo, pagado con puntos de equipo.',
    'Los objetos se crean en el idioma del director en el momento de la importación.'
  )},
  opcoes:{Titre:'Ajustes del sistema', Texto:L(
    'En Configurar ajustes → MnM 3e Automated:',
    '<b>[[TEMA.Config]]</b>: las fichas abiertas se oscurecen al instante, solo para quien lo activó.',
    '<b>[[TOKENS.Config]]</b>: los personajes nuevos nacen con el token vinculado.',
    'Hay opciones para el tipo de tirada, el atajo que pide la CD, el cálculo de velocidad, el sistema de medida, el daño acumulativo, la fuente, el color del menú y el icono de pausa.'
  )},
  idiomas:{Titre:'Idiomas', Texto:L(
    'El sistema tiene textos en portugués, inglés, francés, español e italiano. Cada persona elige el idioma en los ajustes de su propio Foundry (opción Idioma) y lo ve todo en el que eligió.',
    '<b>Cambia con el idioma:</b> botones, pestañas, nombres de efectos, ventajas y condiciones, mensajes del chat, avisos y este tutorial.',
    '<b>No cambia:</b> nombres y textos que escribiste tú, objetos ya importados de la biblioteca (quedan en el idioma en que se crearon), mensajes antiguos del chat y Diarios guardados.',
    'Las reglas siguen el Libro Básico; fuera del portugués, los nombres son traducciones hechas por el sistema.'
  )},
};

const fr = {
  Titre:'Tutoriel de MnM 3e Automated',
  Botao:'Tutoriel',
  Indice:'Sommaire',
  Fechar:'Fermer',
  Diario:'Enregistrer comme Journal',
  Salvo:'Journal « {name} » créé. Tous les joueurs peuvent le lire.',
  Aviso:'Astuce : le bouton Tutoriel, dans le répertoire des Journaux, explique comment utiliser le système.',
  inicio:{Titre:'Premiers pas', Texto:L(
    'MnM 3e Automated automatise <b>Mutants & Masterminds 3e édition</b> : les coûts des pouvoirs et des compétences, les attaques, la résistance, les états et la récupération sont calculés pour vous.',
    'Les acteurs sont [[ACTOR.TypePersonnage]], [[ACTOR.TypeVehicule]] et [[ACTOR.TypeQg]] ; les objets sont [[ITEM.TypePouvoir]], [[ITEM.TypeTalent]], [[ITEM.TypeModificateur]] et [[ITEM.TypeEquipement]].',
    'Créez les personnages dans l\'onglet Acteurs, comme d\'habitude. Le jeton naît lié : la fiche ouverte depuis le jeton et celle de l\'onglet Acteurs sont la même.',
    'Survolez un jeton et appuyez sur <b>T</b> pour le cibler avant d\'attaquer ou d\'utiliser un pouvoir.',
    'Certaines actions demandent un MJ connecté : le MJ actif applique des états aux personnages que le joueur ne contrôle pas, termine les cartes de sauvegarde et distribue les points héroïques.'
  )},
  ficha:{Titre:'La fiche de personnage', Texto:L(
    'L\'en-tête de la fiche contient les boutons [[POWER.Titre]], [[VANTAGE.Titre]], [[REGRAS.Titre]] et [[EFFORT.Titre]]. Les onglets sont [[TABS.Informations]], [[TABS.CaracComp]], [[TABS.PouvoirsTalentsEquipements]], [[NP.Aba]], [[CONDICAO.Aba]] et [[TABS.Options]].',
    'Cliquez sur une caractéristique, une défense ou une compétence pour lancer le d20 avec le total déjà additionné. Les compétences aux usages spéciaux (par exemple, Athlétisme : Courir ou Escalader) ouvrent d\'abord un menu pour choisir l\'usage, le DD, les circonstances et les options.',
    'La barre de points de pouvoir montre le total dépensé. Le coût des pouvoirs, des avantages et des compétences est calculé automatiquement.',
    'L\'onglet [[CONDICAO.Aba]] liste les états du personnage ; l\'onglet [[NP.Aba]] vérifie les limites du niveau de puissance.',
    'Le raccourci qui demande le DD au lancer se choisit dans les paramètres du système ([[SETTING.DCRoll]]).'
  )},
  poderes:{Titre:'Pouvoirs et le constructeur', Texto:L(
    null,
    'À la fin de la liste des pouvoirs, [[BTN.AddPwr]] ouvre le constructeur : choisissez l\'effet, le rang, les extras et les défauts et voyez le coût total tout de suite. Le nom et le coût de base de l\'effet sont déjà proposés. Utilisez [[CONSTRUTOR.Personalizado]] pour un pouvoir avec seulement un coût et des modificateurs.',
    'Chaque effet a des <b>exclusifs</b> : des options qui n\'existent que pour lui (ceux de [[POWER.teleporte.Nom]], par exemple, diffèrent de ceux d\'autres effets). Ceux qui sont automatisés montrent une icône d\'éclair.',
    'À l\'ouverture d\'un pouvoir, l\'onglet [[CONSTRUTOR.AbaPoder]] contient le constructeur et les données du pouvoir (type standard, alternatif ou dynamique, action, portée et durée). Changer le rang, un extra ou l\'effet enregistre tout seul et le coût sur la fiche suit.',
    'L\'onglet [[CONSTRUTOR.AbaDescricao]] garde les descripteurs, le texte et les extras ou défauts écrits à la main. L\'onglet [[CONSTRUTOR.AbaAutomacao]] garde le modèle d\'attaque, la zone, l\'affliction, l\'affaiblissement, l\'immunité et les variantes d\'effet.',
    '[[POUVOIR.Alternatif]] : cochez l\'extra sur le pouvoir alternatif et liez-le au principal ; en allumer un éteint l\'autre. Changer d\'arrangement plus d\'une fois dans le même tour demande une confirmation.',
    '[[VARIABLE.Titre]] : le bouton du pouvoir ouvre le menu pour créer des pouvoirs dans la réserve, activer et éteindre. [[VARIABLE.Monter]] crée un pouvoir temporaire qui disparaît au changement. Les pouvoirs du Variable ne s\'allument que par ce menu.',
    'Le bouton [[POWER.Titre]] de la fiche liste les pouvoirs ayant un usage propre ([[POWER.teleporte.Nom]], [[POWER.criar.Nom]], [[POWER.absorcao.Nom]], [[POWER.invocar.Nom]] et d\'autres) : [[POWER.Utiliser]] l\'exécute et affiche le résultat dans le chat ; [[POWER.Montrer]] affiche seulement le rappel.'
  )},
  vantagens:{Titre:'Avantages', Texto:L(
    null,
    '[[BTN.AddTl]] ouvre le constructeur d\'avantages : choisissez l\'avantage, le nom et le rang. Certains demandent une compétence ([[VANTAGE.maestriaPericia.Nom]], [[VANTAGE.esforcoSupremo.Nom]], [[VANTAGE.fascinar.Nom]]) ou une attaque ([[BIBLIOTHEQUE.Critique.Nom]]). La description s\'affiche en dessous ; Utilisez [[CONSTRUTOR.PersonalizadaV]] pour un avantage avec du texte seulement.',
    'Changer l\'avantage plus tard, avec le bouton Constructeur de sa fenêtre, met à jour les règles automatiques.',
    'Le bouton [[VANTAGE.Titre]] de la fiche liste les avantages avec un usage : [[VANTAGE.Utiliser]] l\'exécute ([[VANTAGE.sorte.Nom]], [[VANTAGE.inspirar.Nom]], [[VANTAGE.lideranca.Nom]], [[VANTAGE.segundaChance.Nom]] et d\'autres) et [[VANTAGE.Montrer]] affiche la description dans le chat.',
    'Les avantages passifs apparaissent comme options dans les fenêtres de compétence et d\'attaque (par exemple, [[VANTAGE.sortePrincipiante.Nom]] et [[VANTAGE.esforcoSupremo.Nom]]).',
    'Les usages qui coûtent un point héroïque le retirent de la fiche et avertissent quand il n\'y en a plus.',
    'L\'avantage [[VANTAGE.equipamento.Nom]] donne 5 points d\'équipement par rang.'
  )},
  ataques:{Titre:'Attaquer et résister', Texto:L(
    null,
    'Ciblez (<b>T</b>) et cliquez sur l\'attaque. Le message montre le d20, le total, la défense de la cible, la touche, le critique et les degrés de réussite.',
    'Les attaques à distance ont une portée : à portée moyenne l\'attaque subit −2 et à longue portée −5. Au-delà de la longue, le MJ confirme avant le jet.',
    'Sur une touche apparaît la <b>carte de sauvegarde</b> : une ligne par cible et par effet, avec le portrait, la défense et le DD. Cliquez sur le d20 de la ligne pour lancer la résistance ; la ligne se verrouille après le jet. Alt+clic ouvre la fenêtre de modificateur. [[SALVAMENTO.RolarTodos]] (MJ seulement) lance tous les jets en attente.',
    'Rater la résistance applique les états du degré d\'échec. Les Dégâts ajoutent des blessures et, selon les degrés, [[STATUS.Dazed]], [[STATUS.Chanceling]] et [[STATUS.Neutralized]]. L\'Affliction applique les états de ses trois degrés et la cible tente de récupérer à la fin de son tour.',
    'Des extras comme [[MODIFICADOR.penetrante.Nom]], [[MODIFICADOR.teleguiado.Nom]], [[MODIFICADOR.ricochetear.Nom]] et [[MODIFICADOR.sonifero.Nom]] s\'appliquent seuls ; les autres extras et défauts laissent un rappel dans le chat.'
  )},
  area:{Titre:'Effets de zone', Texto:L(
    null,
    'Les pouvoirs avec l\'extra Zone ([[AREA.explosao]], [[AREA.cilindro]], [[AREA.nuvem]], [[AREA.cone]], [[AREA.linha]], [[AREA.moldavel]] et [[AREA.percepcao]]) n\'ont pas de jet d\'attaque. À l\'utilisation, un aperçu suit la souris : cliquez pour le placer (cône et ligne demandent l\'origine puis la direction). Clic droit ou Échap annule sans rien dépenser.',
    'La portée Contact part de l\'utilisateur tout de suite, sans clic. À distance, la limite est le rang × 30 m.',
    'Chaque cible dans la zone reçoit dans le chat le bouton de la défense choisie (DD 10 + rang). Réussir le jet réduit l\'effet à la moitié du rang ; l\'échec l\'applique en entier. Avec la défense « Aucune », les boutons de dégâts et d\'affliction arrivent directement.',
    'La zone reste marquée sur la carte jusqu\'à ce que le même personnage en utilise une autre.',
    'Modelable et Perception utilisent les cibles que vous marquez à la main avec <b>T</b>.'
  )},
  condicoes:{Titre:'États', Texto:L(
    null,
    'L\'onglet [[CONDICAO.Aba]] montre les états actifs avec icône, nom et règle. Le cadre « [[CONDICAO.Resumo]] » résume pénalités, défenses, déplacement et actions. Choisissez un état dans la liste en bas de l\'onglet et appliquez-le ; le X le retire. Le jeton suit.',
    'Les états combinés (comme [[STATUS.Exhausted]]) amènent avec eux les états de base ([[STATUS.Decreased]], [[STATUS.Slow]]).',
    '[[STATUS.Decreased]] donne −2 et [[STATUS.Disabled]] −5 aux jets de compétence, de caractéristique, d\'attaque et de résistance (ils ne se cumulent pas). [[STATUS.Prone]] et [[STATUS.Defenseless]] changent les attaques contre la cible ; toucher une cible [[STATUS.Defenseless]] est un critique.',
    '[[STATUS.Stunned]], [[STATUS.Asleep]], [[STATUS.Paralysis]], [[STATUS.Neutralized]], [[STATUS.Surprised]], [[STATUS.Enthralled]], [[STATUS.Dying]] et la mort : lancer une compétence, une attaque ou un pouvoir demande confirmation. Les jets de défense se font directement.',
    '[[STATUS.Dazed]], [[STATUS.Influenced]] et [[STATUS.Controlled]] : le système prévient que les actions sont limitées et demande confirmation pour une seconde action différente dans le même tour.',
    '[[STATUS.Dying]] : le jet de Vigueur DD 15 se fait à l\'application et à chaque tour. Trois degrés d\'échec mènent à la mort ; avec [[VANTAGE.duroDeMatar.Nom]], le personnage se stabilise seul.'
  )},
  combate:{Titre:'En combat', Texto:L(
    null,
    'Dans le suivi de combat, la ligne de celui qui joue montre « parcouru / action de mouvement (max.) ». Dépasser la vitesse prévient que l\'action standard a été utilisée. Le MJ remet le compteur à zéro en cliquant sur la ligne ; Ctrl+Z rend le dernier pas.',
    '[[EFFORT.Titre]] : choisissez le bénéfice pendant votre tour. Au début du tour suivant, le MJ demande si on dépense un point héroïque ; sinon le personnage devient [[STATUS.Tired]], puis [[STATUS.Exhausted]] et [[STATUS.Neutralized]].',
    'Les manœuvres sont dans les compétences : [[MANOEUVRE.fintar]] dans [[COMPETENCES.Duperie]], [[MANOEUVRE.desmoralizar]] dans [[COMPETENCES.Intimidation]], [[MANOEUVRE.agarrar]], [[MANOEUVRE.derrubar]] et [[MANOEUVRE.desarmar]] dans les compétences de combat. Le menu de la compétence s\'ouvre avec le choix. L\'état temporaire d\'une manœuvre disparaît à la fin du tour de celui qui l\'a utilisée, lors d\'un round suivant.',
    '[[MANOEUVRE.defesa]] (avantage), [[MANOEUVRE.mirarPerto]] et [[REGRAS.Ajudar]] donnent des bonus de courte durée que le système ajoute seul et retire au bon moment.',
    'Les afflictions, [[STATUS.Dying]] et l\'absorption d\'énergie suivent aussi les tours du suivi.'
  )},
  regras:{Titre:'Bouton Règles', Texto:L(
    'Le bouton [[REGRAS.Titre]] de la fiche réunit des règles du Livre de base :',
    '[[REGRAS.Queda]] : dégâts et DD de la chute, avec un bouton de résistance.',
    '[[REGRAS.Equipe]] : chaque aide marquée lance contre DD 10 ; le prochain jet du chef ajoute le bonus.',
    '[[REGRAS.Ajudar]] : l\'allié marqué reçoit un bonus à une attaque, ou à l\'Esquive et à la Parade.',
    '[[REGRAS.EquipeAtaque]] (MJ) : combine des attaques récentes qui ont touché la même cible avec le même effet et la même sauvegarde.',
    '[[REGRAS.Contra]] : jet opposé contre le pouvoir de la cible ; en gagnant, son pouvoir s\'éteint.',
    '[[REGRAS.Perigos]] : chaleur, froid, faim et soif, suffocation, vide, maladie, poison, radiation et feu, avec des DD croissants et des états par degré.'
  )},
  limites:{Titre:'Limites de NP', Texto:L(
    'Définissez le niveau de puissance (NP) en haut de la fiche. L\'onglet [[NP.Aba]] montre chaque défense, attaque + effet et compétence avec valeur / limite.',
    'Les compétences vont jusqu\'à NP + 10 ; attaque + effet jusqu\'à 2 × NP (effet sans jet d\'attaque, jusqu\'au NP) ; les sommes de défenses jusqu\'à 2 × NP.',
    'Limite dépassée : la ligne devient rouge, l\'onglet reçoit un nombre et le champ du NP a un contour rouge.',
    'Les joueurs reçoivent un avertissement quand ils dépassent la limite. Les personnages du MJ ne sont pas obligés de suivre les limites.'
  )},
  biblioteca:{Titre:'Bibliothèque d\'objets', Texto:L(
    null,
    'Dans le répertoire des Objets, le MJ utilise le bouton [[BIBLIOTHEQUE.Bouton]] pour créer les dossiers avec les pouvoirs, avantages, modificateurs et équipements du Livre de base, ainsi que les dossiers d\'acteurs avec véhicules et quartiers généraux. Importer à nouveau ne crée pas de doublons.',
    'Glisser un objet de la bibliothèque sur une fiche crée ce qui convient : les armes deviennent des attaques avec dégâts et critique, les armures et boucliers s\'ajoutent aux défenses et les points d\'équipement utilisés augmentent.',
    'Les véhicules et quartiers généraux glissés sur un personnage deviennent de l\'équipement, payé avec des points d\'équipement.',
    'Les objets sont créés dans la langue du MJ au moment de l\'import.'
  )},
  opcoes:{Titre:'Paramètres du système', Texto:L(
    'Dans Configurer les paramètres → MnM 3e Automated :',
    '<b>[[TEMA.Config]]</b> : les fiches ouvertes s\'assombrissent aussitôt, seulement pour qui l\'a activé.',
    '<b>[[TOKENS.Config]]</b> : les nouveaux personnages naissent avec le jeton lié.',
    'Il y a des options pour le type de jet, le raccourci qui demande le DD, le calcul de vitesse, le système de mesure, les dégâts cumulatifs, la police, la couleur du menu et l\'icône de pause.'
  )},
  idiomas:{Titre:'Langues', Texto:L(
    'Le système a des textes en portugais, anglais, français, espagnol et italien. Chaque personne choisit la langue dans ses propres paramètres Foundry (option Langue) et voit tout dans celle qu\'elle a choisie.',
    '<b>Change avec la langue :</b> boutons, onglets, noms des effets, avantages et états, messages du chat, avertissements et ce tutoriel.',
    '<b>Ne change pas :</b> les noms et textes que vous avez saisis vous-même, les objets déjà importés de la bibliothèque (ils restent dans la langue de leur création), les anciens messages du chat et les Journaux enregistrés.',
    'Les règles suivent le Livre de base ; hors du portugais, les noms sont des traductions faites par le système.'
  )},
};

const it = {
  Titre:'Tutorial di MnM 3e Automated',
  Botao:'Tutorial',
  Indice:'Indice',
  Fechar:'Chiudi',
  Diario:'Salva come Diario',
  Salvo:'Diario "{name}" creato. Tutti i giocatori possono leggerlo.',
  Aviso:'Suggerimento: il pulsante Tutorial, nella cartella dei Diari, spiega come usare il sistema.',
  inicio:{Titre:'Primi passi', Texto:L(
    'MnM 3e Automated automatizza <b>Mutants & Masterminds 3ª edizione</b>: costi di poteri e abilità, attacchi, resistenza, condizioni e recupero sono calcolati al momento.',
    'Gli attori sono [[ACTOR.TypePersonnage]], [[ACTOR.TypeVehicule]] e [[ACTOR.TypeQg]]; gli oggetti sono [[ITEM.TypePouvoir]], [[ITEM.TypeTalent]], [[ITEM.TypeModificateur]] e [[ITEM.TypeEquipement]].',
    'Crea i personaggi nella scheda Attori, come al solito. Il token nasce collegato: la scheda aperta dal token e quella della scheda Attori sono la stessa.',
    'Passa il mouse su un token e premi <b>T</b> per bersagliarlo prima di attaccare o usare un potere.',
    'Alcune azioni richiedono il GM connesso: il GM attivo applica stati ai personaggi che il giocatore non controlla, conclude le carte di tiro salvezza e consegna i punti eroe.'
  )},
  ficha:{Titre:'La scheda del personaggio', Texto:L(
    'L\'intestazione della scheda ha i pulsanti [[POWER.Titre]], [[VANTAGE.Titre]], [[REGRAS.Titre]] e [[EFFORT.Titre]]. Le schede sono [[TABS.Informations]], [[TABS.CaracComp]], [[TABS.PouvoirsTalentsEquipements]], [[NP.Aba]], [[CONDICAO.Aba]] e [[TABS.Options]].',
    'Clicca su una caratteristica, difesa o abilità per tirare il d20 con il totale già sommato. Le abilità con usi speciali (per esempio, Atletica: Correre o Arrampicarsi) aprono prima un menu per scegliere l\'uso, la CD, le circostanze e le opzioni.',
    'La barra dei punti potere mostra il totale speso. Il costo di poteri, vantaggi e abilità è calcolato da solo.',
    'La scheda [[CONDICAO.Aba]] elenca le condizioni del personaggio; la scheda [[NP.Aba]] controlla i limiti del livello di potere.',
    'La scorciatoia che chiede la CD al tiro si sceglie nelle impostazioni del sistema ([[SETTING.DCRoll]]).'
  )},
  poderes:{Titre:'Poteri e il costruttore', Texto:L(
    null,
    'In fondo all\'elenco dei poteri, [[BTN.AddPwr]] apre il costruttore: scegli l\'effetto, il grado, gli extra e i difetti e vedi subito il costo totale. Il nome e il costo base dell\'effetto sono già suggeriti. Usa [[CONSTRUTOR.Personalizado]] per un potere solo con costo e modificatori.',
    'Ogni effetto ha degli <b>esclusivi</b>: opzioni che esistono solo per lui (quelli di [[POWER.teleporte.Nom]], per esempio, sono diversi da quelli di altri effetti). Quelli con automazione mostrano un\'icona a fulmine.',
    'Aprendo un potere, la scheda [[CONSTRUTOR.AbaPoder]] ha il costruttore e i dati del potere (tipo standard, alternativo o dinamico, azione, gittata e durata). Cambiare il grado, un extra o l\'effetto salva da solo e il costo sulla scheda lo segue.',
    'La scheda [[CONSTRUTOR.AbaDescricao]] tiene descrittori, testo ed extra o difetti scritti a mano. La scheda [[CONSTRUTOR.AbaAutomacao]] tiene il modello di attacco, l\'area, l\'afflizione, l\'indebolire, l\'immunità e le varianti di effetto.',
    '[[POUVOIR.Alternatif]]: spunta l\'extra sul potere alternativo e collegalo al principale; accenderne uno spegne l\'altro. Cambiare disposizione più di una volta nello stesso turno chiede conferma.',
    '[[VARIABLE.Titre]]: il pulsante del potere apre il menu per creare poteri nella riserva, attivare e spegnere. [[VARIABLE.Monter]] crea un potere temporaneo che sparisce al cambio. I poteri del Variabile si accendono solo da quel menu.',
    'Il pulsante [[POWER.Titre]] della scheda elenca i poteri con un uso proprio ([[POWER.teleporte.Nom]], [[POWER.criar.Nom]], [[POWER.absorcao.Nom]], [[POWER.invocar.Nom]] e altri): [[POWER.Utiliser]] lo esegue e mostra il risultato in chat; [[POWER.Montrer]] mostra solo il promemoria.'
  )},
  vantagens:{Titre:'Vantaggi', Texto:L(
    null,
    '[[BTN.AddTl]] apre il costruttore dei vantaggi: scegli il vantaggio, il nome e il grado. Alcuni chiedono un\'abilità ([[VANTAGE.maestriaPericia.Nom]], [[VANTAGE.esforcoSupremo.Nom]], [[VANTAGE.fascinar.Nom]]) o un attacco ([[BIBLIOTHEQUE.Critique.Nom]]). La descrizione compare sotto; Usa [[CONSTRUTOR.PersonalizadaV]] per un vantaggio solo testuale.',
    'Cambiare il vantaggio in seguito, con il pulsante Costruttore della sua finestra, aggiorna le regole automatiche.',
    'Il pulsante [[VANTAGE.Titre]] della scheda elenca i vantaggi con un uso: [[VANTAGE.Utiliser]] lo esegue ([[VANTAGE.sorte.Nom]], [[VANTAGE.inspirar.Nom]], [[VANTAGE.lideranca.Nom]], [[VANTAGE.segundaChance.Nom]] e altri) e [[VANTAGE.Montrer]] mostra la descrizione in chat.',
    'I vantaggi passivi compaiono come opzioni nelle finestre di abilità e di attacco (per esempio, [[VANTAGE.sortePrincipiante.Nom]] e [[VANTAGE.esforcoSupremo.Nom]]).',
    'Gli usi che costano un punto eroe lo detraggono dalla scheda e avvisano quando non ce ne sono.',
    'Il vantaggio [[VANTAGE.equipamento.Nom]] dà 5 punti equipaggiamento per grado.'
  )},
  ataques:{Titre:'Attaccare e resistere', Texto:L(
    null,
    'Bersaglia (<b>T</b>) e clicca sull\'attacco. Il messaggio mostra il d20, il totale, la difesa del bersaglio, il colpo, il critico e i gradi di successo.',
    'Gli attacchi a distanza hanno gittata: a gittata media l\'attacco subisce −2 e a lunga −5. Oltre la lunga, il GM conferma prima del tiro.',
    'Sul colpo compare la <b>carta del tiro salvezza</b>: una riga per bersaglio e per effetto, con il ritratto, la difesa e la CD. Clicca sul d20 della riga per tirare la resistenza; la riga si blocca dopo il tiro. Alt+clic apre la finestra del modificatore. [[SALVAMENTO.RolarTodos]] (solo il GM) tira tutti i pendenti.',
    'Fallire la resistenza applica le condizioni del grado di fallimento. Il Danno somma ferite e, secondo i gradi, [[STATUS.Dazed]], [[STATUS.Chanceling]] e [[STATUS.Neutralized]]. L\'Afflizione applica le condizioni dei suoi tre gradi e il bersaglio prova a riprendersi alla fine del suo turno.',
    'Extra come [[MODIFICADOR.penetrante.Nom]], [[MODIFICADOR.teleguiado.Nom]], [[MODIFICADOR.ricochetear.Nom]] e [[MODIFICADOR.sonifero.Nom]] si applicano da soli; gli altri extra e difetti lasciano un promemoria in chat.'
  )},
  area:{Titre:'Effetti ad area', Texto:L(
    null,
    'I poteri con l\'extra Area ([[AREA.explosao]], [[AREA.cilindro]], [[AREA.nuvem]], [[AREA.cone]], [[AREA.linha]], [[AREA.moldavel]] e [[AREA.percepcao]]) non hanno tiro per colpire. Usandoli, un\'anteprima segue il mouse: clicca per posizionarla (cono e linea chiedono l\'origine e poi la direzione). Clic destro o Esc annulla senza spendere nulla.',
    'La gittata Vicino parte subito dall\'utente, senza clic. A distanza, il limite è il grado × 30 m.',
    'Ogni bersaglio nell\'area riceve in chat il pulsante della difesa scelta (CD 10 + grado). Superare il tiro riduce l\'effetto alla metà del grado; fallire lo applica per intero. Con la difesa "Nessuna", i pulsanti di danno e afflizione arrivano diretti.',
    'L\'area resta segnata sulla mappa finché lo stesso personaggio non ne usa un\'altra.',
    'Plasmabile e Percezione usano i bersagli che segni a mano con <b>T</b>.'
  )},
  condicoes:{Titre:'Condizioni', Texto:L(
    null,
    'La scheda [[CONDICAO.Aba]] mostra le condizioni attive con icona, nome e regola. Il riquadro "[[CONDICAO.Resumo]]" riassume penalità, difese, movimento e azioni. Scegli una condizione dall\'elenco in fondo alla scheda e applicala; la X la toglie. Il token segue.',
    'Le condizioni combinate (come [[STATUS.Exhausted]]) portano con sé quelle di base ([[STATUS.Decreased]], [[STATUS.Slow]]).',
    '[[STATUS.Decreased]] dà −2 e [[STATUS.Disabled]] −5 ai tiri di abilità, caratteristica, attacco e resistenza (non si sommano). [[STATUS.Prone]] e [[STATUS.Defenseless]] cambiano gli attacchi contro il bersaglio; colpire un bersaglio [[STATUS.Defenseless]] è un critico.',
    '[[STATUS.Stunned]], [[STATUS.Asleep]], [[STATUS.Paralysis]], [[STATUS.Neutralized]], [[STATUS.Surprised]], [[STATUS.Enthralled]], [[STATUS.Dying]] e la morte: tirare abilità, attacco o potere chiede conferma. I tiri di difesa si fanno direttamente.',
    '[[STATUS.Dazed]], [[STATUS.Influenced]] e [[STATUS.Controlled]]: il sistema avvisa che le azioni sono limitate e chiede conferma per una seconda azione diversa nello stesso turno.',
    '[[STATUS.Dying]]: il tiro di Tempra CD 15 esce all\'applicazione e a ogni turno. Tre gradi di fallimento portano alla morte; con [[VANTAGE.duroDeMatar.Nom]], si stabilizza da solo.'
  )},
  combate:{Titre:'In combattimento', Texto:L(
    null,
    'Nel tracciatore di combattimento, la riga di chi ha il turno mostra "percorso / azione di movimento (max.)". Superare la velocità avvisa che è stata usata l\'azione standard. Il GM azzera il conteggio cliccando sulla riga; Ctrl+Z restituisce l\'ultimo passo.',
    '[[EFFORT.Titre]]: scegli il beneficio nel tuo turno. All\'inizio del turno successivo il GM chiede se spendere un punto eroe; altrimenti il personaggio diventa [[STATUS.Tired]], poi [[STATUS.Exhausted]] e [[STATUS.Neutralized]].',
    'Le manovre stanno dentro le abilità: [[MANOEUVRE.fintar]] in [[COMPETENCES.Duperie]], [[MANOEUVRE.desmoralizar]] in [[COMPETENCES.Intimidation]], [[MANOEUVRE.agarrar]], [[MANOEUVRE.derrubar]] e [[MANOEUVRE.desarmar]] nelle abilità di combattimento. Il menu dell\'abilità si apre con la scelta. Lo stato temporaneo di una manovra termina alla fine del turno di chi l\'ha usata, in un round successivo.',
    '[[MANOEUVRE.defesa]] (vantaggio), [[MANOEUVRE.mirarPerto]] e [[REGRAS.Ajudar]] danno bonus di breve durata che il sistema somma da solo e toglie al momento giusto.',
    'Anche le afflizioni, [[STATUS.Dying]] e l\'assorbimento di energia seguono i turni del tracciatore.'
  )},
  regras:{Titre:'Pulsante Regole', Texto:L(
    'Il pulsante [[REGRAS.Titre]] della scheda riunisce regole del Manuale Base:',
    '[[REGRAS.Queda]]: danno e CD della caduta, con pulsante di resistenza.',
    '[[REGRAS.Equipe]]: ogni aiutante segnato tira contro CD 10; il prossimo tiro del capo somma il bonus.',
    '[[REGRAS.Ajudar]]: l\'alleato segnato riceve un bonus a un attacco, o a Schivata e Parata.',
    '[[REGRAS.EquipeAtaque]] (GM): combina attacchi recenti che hanno colpito lo stesso bersaglio con lo stesso effetto e tiro salvezza.',
    '[[REGRAS.Contra]]: tiro contrapposto contro il potere del bersaglio; vincendo, il suo potere si spegne.',
    '[[REGRAS.Perigos]]: caldo, freddo, fame e sete, soffocamento, vuoto, malattia, veleno, radiazioni e fuoco, con CD crescenti e condizioni per grado.'
  )},
  limites:{Titre:'Limiti di LP', Texto:L(
    'Imposta il livello di potere (LP) in cima alla scheda. La scheda [[NP.Aba]] mostra ogni difesa, attacco + effetto e abilità con valore / limite.',
    'Le abilità arrivano a LP + 10; attacco + effetto a 2 × LP (effetto senza tiro per colpire, fino al LP); le somme delle difese a 2 × LP.',
    'Oltre il limite: la riga diventa rossa, la scheda mostra un numero e il campo del LP ha un contorno rosso.',
    'I giocatori ricevono un avviso quando superano il limite. I personaggi solo del GM non sono obbligati a rispettare i limiti.'
  )},
  biblioteca:{Titre:'Biblioteca di oggetti', Texto:L(
    null,
    'Nella cartella degli Oggetti, il GM usa il pulsante [[BIBLIOTHEQUE.Bouton]] per creare le cartelle con poteri, vantaggi, modificatori ed equipaggiamento del Manuale Base, e le cartelle di attori con veicoli e quartier generali. Importare di nuovo non duplica.',
    'Trascinare un oggetto della biblioteca su una scheda crea ciò che serve: le armi diventano attacchi con danno e critico, armature e scudi si sommano alle difese e i punti equipaggiamento usati salgono.',
    'I veicoli e i quartier generali trascinati su un personaggio diventano equipaggiamento, pagato con punti equipaggiamento.',
    'Gli oggetti vengono creati nella lingua del GM al momento dell\'importazione.'
  )},
  opcoes:{Titre:'Impostazioni del sistema', Texto:L(
    'In Configura impostazioni → MnM 3e Automated:',
    '<b>[[TEMA.Config]]</b>: le schede aperte si scuriscono subito, solo per chi l\'ha attivato.',
    '<b>[[TOKENS.Config]]</b>: i nuovi personaggi nascono con il token collegato.',
    'Ci sono opzioni per il tipo di tiro, la scorciatoia che chiede la CD, il calcolo della velocità, il sistema di misura, il danno cumulativo, il carattere, il colore del menu e l\'icona di pausa.'
  )},
  idiomas:{Titre:'Lingue', Texto:L(
    'Il sistema ha testi in portoghese, inglese, francese, spagnolo e italiano. Ogni persona sceglie la lingua nelle impostazioni del proprio Foundry (opzione Lingua) e vede tutto in quella scelta.',
    '<b>Cambia con la lingua:</b> pulsanti, schede, nomi di effetti, vantaggi e condizioni, messaggi della chat, avvisi e questo tutorial.',
    '<b>Non cambia:</b> nomi e testi che hai scritto tu, oggetti già importati dalla biblioteca (restano nella lingua in cui sono stati creati), vecchi messaggi della chat e Diari salvati.',
    'Le regole seguono il Manuale Base; fuori dal portoghese, i nomi sono traduzioni fatte dal sistema.'
  )},
};

module.exports = {ORDER, langs:{ptbr, en, es, fr, it}};
