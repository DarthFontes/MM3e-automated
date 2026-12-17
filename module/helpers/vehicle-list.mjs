/**
 * Veículos e quartéis-generais prontos do Livro Básico (capítulo 7).
 *  - str, def e tough são os valores das tabelas; def é a CD para acertar (10 + penalidade do tamanho);
 *  - cost é o custo em pontos de equipamento impresso no livro;
 *  - weapons: rank = Dano; area = graduação de Área, quando diferente de nada.
 */
const v = (id, cat, taille, str, spd, mode, def, tough, cost, weapons) => ({id, cat, taille, str, spd, mode, def, tough, cost, weapons});
const w = (id, rank, extra={}) => ({id, rank, ...extra});

const metralhadora = w('metralhadora', 6, {multi:true});

// Resistência Impenetrável descrita no texto
export const IMPERVIOUS = {blindado:8, tanque:12};

export const VEHICLES = [
  v('motocicleta', 'terrestre', 'intermediaire', 1, 6, 'terrestre', 10, 8, 10),
  v('carro', 'terrestre', 'grand', 5, 5, 'terrestre', 8, 8, 8),
  v('carroBlindado', 'terrestre', 'enorme', 8, 5, 'terrestre', 6, 12, 10),
  v('carroEsportivo', 'terrestre', 'grand', 5, 6, 'terrestre', 9, 8, 10),
  v('viatura', 'terrestre', 'grand', 6, 6, 'terrestre', 8, 9, 11),
  v('limusine', 'terrestre', 'enorme', 8, 5, 'terrestre', 6, 9, 6),
  v('caminhao', 'terrestre', 'enorme', 9, 5, 'terrestre', 6, 9, 7),
  v('onibus', 'terrestre', 'gigantesque', 12, 5, 'terrestre', 4, 11, 8),
  v('locomotiva', 'terrestre', 'enorme', 10, 5, 'terrestre', 6, 10, 10),
  v('blindado', 'terrestre', 'enorme', 12, 4, 'terrestre', 6, 12, 37, [w('canhao', 6, {area:4})]),
  v('tanque', 'terrestre', 'enorme', 10, 4, 'terrestre', 6, 12, 65, [w('canhao', 10, {area:6}), metralhadora]),

  v('jetski', 'aquatico', 'intermediaire', 1, 5, 'aquatico', 10, 7, 8),
  v('lancha', 'aquatico', 'grand', 6, 6, 'aquatico', 8, 7, 8),
  v('iate', 'aquatico', 'enorme', 10, 5, 'aquatico', 6, 9, 9),
  v('cuter', 'aquatico', 'gigantesque', 13, 5, 'aquatico', 4, 12, 27, [metralhadora]),
  v('destroier', 'aquatico', 'colossal', 16, 5, 'aquatico', 2, 14, 38, [w('canhao', 10, {area:8})]),
  v('navioGuerra', 'aquatico', 'titanesque', 20, 5, 'aquatico', 0, 16, 46, [w('canhao', 13, {area:9})]),
  v('submarino', 'aquatico', 'colossal', 16, 5, 'aquatico', 2, 13, 30, [w('torpedo', 8, {area:5})]),

  v('helicoptero', 'aereo', 'enorme', 8, 7, 'aereo', 6, 9, 16),
  v('helicopteroMilitar', 'aereo', 'enorme', 8, 8, 'aereo', 6, 11, 45, [metralhadora, w('foguetes', 9, {area:6})]),
  v('jato', 'aereo', 'gigantesque', 12, 8, 'aereo', 4, 11, 19),
  v('jumbo', 'aereo', 'colossal', 16, 7, 'aereo', 2, 13, 18),
  v('caca', 'aereo', 'gigantesque', 10, 12, 'aereo', 6, 10, 66, [metralhadora, w('missil', 11, {area:8, homing:6})]),
  v('bombardeiro', 'aereo', 'colossal', 13, 9, 'aereo', 2, 13, 59, [w('bombas', 12, {area:12})]),

  v('onibusEspacial', 'espacial', 'colossal', 16, 12, 'aereo', 2, 13, 28),
  v('cacaEspacial', 'espacial', 'enorme', 10, 14, 'aereo', 6, 11, 56, [w('canhaoEnergia', 10)]),
  v('cruzadorEspacial', 'espacial', 'colossal', 18, 14, 'aereo', 2, 15, 79, [w('feixe', 12), w('torpedoEnergia', 12, {area:10, homing:8})]),
  v('naveGuerra', 'espacial', 'titanesque', 22, 16, 'aereo', 0, 18, 93, [w('canhaoEnergia', 15), w('torpedoEnergia', 15, {area:12, homing:8})]),

  v('escavador', 'exotico', 'enorme', 11, 4, 'escavacao', 6, 12, 10),
  v('maquinaTempo', 'exotico', 'enorme', 8, 3, 'temporal', 6, 9, 8),
  v('saltador', 'exotico', 'enorme', 8, 3, 'dimensional', 6, 9, 8),
];

// Custo por graduação do efeito de movimento de cada modo
export const MODE_COST = {terrestre:1, aquatico:1, aereo:2, escavacao:1, temporal:2, dimensional:2};

const list = names => Object.fromEntries(names.split(' ').map(n => {
  const [id, count] = n.split(':');

  return [id, Number(count) || 1];
}));

const qg = (id, taille, tough, cost, features) => ({id, taille, tough, cost, features:list(features)});

export const HEADQUARTERS = [
  qg('armazem', 'intermediaire', 8, 10, 'academia areaComum camuflagem comunicacoes computador garagem energia seguranca'),
  qg('arranhaCeu', 'grand', 10, 17, 'academia areaComum biblioteca computador comunicacoes enfermaria hangar laboratorio oficina antiIncendio defesa energia seguranca'),
  qg('baseLunar', 'titanesque', 20, 28, 'academia areaComum computador comunicacoes enfermaria hangar isolado laboratorio oficina prisao simulador antiIncendio defesa energia seguranca:2 efeito'),
  qg('baseMarinha', 'gigantesque', 14, 16, 'areaComum camuflagem computador comunicacoes doca isolado antiIncendio energia seguranca'),
  qg('covil', 'enorme', 14, 19, 'areaComum biblioteca camuflagem computador comunicacoes garagem isolado laboratorio prisao defesa energia seguranca'),
  qg('fortaleza', 'grand', 12, 22, 'academia areaComum camuflagem computador comunicacoes enfermaria garagem oficina prisao simulador defesa antiIncendio energia seguranca'),
  qg('mansao', 'enorme', 10, 19, 'academia areaComum camuflagem computador comunicacoes doca enfermaria garagem hangar laboratorio oficina energia seguranca'),
  qg('satelite', 'colossal', 20, 25, 'academia areaComum computador comunicacoes enfermaria hangar isolado laboratorio prisao simulador antiIncendio defesa energia seguranca efeito'),
  // Tamanho Duplo: paga-se o tamanho interior (Enorme); por fora é Médio.
  qg('sanctum', 'enorme', 10, 12, 'areaComum biblioteca camuflagem laboratorio oficina seguranca tamanhoDuplo'),
];

// Características: custo em pontos de equipamento de cada compra
export const FEATURES = {
  vehicule:{alarme:1, compartimentos:1, controleRemoto:1, estrepes:1, oleo:1, navegacao:1, fumaca:12, camuflagemVisual:4, camuflagemTotalVisual:8},
  qg:Object.fromEntries(['academia', 'area', 'areaComum', 'armadilhas', 'autoReparavel', 'biblioteca', 'camuflagem', 'computador', 'comunicacoes', 'doca', 'efeito', 'enfermaria', 'funcionarios', 'garagem', 'hangar', 'hermetico', 'isolado', 'laboratorio', 'limbo', 'oficina', 'portal', 'prisao', 'secreto', 'simulador', 'antiIncendio', 'defesa', 'energia', 'seguranca', 'tamanhoDuplo'].map(id => [id, 1])),
};
