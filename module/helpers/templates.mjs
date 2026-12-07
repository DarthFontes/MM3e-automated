/**
 * Define a set of template paths to pre-load
 * Pre-loaded templates are compiled and cached for fast access when rendering
 * @return {Promise}
 */
export const preloadHandlebarsTemplates = async function() {

  // Define template paths to load
  const templatePaths = [
    // Attribute list partial.
    "systems/mm3e-automated/templates/parts/informations.html",
    "systems/mm3e-automated/templates/parts/vitesse.html",
    "systems/mm3e-automated/templates/parts/caracteristiques.html",
    "systems/mm3e-automated/templates/parts/attaque.html",
    "systems/mm3e-automated/templates/parts/strategie.html",
    "systems/mm3e-automated/templates/parts/listPouvoirs.html",
    "systems/mm3e-automated/templates/parts/pouvoirs.html",
    "systems/mm3e-automated/templates/parts/importations.html",
    "systems/mm3e-automated/templates/parts/options.html",
    "systems/mm3e-automated/templates/parts/informations-limited.html",
    "systems/mm3e-automated/templates/parts/bottom.html",
    "systems/mm3e-automated/templates/parts/effects.html",
    "systems/mm3e-automated/templates/parts/condicoes.html",
    "systems/mm3e-automated/templates/parts/limites.html",
    "systems/mm3e-automated/templates/limited-personnage-sheet.html",
    "systems/mm3e-automated/templates/limited-qg-sheet.html",
    "systems/mm3e-automated/templates/limited-vehicule-sheet.html",
    "systems/mm3e-automated/templates/dialog/parts/repeat.html",
  ];

  // Load the template parts
  return loadTemplates(templatePaths);
};