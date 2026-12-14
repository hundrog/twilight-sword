// Import document classes.
import { TwilightSwordActor } from './documents/actor.mjs';
import { TwilightSwordItem } from './documents/item.mjs';
import { TwilightSwordCombat } from './documents/combat.mjs';
// Import sheet classes.
import { TwilightSwordActorSheet } from './sheets/actor-sheet.mjs';
import { TwilightSwordItemSheet } from './sheets/item-sheet.mjs';
// Import helper/utility classes and constants.
import { preloadHandlebarsTemplates } from './helpers/templates.mjs';
import { TWILIGHT_SWORD } from './helpers/config.mjs';
// Import DataModel classes
import * as models from './data/_module.mjs';

/* -------------------------------------------- */
/*  Init Hook                                   */
/* -------------------------------------------- */

Hooks.once('init', function () {
  // Add utility classes to the global game object so that they're more easily
  // accessible in global contexts.
  game.twilightsword = {
    TwilightSwordActor,
    TwilightSwordItem,
    rollItemMacro,
  };

  // Add custom constants for configuration.
  CONFIG.TWILIGHT_SWORD = TWILIGHT_SWORD;

  /**
   * Set an initiative formula for the system
   * @type {String}
   */
  CONFIG.Combat.initiative = {
    formula: '1d12',
    decimals: 2,
  };

  // Define custom Document and DataModel classes
  CONFIG.Combat.documentClass = TwilightSwordCombat;
  CONFIG.Actor.documentClass = TwilightSwordActor;

  // Note that you don't need to declare a DataModel
  // for the base actor/item classes - they are included
  // with the Character/NPC as part of super.defineSchema()
  CONFIG.Actor.dataModels = {
    champion: models.TwilightSwordChampion,
    npc: models.TwilightSwordNPC,
    monster: models.TwilightSwordNPC,
  };
  CONFIG.Item.documentClass = TwilightSwordItem;
  CONFIG.Item.dataModels = {
    weapon: models.TwilightSwordItem,
    armor: models.TwilightSwordItem,
    consumable: models.TwilightSwordItem,
    spell: models.TwilightSwordSpell,
    feature: models.TwilightSwordFeature,
  };

  // Active Effects are never copied to the Actor,
  // but will still apply to the Actor from within the Item
  // if the transfer property on the Active Effect is true.
  CONFIG.ActiveEffect.legacyTransferral = false;

  // Register sheet application classes (V2)
  const DocumentSheetConfig = foundry.applications.apps.DocumentSheetConfig ?? foundry.applications.config.DocumentSheetConfig;
  const unregister = (doc, sheet) => {
    try { DocumentSheetConfig.unregisterSheet(doc, 'core', sheet); } catch (e) { /* ignore */ }
  };
  const ActorSheetV1 = foundry.appv1?.sheets?.ActorSheet ?? globalThis.ActorSheet;
  const ItemSheetV1 = foundry.appv1?.sheets?.ItemSheet ?? globalThis.ItemSheet;
  unregister(Actor, ActorSheetV1);
  DocumentSheetConfig.registerSheet(Actor, 'twilight-sword', TwilightSwordActorSheet, {
    makeDefault: true,
    label: 'TWILIGHT_SWORD.SheetLabels.Actor',
  });
  unregister(Item, ItemSheetV1);
  DocumentSheetConfig.registerSheet(Item, 'twilight-sword', TwilightSwordItemSheet, {
    makeDefault: true,
    label: 'TWILIGHT_SWORD.SheetLabels.Item',
  });

  // Preload Handlebars templates.
  return preloadHandlebarsTemplates();
});

/* -------------------------------------------- */
/*  Handlebars Helpers                          */
/* -------------------------------------------- */

// If you need to add Handlebars helpers, here is a useful example:
Handlebars.registerHelper('toLowerCase', function (str) {
  return str.toLowerCase();
});

/* -------------------------------------------- */
/*  Ready Hook                                  */
/* -------------------------------------------- */

Hooks.once('ready', function () {
  // Wait to register hotbar drop hook on ready so that modules could register earlier if they want to
  Hooks.on('hotbarDrop', (bar, data, slot) => createItemMacro(data, slot));

  // Damage buttons are rendered inside chat messages, so handle them globally.
  document.addEventListener('click', rollWeaponDamageFromChat);
});

/* -------------------------------------------- */
/*  Chat Damage Button                          */
/* -------------------------------------------- */

/**
 * Roll a weapon's damage when its attack succeeds in chat.
 * @param {ClickEvent} event  The originating click event.
 */
async function rollWeaponDamageFromChat(event) {
  const button = event.target.closest?.('.ts-damage-btn');
  if (!button) return;
  event.preventDefault();

  const item = await fromUuid(button.dataset.itemUuid);
  const actor = item?.actor;
  if (!item || !actor) {
    ui.notifications.warn('TWILIGHT_SWORD.Roll.DamageItemMissing');
    return;
  }
  if (!game.user.isGM && !actor.isOwner) {
    ui.notifications.warn('TWILIGHT_SWORD.Roll.NotOwner');
    return;
  }

  const roll = await new Roll(button.dataset.formula, actor.getRollData()).evaluate();
  return roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor }),
    flavor: game.i18n.format('TWILIGHT_SWORD.Roll.DamageFlavor', { name: item.name }),
  });
}

/* -------------------------------------------- */
/*  Hotbar Macros                               */
/* -------------------------------------------- */

/**
 * Create a Macro from an Item drop.
 * Get an existing item macro if one exists, otherwise create a new one.
 * @param {Object} data     The dropped data
 * @param {number} slot     The hotbar slot to use
 * @returns {Promise}
 */
async function createItemMacro(data, slot) {
  // First, determine if this is a valid owned item.
  if (data.type !== 'Item') return;
  if (!data.uuid.includes('Actor.') && !data.uuid.includes('Token.')) {
    return ui.notifications.warn(
      'You can only create macro buttons for owned Items'
    );
  }
  // If it is, retrieve it based on the uuid.
  const item = await Item.fromDropData(data);

  // Create the macro command using the uuid.
  const command = `game.twilightsword.rollItemMacro("${data.uuid}");`;
  let macro = game.macros.find(
    (m) => m.name === item.name && m.command === command
  );
  if (!macro) {
    macro = await Macro.create({
      name: item.name,
      type: 'script',
      img: item.img,
      command: command,
      flags: { 'twilight-sword.itemMacro': true },
    });
  }
  game.user.assignHotbarMacro(macro, slot);
  return false;
}

/**
 * Create a Macro from an Item drop.
 * Get an existing item macro if one exists, otherwise create a new one.
 * @param {string} itemUuid
 */
function rollItemMacro(itemUuid) {
  // Reconstruct the drop data so that we can load the item.
  const dropData = {
    type: 'Item',
    uuid: itemUuid,
  };
  // Load the item from the uuid.
  Item.fromDropData(dropData).then((item) => {
    // Determine if the item loaded and if it's an owned item.
    if (!item || !item.parent) {
      const itemName = item?.name ?? itemUuid;
      return ui.notifications.warn(
        `Could not find item ${itemName}. You may need to delete and recreate this macro.`
      );
    }

    // Trigger the item roll
    item.roll();
  });
}
