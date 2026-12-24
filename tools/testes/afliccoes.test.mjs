import { makeActor, check, finish } from "./preparo.mjs";
const { lowerOf, recordAffliction, replaceLower } = await import("../../module/helpers/afflictions.mjs");
const { toleranceBonus } = await import("../../module/helpers/sante.mjs");

// Graus: 1 tonto/fatigado, 2 caído/atordoado, 3 adormecido (o 3º grau aparece duas vezes)
const levels = [['dazed', 'tired'], ['prone', 'stun'], ['sleep'], ['sleep']];

check(lowerOf(levels, 1), [], '1º grau não substitui nada');
check(lowerOf(levels, 2), ['dazed', 'tired'], '2º grau substitui as condições do 1º');
check(lowerOf(levels, 3), ['dazed', 'tired', 'prone', 'stun'], '3º grau substitui as dos graus 1 e 2');
check(lowerOf(levels, 4), ['dazed', 'tired', 'prone', 'stun'], 'acima do 3º grau, o mesmo do 3º');
check(lowerOf([['dazed'], ['dazed', 'stun']], 2), [], 'condição repetida no grau novo é mantida');
check(lowerOf([], 2), [], 'sem graus configurados');

// A condição de grau menor sai do alvo quando o grau sobe
const atk = {_id:'a', exc:{cumulativo:true}, save:{affliction:{type:'vigueur'}}, repeat:{affliction:levels.map(status => ({value:0, status}))}};
let actor = makeActor();
await actor.createEmbeddedDocuments('ActiveEffect', [{statuses:['dazed']}, {statuses:['tired']}, {statuses:['slow']}]);
await replaceLower(actor, atk, 2);
check(actor.ids(), ['slow'], 'tonto e fatigado saem; condição de outra fonte fica');

// Registro da recuperação: o cumulativo leva só as condições do grau novo
actor = makeActor();
await recordAffliction(actor, atk, ['dazed'], 15, 1);
await recordAffliction(actor, atk, ['prone'], 15, 2);
check(actor.getFlag('x', 'afflictions').map(a => a.statuses), [['prone']], 'registro do 2º grau sem o 1º');

// Tolerância Maior: só vale contra descritores de tolerância
const talent = {type:'talent', getFlag:() => 'toleranciaMaior', system:{rang:1}};
const hero = makeActor({items:[talent]});
check(toleranceBonus(hero, {descripteur:'Calor'}), 5, 'calor');
check(toleranceBonus(hero, {descripteur:'gelo; mental'}), 5, 'gelo');
check(toleranceBonus(hero, {extras:{descriptors:'Fadiga'}}), 5, 'fadiga na lista do poder');
check(toleranceBonus(hero, {descripteur:'Fogo'}), 0, 'fogo não é tolerância');
check(toleranceBonus(makeActor(), {descripteur:'Calor'}), 0, 'sem a vantagem');

finish('afliccoes');
