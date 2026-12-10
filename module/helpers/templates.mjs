/**
 * Define a set of template paths to pre-load
 * Pre-loaded templates are compiled and cached for fast access when rendering
 * @return {Promise}
 */
export const preloadHandlebarsTemplates = async function () {
  return loadTemplates([
    // Actor partials.
    'systems/twilight-sword/templates/actor/parts/actor-features.hbs',
    'systems/twilight-sword/templates/actor/parts/actor-items.hbs',
    'systems/twilight-sword/templates/actor/parts/actor-spells.hbs',
    'systems/twilight-sword/templates/actor/parts/actor-effects.hbs',
    // Item partials
    'systems/twilight-sword/templates/item/parts/item-effects.hbs',
  ]);
};
