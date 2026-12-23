import { check, finish } from "./preparo.mjs";
const { nextActions } = await import("../../module/helpers/conditions.mjs");

const turn = {combat:'c1', round:1, turn:0};

// Primeira ação do turno: uma ação
let state = nextActions(undefined, turn, 'pwr:raio');
check([state.count, state.repeat], [1, false], 'primeira ação');

// Repetir a mesma ação (tentar de novo) não conta como outra
state = nextActions(state.data, turn, 'pwr:raio');
check([state.count, state.repeat], [1, true], 'repetir a mesma ação');

// Uma ação diferente é a segunda
state = nextActions(state.data, turn, 'attaque:soco:3');
check([state.count, state.repeat], [2, false], 'segunda ação');

// Repetir a segunda não pede nada de novo
state = nextActions(state.data, turn, 'attaque:soco:3');
check([state.count, state.repeat], [2, true], 'repetir a segunda');

// Outro turno ou outra rodada zera a contagem
check(nextActions(state.data, {combat:'c1', round:2, turn:0}, 'pwr:raio').count, 1, 'nova rodada zera');
check(nextActions(state.data, {combat:'c1', round:1, turn:1}, 'pwr:raio').count, 1, 'outro turno zera');
check(nextActions(state.data, {combat:'c2', round:1, turn:0}, 'pwr:raio').count, 1, 'outro combate zera');

finish('acoes');
