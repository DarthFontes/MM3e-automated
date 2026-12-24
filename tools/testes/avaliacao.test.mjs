import { makeActor, check, finish } from "./preparo.mjs";
const { evaluate, tranceBreath } = await import("../../module/helpers/avaliacao.mjs");

const fighter = (contact, esquive, parade) => {
  const actor = makeActor({});
  actor.system.competence = {combatcontact:{list:{a:{total:contact}}}, combatdistance:{list:{}}};
  actor.system.defense = {esquive:{total:esquive}, parade:{total:parade}};

  return actor;
};

const me = fighter(8, 6, 6);
const foe = fighter(10, 6, 4);

check(evaluate(me, foe, 0), [], 'sem vitória nada é revelado');

const one = evaluate(me, foe, 1);
check(one.length, 3, 'só os bônus que os dois têm são comparados');
check(one.every(l => !/<b>/.test(l)), true, 'com um grau, nenhum valor exato');

const two = evaluate(me, foe, 2);
check(two.filter(l => /<b>/.test(l)).length, 1, 'cada grau extra revela um bônus exato');
check(/<b>10<\/b>/.test(two[0]), true, 'o primeiro revelado é o ataque do alvo');

const many = evaluate(me, foe, 9);
check(many.every(l => /<b>/.test(l)), true, 'graus de sobra revelam tudo');

check(tranceBreath(3, 4), 24, 'transe: fôlego com Vigor + Percepção (10 + 2 por graduação)');
check(tranceBreath(3, 0), 16, 'sem Percepção vale só o Vigor');

const { threatsOf, matchesThreat } = await import('../../module/helpers/advantages.mjs');
const threats = threatsOf(['Segunda Chance (Queda)', 'Segunda Chance: Armadilhas'], 'Segunda Chance');
check(threats, ['queda', 'armadilhas'], 'a ameaça é o que vem depois do nome da vantagem');
check(threatsOf(['Segunda Chance'], 'Segunda Chance'), [], 'sem ameaça escrita não há o que conferir');
check(matchesThreat(['queda'], 'Atletismo — Queda do prédio'), true, 'o teste cita a ameaça');
check(matchesThreat(['armadilhas'], 'Perícia: Segurança (armadilha)'), true, 'plural e singular batem');
check(matchesThreat(['queda'], 'Dano: Rajada de fogo'), false, 'outro teste não bate');

finish('avaliacao');
