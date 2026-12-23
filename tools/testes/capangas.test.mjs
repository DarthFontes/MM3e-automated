import { check, finish } from "./preparo.mjs";
const { minionGroups } = await import("../../module/helpers/capangas.mjs");
const { sizeShift, grabBonus } = await import("../../module/helpers/powers.mjs");

const info = [
  {id:'a1', actorId:'A', minion:true, initiative:null},
  {id:'a2', actorId:'A', minion:true, initiative:null},
  {id:'a3', actorId:'A', minion:true, initiative:null},
  {id:'b1', actorId:'B', minion:true, initiative:null},
  {id:'h1', actorId:'H', minion:false, initiative:null},
  {id:'h2', actorId:'H', minion:false, initiative:null},
];

// Rolar todos: um líder por grupo de capangas; quem não é capanga rola sozinho
let r = minionGroups(info, info.map(c => c.id));
check(r.roll, ['a1', 'b1', 'h1', 'h2'], 'rolam: líderes e não capangas');
check(r.follow, [{id:'a2', leader:'a1'}, {id:'a3', leader:'a1'}], 'seguem o líder');

// Rolar só um capanga: os colegas sem iniciativa acompanham
r = minionGroups(info, ['a2']);
check(r.roll, ['a2'], 'só o escolhido rola');
check(r.follow, [{id:'a1', leader:'a2'}, {id:'a3', leader:'a2'}], 'colegas acompanham');

// Quem já rolou não é sobrescrito
const rolled = info.map(c => c.id === 'a3' ? {...c, initiative:7} : c);
r = minionGroups(rolled, ['a1']);
check(r.follow, [{id:'a2', leader:'a1'}], 'iniciativa existente é mantida');

// Alongamento e tamanho
const power = (preset, rank, activate = true) => ({type:'pouvoir', getFlag:() => preset, system:{activate, cout:{rang:rank}}});
const actor = (items, puissance = 10) => ({items:items, system:{puissance:puissance}});

check(sizeShift(actor([power('croissance', 4), power('retrecissement', 1)])), 3, 'tamanho: crescimento menos encolhimento');
check(sizeShift(actor([power('croissance', 4, false)])), 0, 'tamanho: efeito desligado não conta');
check(grabBonus(actor([power('alongamento', 12)], 10)), 10, 'agarrar limitado pelo NP');
check(grabBonus(actor([power('alongamento', 6), power('membrosExtras', 8)], 10)), 11, 'agarrar soma Membros Extras até 5');

finish('capangas');
