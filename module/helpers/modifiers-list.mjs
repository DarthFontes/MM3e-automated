/**
 * Catálogo de modificadores (extras e falhas) do Livro Básico.
 * Arquivo sem dependências: usado pela biblioteca, pela ficha e pelas rolagens.
 *
 * Cada linha: [id, tipo, fixo, valor, auto]
 *  - fixo=true  : pontos somados ao custo final (o valor costuma ser o número de graduações);
 *  - fixo=false : pontos por graduação do efeito.
 *  - auto       : true quando o sistema aplica o efeito mecânico sozinho.
 */
import { EFFECT_MODIFIERS } from "./modifiers-effects.mjs";

const SCOPE = 'mm3e-automated';

export const MODIFIERS = [
  // Extras
  ['acurado', 'extra', true, 1, true],
  ['afetaCorporeo', 'extra', true, 1],
  ['afetaIntangivel', 'extra', true, 1, true],
  ['afetaObjetos', 'extra', false, 1],
  ['afetaOutros', 'extra', false, 1],
  ['afetaTangivel', 'extra', true, 1],
  ['alcance', 'extra', true, 1],
  ['alcanceEstendido', 'extra', true, 1],
  ['area', 'extra', false, 1, true],
  ['ataque', 'extra', false, 0],
  ['aumentarMassa', 'extra', true, 1],
  ['caracteristica', 'extra', true, 1],
  ['condicional', 'extra', true, 1],
  ['contagioso', 'extra', false, 1, true],
  ['descritorVariavel', 'extra', true, 1],
  ['dimensional', 'extra', true, 1],
  ['distanciaAumentada', 'extra', false, 1],
  ['dividido', 'extra', true, 1],
  ['duracaoAumentada', 'extra', false, 1],
  ['efeitoAlternativo', 'extra', true, 1],
  ['efeitoSecundario', 'extra', false, 1, true],
  ['impenetravel', 'extra', false, 1, true],
  ['inato', 'extra', true, 1],
  ['incuravel', 'extra', true, 1],
  ['indireto', 'extra', true, 1, true],
  ['ligado', 'extra', true, 0, true],
  ['multiataque', 'extra', false, 1, true],
  ['penetrante', 'extra', true, 1, true],
  ['preciso', 'extra', true, 1],
  ['reacao', 'extra', true, 1],
  ['resistenciaAlternativa', 'extra', false, 0],
  ['reversivel', 'extra', true, 1],
  ['ricochetear', 'extra', true, 1, true],
  ['seletivo', 'extra', false, 1, true],
  ['sonifero', 'extra', true, 1, true],
  ['sustentado', 'extra', false, 0],
  ['sutil', 'extra', true, 1],
  ['teleguiado', 'extra', true, 1, true],
  ['traicoeiro', 'extra', true, 1],
  // Falhas
  ['acaoAumentada', 'defaut', false, 1],
  ['alcanceDiminuido', 'defaut', true, 1],
  ['alcanceReduzido', 'defaut', false, 1],
  ['ativacao', 'defaut', true, 1],
  ['baseadoAgarrar', 'defaut', false, 1],
  ['cansativo', 'defaut', false, 1, true],
  ['concentracao', 'defaut', false, 1],
  ['dependenteSentido', 'defaut', false, 1],
  ['dissipacao', 'defaut', false, 1, true],
  ['distracao', 'defaut', false, 1, true],
  ['efeitoColateral', 'defaut', false, 1, true],
  ['exigeTeste', 'defaut', true, 1],
  ['impreciso', 'defaut', true, 1, true],
  ['inconstante', 'defaut', false, 1, true],
  ['incontrolavel', 'defaut', false, 1, true],
  ['limitado', 'defaut', false, 1],
  ['peculiaridade', 'defaut', true, 1],
  ['perceptivel', 'defaut', true, 1],
  ['permanente', 'defaut', true, 1],
  // Removível vale o número de pontos descontados a cada 5 do custo final (1, ou 2 se Facilmente Removível)
  ['removivel', 'defaut', true, 1, true],
  ['resistivel', 'defaut', false, 1, true],
  ['retroalimentacao', 'defaut', false, 1, true],
].map(([id, type, fixe, value, auto]) => ({id, type, fixe, value, auto:!!auto}))
  // Os exclusivos de um efeito têm a lista `effects`
  .concat(EFFECT_MODIFIERS);

export const MODIFIER_IDS = MODIFIERS.map(m => m.id);

const normalise = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Modificador do catálogo que corresponde a uma entrada de extras/defauts (ou undefined)
export function modOfEntry(mod) {
  const byId = MODIFIERS.find(m => m.id === mod?.mm3mod);

  if(byId) return byId;

  const wanted = normalise(mod?.name);

  return MODIFIERS.find(m => normalise(game.i18n?.localize?.(`MM3.MODIFICADOR.${m.id}.Nom`)) === wanted);
}

// Modificadores de um poder: [{id, rank}], pelo marcador ou, na falta dele, pelo nome.
export function modsOf(item) {
  const result = [];

  for(const group of ['extras', 'defauts']) {
    for(const mod of Object.values(item?.system?.[group] ?? {})) {
      const found = modOfEntry(mod);

      if(!found) continue;

      const cost = mod.data?.cout ?? {};
      const rank = found.fixe && Number(cost.value) > 0 ? Number(cost.value) : 1;

      result.push({id:found.id, rank:rank});
    }
  }

  return result;
}

// Valor de custo do modificador no poder, ou null quando o poder não o tem
export function modValue(item, id) {
  for(const group of ['extras', 'defauts']) {
    for(const mod of Object.values(item?.system?.[group] ?? {})) {
      if(modOfEntry(mod)?.id === id) return Number(mod.data?.cout?.value) || 0;
    }
  }

  return null;
}

// Removível: desconto aplicado ao custo final, arredondando os blocos de 5 para cima
export const removableCost = (total, per5) => per5 ? Math.max(total-per5*Math.ceil(total/5), 1) : total;

export const modFlag = (document) => document.getFlag?.(SCOPE, 'mod') ?? '';
