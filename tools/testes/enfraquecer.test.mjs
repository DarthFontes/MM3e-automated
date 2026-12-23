import { makeActor, check, finish, dialogAnswers, chat } from "./preparo.mjs";
const { applyWeaken, restoreWeaken, weakenedSkill, listWeakenTraits } = await import("../../module/helpers/sante.mjs");

// Lista de traços
const traits = listWeakenTraits();
check('competence.athletisme' in traits, true, 'perícia na lista');
check('competence.new' in traits, false, 'perícia nova fora da lista');
check('pouvoir' in traits, true, 'poder na lista');

// Perícia: 2 graduações por ponto, no máximo as graduações da perícia
const skilled = makeActor({flags:{affaibli:[{trait:'competence.athletisme', points:2}]}});
check(weakenedSkill(skilled, 'athletisme', 10, 6), 6, '2 pontos tiram 4 graduações');
check(weakenedSkill(skilled, 'athletisme', 10, 3), 7, 'limitado às graduações da perícia');
check(weakenedSkill(skilled, 'perception', 10, 6), 10, 'outra perícia não muda');

// Poder do alvo: escolhe o poder, perde graduações e as recupera aos poucos
const power = {id:'p1', type:'pouvoir', name:'Raio', system:{special:'', cout:{rang:8, parrang:2, modrang:0}}};
const target = makeActor({items:[power]});

dialogAnswers.push('p1');
await applyWeaken(target, 'pouvoir', 4, 6);
check(target.flags.affaibli[0], {trait:'pouvoir.p1', points:4, base:8}, 'guarda a graduação de antes');
check(power.updates.at(-1)['system.cout.rang'], 6, '4 pontos a 2 por graduação tiram 2');

await restoreWeaken(target, 2);
check(power.updates.at(-1)['system.cout.rang'], 7, 'recupera 1 graduação');
await restoreWeaken(target, 2);
check(power.updates.at(-1)['system.cout.rang'], 8, 'volta à graduação original');
check(target.flags.affaibli, [], 'nada mais enfraquecido');

// Sem poder para enfraquecer: não faz nada
const empty = makeActor();
dialogAnswers.push('x');
await applyWeaken(empty, 'pouvoir', 4, 6);
check(empty.flags.affaibli, undefined, 'sem poder, sem registro');

finish('enfraquecer');
