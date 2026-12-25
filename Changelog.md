## Versão 1.58.7
### Novidades
- Tutorial dentro do Foundry, nos cinco idiomas: botão "Tutorial" na aba Diários (para todos) com o passo a passo da ficha, poderes, vantagens, ataques, áreas, condições, combate, regras, limites de NP, biblioteca, opções e idiomas. Os nomes de botões e abas vêm da própria interface no idioma de quem lê. O mestre pode salvar o tutorial como um Diário legível por todos. Um aviso único mostra onde ele fica, e o código `game.mm3.openTutorial()` abre a janela.

### Correções
- Moldável: o aviso com o volume em m³ e em casas aparecia como a chave de tradução crua ("MM3.AREA.MoldavelInfo"); o texto estava no grupo errado dos idiomas e agora está em MM3.AREA, nos cinco idiomas.
- Acertar um alvo Indefeso já contava como crítico, mas a mensagem do ataque não mostrava o "Crítico!"; agora mostra.
- Manobras com status temporário (Fintar, Desmoralizar etc.): se o mesmo status vinha de duas manobras, o fim da mais antiga apagava o status que a mais nova ainda sustentava; agora ele só some quando nenhuma manobra o exige.
- Aba Automação da ficha do poder: as listas "Ataque automático", "Deslocamento", "Variantes", "Crítico" e outras mostravam "MM3.Choisir" cru como primeira opção; agora mostram o texto traduzido.
- Construtor de vantagens: ao trocar a vantagem de uma já criada, a descrição agora acompanha a nova (só se ainda for a padrão da anterior ou estiver vazia; texto escrito à mão fica).
- Novo teste confere que toda chave de idioma escrita direto no código existe no arquivo em português.

## Versão 1.58.6
### Novidades
- Cartão de salvamento no chat: cada botão de resistência vira uma linha com o retrato do alvo, a defesa, a CD e um d20. Clicar no d20 rola com o valor do alvo; o total e o ✓/✗ ficam na própria linha, que é travada depois da rolagem.
- Quem não é dono do alvo vê a linha com o d20 apagado (antes o botão sumia). O resultado de um jogador chega à mensagem pelo mestre ativo.
- Botão Rolar todos (só do mestre): rola os salvamentos pendentes do mesmo ataque, útil em áreas com vários alvos.
- Aviso quando um poder alternativo mais caro que o principal é recusado no seletor da ficha.
- Tolerância Maior: +5 automático nos salvamentos contra efeitos com descritor de fadiga, fôlego, fome, sede, calor ou frio, com a nota na mensagem.
- Aflição: a condição de um grau maior substitui as condições dos graus menores do mesmo ataque, também nos graus subindo por Cumulativo ou Progressivo (como diz o livro).
- Efeito Colateral também avisa quando o alvo resiste no cartão de salvamento. Resistível aplica uma condição escolhida a quem falha. Teleguiado avisa no início do turno do atacante.
- Dissipação: o custo do poder na ficha não cai mais com as graduações perdidas.
- Teleguiado: o ataque à distância que errou ganha o botão de nova tentativa (uma por graduação).
- Dissipação: cada uso tira 1 graduação do poder, com botão para recuperar; ao zerar, o poder desliga.
- Resistível rola o salvamento dos alvos marcados; Retroalimentação ganha o botão da manifestação que sofreu dano; Efeito Colateral avisa o mestre quando o ataque erra; Incontrolável só funciona com o mestre.
- Rolagens simples com CD informada também guardam o resultado para a Segunda Chance.
- Imortalidade: guarda o horário da morte pelo relógio do mundo, avisa o mestre quando o tempo de retorno passa e o botão diz quanto falta.
- Sentido Remoto: opcionalmente cria um token temporário com visão no ponto remoto (some ao desligar).
- Ricochetear supera cobertura e Sonífero troca Incapacitado por Adormecido nas Aflições.
- Segunda Chance também confere o resultado dos usos de perícia.
- Ferramenta nova `tools/cobertura.cjs` recalcula o quadro de contagem da cobertura.
- Imortalidade: com o personagem morto, o botão do poder oferece voltar à vida, removendo as condições de dano e os pontos heroicos. Comunicação mostra o alcance.
- Ajudar: o oponente também vale para o bônus de Esquiva e Aparar, conferido quando ele ataca o aliado.
- Segunda Chance: pergunta antes de rerrolar quando o último teste deu certo. Transe: mostra o tempo que passou ao sair.
- Sentido Remoto: sinal no mapa no ponto remoto.
- Avaliação: o que foi descoberto vai em sussurro para o avaliador e o mestre.
- Transe: agir pergunta se quer sair do transe e, ao sair, limpa a condição.
- Segunda Chance: lê a ameaça do nome do talento e pergunta antes de rerrolar um teste que não a cita.
- Sentido Remoto: lista quem está a até 10 m do ponto remoto e leva a câmera até ele.
- Ajudar: o bônus de ataque pode ser ligado a um oponente e só vale contra ele.
- Alcance: a Deflexão e os ataques usam a mesma regra de faixas (curto, médio e longo).
- Moldável: mostra o volume (m³ e casas) ao usar e ignora alvos marcados fora do alcance de efeitos à distância.
- Sentido Remoto: mostra a distância do ponto e, sem alvos marcados, testa quem está a até 3 m dele.
- Avaliação: o uso "Avaliar combate" compara os bônus de ataque e defesa do alvo (melhor, pior, igual) e revela um valor exato por grau extra.
- Segunda Chance: só vale uma vez por teste. Transe: aplica a condição, mostra o fôlego e suspende veneno e doença; no sufocamento vale a melhor entre Fortitude e Vontade.
- Ajudar e Mirar valem para todos os alvos do mesmo ataque, em vez de só o primeiro.
- Ataque de equipe aceita efeitos sem teste de ataque, contados como um grau de sucesso.
- Perigos (doença, veneno, radiação): um grau menor não substitui a condição de um grau maior já aplicada.
- Ataques à distância: o teste de ataque sofre -2 no alcance médio (graduação x 15 m) e -5 no longo (graduação x 30 m), com a nota na mensagem. Além do alcance longo o jogador não ataca; o mestre pode confirmar o ataque com -5. A distância é medida entre as bordas dos tokens. Efeitos à distância sem teste de ataque também param no alcance longo (sem penalidade).
- Área à distância: a origem da área só pode ser colocada dentro do alcance longo do poder (graduação x 30 m). O mapa mostra um círculo com o limite, a prévia fica vermelha fora dele e o clique é recusado com um aviso.

### Correções
- Duplicação: a cópia agora é um capanga e nasce sem pontos heroicos, como diz o livro.
- Invocar Heróico: as criaturas deixam de ser marcadas como capangas, e passam a ser tratadas como personagens normais.
- Perigos: a mensagem mostra o valor do bônus no teste (por exemplo +5 da Tolerância Maior), e não o texto do campo.
- Alongamento: a mensagem do botão Poderes mostra o bônus de agarrar limitado pelo NP.
- Defletir: o botão e as linhas de salvamento somem do ataque depois de uma deflexão bem-sucedida.
- Poderes: a sincronização dos efeitos ativos roda uma vez por vez e só no cliente que pode editar o poder, o que evita o erro "ActiveEffect does not exist" ao criar e alterar um poder em sequência rápida.
- Ataque de equipe (menu Regras, só o mestre): com o alvo marcado, combina os acertos recentes escolhidos contra ele. Os ataques precisam ter o mesmo efeito e salvamento, a até 5 graduações um do outro; vale o de maior graduação e os graus de sucesso dos demais somam +2 (um grau) ou +5 (três ou mais). Um cartão novo traz a CD somada, e os ataques combinados perdem os botões de salvamento.
- Ajudar (menu Regras): a ação padrão do livro. O ajudante faz um teste de ataque contra CD 10 e o aliado marcado ganha +2 (um grau) ou +5 (três ou mais) em um teste de ataque ou em Esquiva e Aparar, até o fim do próximo turno dele. Trabalho em Equipe soma +5 ao teste de quem ajuda, como já fazia no Teste de equipe.
- Salto (efeito Movimento): o botão Poderes mostra a distância máxima do salto parado, a velocidade do salto (limitada à graduação 7) e o tempo no ar nos saltos acima disso.
- Ambiente Favorito: botão Vantagens para escolher, a cada turno, se o +2 vale nos testes de ataque ou em Esquiva e Aparar (a escolha vale até o início do próximo turno do personagem). O bônus deixou de aparecer nas perícias, onde o livro não o prevê.
- Bônus de perícia automáticos: Atraente, Memória Eidética, Tolerância Maior (correr e nadar) e Inimigo Favorito (alvo marcado com o nome do inimigo) já vêm marcados na janela de perícia quando o uso escolhido pede o bônus; dá para desmarcar.
- Moribundo: o estado é removido quando o personagem morre, e fica só Morto.
- Contra-atacar: a lista de poderes do alvo não mostra mais os permanentes, que não podem ser desligados.

### Alterações
- Tema escuro: botões dos talentos no chat (Defletir, Interpor, Refletir), título dos Efeitos Principais e o novo cartão de salvamento.
- A CD do salvamento agora aparece para todos os jogadores, na linha do alvo.

## Versão 1.58.5
### Novidades
- Capangas: a iniciativa é rolada uma vez para todos os capangas do mesmo ator (rolar para um já dá o mesmo valor aos colegas sem iniciativa), e capangas não gastam pontos heroicos (nem para evitar fadiga).
- Alongamento: o alcance do botão Poderes soma o tamanho de Crescimento e Encolhimento ligados, e o bônus de agarrar fica limitado pelo NP.
- Morfar: o botão Poderes também lembra os extras Metamorfo (conjuntos alternativos), Ataque e a falha Resistível.
- Botão Perigos no menu Regras: calor, frio, fome e sede, sufocamento, vácuo, doença, veneno, radiação e fogo, com o teste de Vigor e a CD do livro, a escada de fadiga e as imunidades.
- Construtor de poderes: o efeito Enfraquecer agora tem as opções de característica afetada e de resistência (Vigor ou Vontade).
- A ficha do poder mostra as escolhas do efeito (Enfraquecer, Absorção, Imunidade, Sentidos...) assim que o efeito é trocado no construtor.
- Perigos: doença, veneno e radiação aplicam a condição do grau de falha ou enfraquecem uma característica; campo de bônus (Tratamento) e +5 automático de Tolerância Maior contra calor, frio, fome e sufocamento.
- Enfraquecer também afeta perícias e um poder do alvo (quem aplica escolhe o poder); a graduação do poder volta junto com os pontos.
- Imunidade com Reflexão: botão Refletir na mensagem de imunidade, que rola o ataque de volta contra o atacante (ou o alvo marcado, com Redirecionar); vale também para ataques de área, que voltam como ataque comum.
- Deflexão: botão Defletir nos ataques à distância acertados, com a penalidade de distância do livro e Reflexão e Redirecionar quando o poder tem esses extras.
- Perigos: a condição de doença, veneno ou radiação aplicada entra no teste de recuperação de Vigor (fim de cada turno em combate, ou até 10 testes, um por rodada, em Passar um minuto fora dele; para no primeiro sucesso); o terceiro grau não tem teste.
- Adaptação ao Ambiente (efeito Movimento): cada graduação ignora um tipo de efeito Ambiente (impedir movimento ou reduzir visibilidade), marcado na aba Automação.
- Estabilidade (efeito Movimento) reduz a penalidade de velocidade de Ambiente.
- Quem está Tonto, Compelido ou Controlado recebe confirmação ao tentar uma segunda ação diferente no mesmo turno; repetir a mesma ação não conta.
- Defletir pergunta quem defende quando há mais de um personagem com Deflexão ligada.
- Deflexão bem-sucedida esconde os botões de resistência da mensagem do ataque.

### Alterações
- Removido o importador do Hero Lab.
- Textos que estavam em inglês foram traduzidos para francês, espanhol e italiano.
- Tema escuro com bordas e fundos corrigidos no chat e na janela Ligado.

## Versão 1.58.4
### Novidades
- Efeito Sentidos completo: todas as opções do livro, com custo e quantidade, e o total de graduações usadas contra a graduação do poder.
- Ultravisão e Visão na Penumbra vencem a luz fraca; Penetra Camuflagem ignora névoa e fumaça; Contra-ataca Ilusão dispensa o teste contra ilusões.
- Botão Poderes do Sentidos: teste de Percepção com a penalidade de distância (Estendido divide por 10), Sentido de Perigo e Rastrear.
- Imunidade: a ficha agrupa as opções por custo e só pede o descritor onde o livro exige.
- Imunidade contra veneno, doença, envelhecimento, sufocamento e suporte vital pelos descritores do ataque; Reflexão e Redirecionar aparecem como aviso.

### Correções
- A imunidade por descritor agora vale também para os descritores da lista do poder atacante e aceita vários separados por vírgula.

## Versão 1.58.3
### Novidades
- Menu "Montar" para os efeitos ligados: mostra o que pode ser ligado, bloqueia combinações proibidas e resume o conjunto (custo, ação mais longa e alcance comum).
- Ligado completo: salvamentos do mesmo tipo usam um único dado e um efeito ligado não pode mais ser usado sozinho.
- Modificadores exclusivos que faltavam: Permanente (Criar, Crescimento e Intangibilidade), Percepção, Perto, Ataque de Morfar e Sustentado de Nulificar.

### Correções
- Opções dos menus de seleção ilegíveis nos diálogos do tema escuro (fundo e texto claros).

## Versão 1.58.2
### Novidades
- Marca de Capanga na aba Informações e regras de capanga: sem crítico contra quem não é capanga, teste de rotina contra capangas e pior grau ao falhar num salvamento. Capanga e Invocar criam a ficha já marcada.
- Extra Ligado automático: escolha na ficha do poder quais poderes se ligam a ele; depois de um único acerto, os efeitos ligados chegam juntos ao alvo.
- Capanga e Parceiro criam e atualizam o personagem a partir do botão Vantagens.
- Botão Poderes para Alongamento, Membros Extras, Morfar, Sentidos e Supervelocidade.
- Contagioso lista os contagiados e não contagia duas vezes; Indireto avisa quando ignora a cobertura.
- Editor de ataque redesenhado, com texto legível no tema escuro.

### Correções
- Condição Atordoado aparecia com o nome da chave de tradução em alguns diálogos.
- Rótulos "Ligado a uma perícia" e "Usar uma habilidade" no editor de ataque, para não se confundirem.

## Versão 1.58.1
### Novidades
- Visual próprio: ícones, banners, fundos e animações de pausa refeitos em SVG/CSS.
- Cartões de rolagem do chat redesenhados, com resultado em destaque e etiquetas de sucesso e falha.
- Janelas de diálogo e abas Condições e Limites com visual novo.
- Campo Alcance no construtor de poderes.

### Correções
- O alcance escolhido na ficha do poder não é mais sobrescrito ao editar pelo construtor.
- Texto legível no editor de ataque do tema escuro; condição Atordoado com o nome correto.
- Ícone de QG com nome de arquivo corrigido (falhava em Linux/Forge).
- Textos de tradução revisados.

## Versão 1.58.0
### Novidades
- Cobertura, camuflagem e invisibilidade aplicadas aos ataques e à Esquiva de área; sentidos especiais superam a camuflagem.
- Esforço extra com benefícios temporários, fadiga no turno seguinte e Esforço Extraordinário.
- Regras básicas: queda, teste de equipe, contra-ataque, uma troca de arranjo por turno e penalidade de Desatento.
- Biblioteca de equipamentos, veículos e quartéis-generais do Livro Básico, com escolha de características.
- Extras de ataque: Multiataque, Penetrante, Efeito Secundário, Contagioso, Indireto e Seletivo.
- Efeitos automáticos: Teleporte, Intangibilidade, Criar, Ambiente, Movimento, Rapidez, Poder de Carga, Sentido Remoto, Transformação, Controle de Elemento, Imunidade, Absorção de Energia, Nulificar e Mover Objeto.
- Imitar e Metamorfo copiam características, perícias e poderes do alvo para uma forma salva.
- Manobras e vantagens passivas automáticas, e Inventor, Artífice e Ritualista.
- Descrição das complicações em caixa de texto sempre visível.
- Textos novos traduzidos para francês, espanhol e italiano.

### Alterações
- Custos de veículos e quartéis-generais e a Defesa por tamanho foram corrigidos.
- Removidos o importador de builds de terceiros e a migração de dados do sistema original.
