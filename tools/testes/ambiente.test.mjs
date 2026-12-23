import { check, finish } from "./preparo.mjs";
const { adaptedKinds } = await import("../../module/helpers/ambient.mjs");

// Poder Movimento ligado com Adaptação ao ambiente de N graduações e os ambientes marcados
const movement = (rank, chosen, active = true) => ({
  type:'pouvoir', system:{activate:active},
  getFlag(scope, key) { return {preset:'movimento', movimentos:{adaptacao:rank}, adaptacao:chosen}[key]; },
});
const actor = (...items) => ({items});

check([...adaptedKinds(actor())], [], 'sem poder, sem adaptação');
check([...adaptedKinds(actor(movement(0, {movimento:true})))], [], 'graduação 0 não adapta');
check([...adaptedKinds(actor(movement(1, {movimento:true})))], ['movimento'], 'uma graduação, um ambiente');
check([...adaptedKinds(actor(movement(1, {movimento:true, visibilidade:true})))], ['movimento'], 'uma graduação só cobre o primeiro marcado');
check([...adaptedKinds(actor(movement(2, {movimento:true, visibilidade:true})))].sort(), ['movimento', 'visibilidade'], 'duas graduações cobrem os dois');
check([...adaptedKinds(actor(movement(2, {visibilidade:true})))], ['visibilidade'], 'só o marcado');
check([...adaptedKinds(actor(movement(2, {movimento:true}, false)))], [], 'poder desligado não adapta');

finish('ambiente');
