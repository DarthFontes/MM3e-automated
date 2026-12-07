/**
 * Tema escuro das fichas e janelas do sistema (preferência de cada usuário).
 * As cores ficam em styles/dark.css, gerado por tools/tema-escuro.cjs, e só valem com body.mm3-dark.
 */
const SCOPE = 'mm3e-automated';

const apply = value => document.body.classList.toggle('mm3-dark', !!value);

export function registerTema() {
  game.settings.register(SCOPE, 'temaEscuro', {
    name:'MM3.TEMA.Config',
    hint:'MM3.TEMA.ConfigAjuda',
    scope:'client',
    config:true,
    type:Boolean,
    default:false,
    onChange:apply,
  });

  apply(game.settings.get(SCOPE, 'temaEscuro'));
}
