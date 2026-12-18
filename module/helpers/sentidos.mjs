/**
 * Efeito Sentidos (Livro Básico): cada opção custa graduações do efeito.
 * O que muda a rolagem (cobertura, camuflagem, ilusão) é aplicado; o resto vira lembrete.
 * Sem importações, porque cover.mjs e common.mjs usam este módulo.
 */
const SCOPE = 'mm3e-automated';

// [id, graduações]. Os quatro primeiros mantêm as chaves antigas da ficha.
export const SENSE_OPTIONS = [
  ['acurado', 2], ['acuradoTipo', 4],
  ['contra', 2], ['contraTodos', 5], ['contraIlusao', 2],
  ['infravisao', 1], ['escuro', 2], ['ultravisao', 1], ['penumbra', 1], ['penetra', 4],
  ['agucado', 1], ['agucadoTipo', 2], ['analitico', 1], ['analiticoTipo', 2],
  ['distancia', 1], ['estendido', 1], ['radial', 1], ['radialTipo', 2], ['rapido', 1],
  ['deteccao', 1], ['deteccaoDist', 2], ['percepcao', 1], ['percepcaoDupla', 2],
  ['rastrear', 1], ['rastrear2', 2], ['perigo', 1],
  ['direcao', 1], ['distanciaSentido', 1], ['tempo', 1],
  ['ultraAudicao', 1], ['radio', 1], ['elo', 1],
  ['micro1', 1], ['micro2', 2], ['micro3', 3], ['micro4', 4],
  ['poscognicao', 4], ['poscognicaoLimitada', 2], ['precognicao', 4],
];

export const SENSES = Object.fromEntries(SENSE_OPTIONS);

const quantity = value => value === true ? 1 : Math.max(0, Math.floor(Number(value) || 0));

// Quantas vezes cada opção foi escolhida no poder
export function sensesChosen(item) {
  const flags = item?.getFlag?.(SCOPE, 'sentidos') ?? {};

  return Object.fromEntries(SENSE_OPTIONS.map(([id]) => [id, quantity(flags[id])]).filter(([, qty]) => qty > 0));
}

// Graduações gastas com as opções escolhidas
export const sensesCost = chosen => Object.entries(chosen).reduce((sum, [id, qty]) => sum+(SENSES[id] ?? 0)*qty, 0);

// Lista da ficha do poder: cada opção com a quantidade e o resumo de graduações
export function sensesContext(item) {
  const chosen = sensesChosen(item);
  const rank = Number(item.system?.cout?.rang) || 0;
  const used = sensesCost(chosen);

  return {
    list:SENSE_OPTIONS.map(([id, cost]) => ({id:id, cost:cost, label:`MM3.SENTIDOS.${id}`, qty:chosen[id] ?? 0})),
    used:used,
    rank:rank,
    over:used > rank,
  };
}

// Penalidade de Percepção por distância: -1 para cada 3 m, e cada Estendido divide por 10
export function distancePenalty(metres, extended = 0) {
  const distance = Math.max(0, Number(metres) || 0);

  return -Math.floor(distance/(3*10**Math.max(0, extended)));
}

// Graus de sucesso contra uma CD (0 se falhou)
export const degreesOf = (total, dc) => total >= dc ? 1+Math.floor((total-dc)/5) : 0;
