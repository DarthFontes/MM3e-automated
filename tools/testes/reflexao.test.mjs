import { makeActor, check, finish, chat } from "./preparo.mjs";
const { reflection, sayImmune, immuneNotes } = await import("../../module/helpers/sante.mjs");

// Poder Imunidade (veneno) ligado, com ou sem os extras Reflexão e Redirecionar
const immunity = extras => ({
  id:'i1', type:'pouvoir', name:'Imunidade',
  flags:{preset:'immunite', imunidades:[{id:'veneno', descripteur:''}]},
  getFlag(scope, key) { return this.flags[key]; },
  system:{activate:true, extras:Object.fromEntries(extras.map((id, n) => [n+1, {mm3mod:id, data:{cout:{value:1}}}]))},
});
const actorWith = extras => {
  const actor = makeActor({items:[immunity(extras)]});

  actor.items.filter = fn => [...actor.items].filter(fn);

  return actor;
};

check(reflection(actorWith([]), 'affliction', 'vigueur', 'veneno'), {reflect:false, redirect:false}, 'sem extras');
check(reflection(actorWith(['refletir']), 'affliction', 'vigueur', 'veneno'), {reflect:true, redirect:false}, 'só Reflexão');
check(reflection(actorWith(['refletir', 'redirecionar']), 'affliction', 'vigueur', 'veneno'), {reflect:true, redirect:true}, 'Reflexão e Redirecionar');
check(reflection(actorWith(['refletir']), 'affliction', 'vigueur', 'fogo'), {reflect:false, redirect:false}, 'outro descritor não reflete');

// A mensagem de imunidade leva o botão Refletir só quando há o que oferecer
const actor = actorWith(['refletir']);
await sayImmune(actor, immuneNotes(actor, 'affliction', 'vigueur', 'veneno'), {from:{token:'t1'}, atk:'{}', str:'{}', redirect:false});
check(chat.at(-1).flags['mm3e-automated'].refletir.from, {token:'t1'}, 'a mensagem guarda quem atacou');
await sayImmune(actor, []);
check(chat.at(-1).flags, undefined, 'sem oferta, sem botão');

finish('reflexao');
