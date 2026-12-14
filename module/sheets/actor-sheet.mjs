import {
  onManageActiveEffect,
  prepareActiveEffectCategories,
} from '../helpers/effects.mjs';

const { api, sheets } = foundry.applications;

/**
 * Extend the basic ActorSheetV2 with system-specific logic.
 * @extends {ActorSheetV2}
 */
export class TwilightSwordActorSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ['twilight-sword', 'sheet', 'actor'],
    position: {
      width: 960,
      height: 800,
    },
    window: {
      resizable: true,
    },
    form: {
      submitOnChange: true,
    },
    actions: {
      editImage: TwilightSwordActorSheet._onEditImage,
      viewDoc: TwilightSwordActorSheet._viewDoc,
      createDoc: TwilightSwordActorSheet._createDoc,
      deleteDoc: TwilightSwordActorSheet._deleteDoc,
      roll: TwilightSwordActorSheet._onRoll,
      toggleEquip: TwilightSwordActorSheet._toggleEquip,
    },
  };

  /** @override */
  static PARTS = {
    form: {
      template: 'systems/twilight-sword/templates/actor/actor-sheet.hbs',
      templates: [
        'systems/twilight-sword/templates/actor/actor-champion-sheet.hbs',
        'systems/twilight-sword/templates/actor/actor-npc-sheet.hbs',
        'systems/twilight-sword/templates/actor/actor-monster-sheet.hbs',
      ],
      scrollable: [''],
    },
  };

  /** @override */
  tabGroups = {
    primary: 'attributes',
  };

  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;
    const actorData = actor.toPlainObject();

    context.actor = actor;
    context.system = actorData.system;
    context.flags = actorData.flags;
    context.config = CONFIG.TWILIGHT_SWORD;
    context.isEditable = this.isEditable;
    context.editable = this.isEditable;
    context.isOwner = this.document.isOwner;

    // Prepare items.
    this._prepareItems(context);

    // Enrich biography/notes for display.
    const TextEditorRef = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    const rollData = actor.getRollData();
    context.enrichedBiography = await TextEditorRef.enrichHTML(actor.system.biography ?? '', {
      secrets: this.document.isOwner,
      rollData,
      relativeTo: actor,
    });

    // Prepare active effects.
    context.effects = prepareActiveEffectCategories(actor.allApplicableEffects());

    // Tabs
    context.tabs = this._getTabsContext();

    return context;
  }

  /**
   * Prepare tab metadata.
   */
  _getTabsContext() {
    const active = this.tabGroups.primary ?? 'attributes';
    const tabs = {
      attributes: { id: 'attributes', group: 'primary', label: game.i18n.localize('TWILIGHT_SWORD.Tabs.Attributes') },
      inventory: { id: 'inventory', group: 'primary', label: game.i18n.localize('TWILIGHT_SWORD.Tabs.Inventory') },
      features: { id: 'features', group: 'primary', label: game.i18n.localize('TWILIGHT_SWORD.Tabs.Features') },
    };
    for (const [id, tab] of Object.entries(tabs)) {
      tab.cssClass = id === active ? 'active' : '';
      tab.active = id === active;
    }
    return tabs;
  }

  /**
   * Organize and classify Items for Actor sheets.
   */
  _prepareItems(context) {
    const weapons = [];
    const armor = [];
    const consumables = [];
    const gear = [];
    const features = [];
    const spells = [];

    for (let i of this.document.items) {
      const item = i.toPlainObject();
      item.img = item.img || Item.DEFAULT_ICON;
      if (i.type === 'weapon') {
        item.damageLabel = `${item.system.damage?.diceNum ?? 1}${item.system.damage?.diceSize ?? 'd6'}`;
        item.featLabels = Object.entries(CONFIG.TWILIGHT_SWORD.weaponFeats ?? {})
          .filter(([key]) => i.system.feats?.[key])
          .map(([, label]) => game.i18n.localize(label))
          .join(' · ');
        weapons.push(item);
        if (i.system.equipped) gear.push(item);
      } else if (i.type === 'armor') {
        const armorType = i.system.armorType || 'clothing';
        item.armorTypeLabel = game.i18n.localize(`TWILIGHT_SWORD.ArmorType.${armorType.capitalize()}`);
        armor.push(item);
        if (i.system.equipped) gear.push(item);
      } else if (i.type === 'consumable') {
        consumables.push(item);
      } else if (i.type === 'feature') {
        features.push(item);
      } else if (i.type === 'spell') {
        spells.push(item);
      } else if (i.type === 'item') {
        if (i.system.equipped) gear.push(item);
      }
    }

    context.weapons = weapons;
    context.armor = armor;
    context.consumables = consumables;
    context.gear = gear;
    context.features = features;
    context.spells = spells;
    context.inventoryUsed = consumables.length + weapons.length + armor.length;
  }

  /* -------------------------------------------- */
  /*  Action Handlers                             */
  /* -------------------------------------------- */

  /**
   * Handle changing a Document's image.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _onEditImage(event, target) {
    const attr = target.dataset.edit;
    const current = foundry.utils.getProperty(this.document, attr);
    const FilePickerImpl = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const fp = new FilePickerImpl({
      type: 'image',
      current,
      callback: (path) => {
        this.document.update({ [attr]: path });
      },
      top: this.position.top + 40,
      left: this.position.left + 10,
    });
    return fp.browse();
  }

  /**
   * Render an owned item sheet.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _viewDoc(event, target) {
    const doc = this._getEmbeddedDocument(target);
    doc?.sheet.render(true);
  }

  /**
   * Create an owned item.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _createDoc(event, target) {
    const type = target.dataset.type;
    if (!type) return;
    const name = `New ${type.capitalize()}`;
    const itemData = {
      name,
      type,
      system: {},
    };
    return await this.document.createEmbeddedDocuments('Item', [itemData]);
  }

  /**
   * Delete an owned item.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _deleteDoc(event, target) {
    const doc = this._getEmbeddedDocument(target);
    if (!doc) return;

    // Keep the actor's AC in sync if an equipped armor is removed.
    if (doc.type === 'armor' && doc.system.equipped) {
      const currentAc = Number(this.document.system.attributes.ac.value ?? 0);
      const armorValue = Number(doc.system.armor ?? 0);
      await this.document.update({ 'system.attributes.ac.value': Math.max(0, currentAc - armorValue) });
    }
    await doc.delete();
  }

  /**
   * Toggle equip state for an armor item. The actor's AC gains the armor value
   * of the equipped armor (other equipped armors are unequipped first).
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _toggleEquip(event, target) {
    const doc = this._getEmbeddedDocument(target);
    if (!doc) return;

    const actor = this.document;
    const isArmor = doc.type === 'armor';
    const willEquip = !doc.system.equipped;

    if (isArmor) {
      const armors = actor.items.filter((i) => i.type === 'armor');
      const previousContribution = armors.reduce((total, i) => (
        total + (i.system.equipped ? Number(i.system.armor ?? 0) : 0)
      ), 0);
      const newContribution = willEquip ? Number(doc.system.armor ?? 0) : 0;

      const updates = [];
      for (const item of armors) {
        if (item.id === doc.id) updates.push({ _id: item.id, 'system.equipped': willEquip });
        else if (item.system.equipped) updates.push({ _id: item.id, 'system.equipped': false });
      }
      if (updates.length) await actor.updateEmbeddedDocuments('Item', updates);

      const delta = newContribution - previousContribution;
      if (delta !== 0) {
        const currentAc = Number(actor.system.attributes.ac.value ?? 0);
        await actor.update({ 'system.attributes.ac.value': Math.max(0, currentAc + delta) });
      }
      return;
    }

    // Generic toggle for non-armor items.
    await doc.update({ 'system.equipped': willEquip });
  }

  /**
   * Handle clickable rolls.
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async _onRoll(event, target) {
    event.preventDefault();
    const dataset = target.dataset;

    // Roll Under d12 by ability.
    if (dataset.rollType === 'ability') {
      const key = dataset.ability;
      const score = Number(this.document.system.abilities?.[key]?.value ?? 0);
      const label = dataset.label ?? key;
      return this._rollUnderD12({ score, label });
    }

    // Roll Under d12 attack, using the weapon's configured attribute.
    if (dataset.rollType === 'weapon') {
      const doc = this._getEmbeddedDocument(target);
      if (!doc) return;
      const key = doc.system.attribute || 'str';
      const score = Number(this.document.system.abilities?.[key]?.value ?? 0);
      const abilityLabel = game.i18n.localize(CONFIG.TWILIGHT_SWORD.abilities[key] ?? key);
      const damage = `${doc.system.damage?.diceNum ?? 1}${doc.system.damage?.diceSize ?? 'd6'}`;
      return this._rollUnderD12({
        score,
        label: doc.name,
        detail: `${abilityLabel} · ${damage}`,
        damage,
        itemUuid: doc.uuid,
      });
    }

    // Handle rolls that supply the formula directly.
    if (dataset.roll) {
      const label = dataset.label ? `[ability] ${dataset.label}` : '';
      const roll = new Roll(dataset.roll, this.document.getRollData());
      roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.document }),
        flavor: label,
        rollMode: game.settings.get('core', 'rollMode'),
      });
      return roll;
    }
  }

  /**
   * Roll 1d12 under a target score: 1 = critical success, 12 = critical failure.
   * @param {object} options
   * @param {number} options.score  Target score to roll under.
   * @param {string} options.label  Roll label (ability or item name).
   * @param {string} [options.detail]  Optional secondary label, e.g. the weapon's ability.
   * @param {string} [options.damage]  Damage formula offered when the roll succeeds.
   * @param {string} [options.itemUuid]  UUID of the weapon that provides the damage.
   */
  async _rollUnderD12({ score, label, detail, damage, itemUuid }) {
    const roll = await new Roll('1d12').evaluate();
    const die = roll.total;

    let outcomeKey;
    if (die === 1) outcomeKey = 'TWILIGHT_SWORD.Roll.CriticalSuccess';
    else if (die === 12) outcomeKey = 'TWILIGHT_SWORD.Roll.CriticalFailure';
    else if (die <= score) outcomeKey = 'TWILIGHT_SWORD.Roll.Success';
    else outcomeKey = 'TWILIGHT_SWORD.Roll.Failure';

    const success = die === 1 || (die < 12 && die <= score);
    const outcome = game.i18n.localize(outcomeKey);
    const detailText = detail ? ` (${detail})` : '';
    let button = '';
    if (success && damage && itemUuid) {
      const buttonLabel = game.i18n.format('TWILIGHT_SWORD.Roll.RollDamage', { damage });
      button = `<div class="ts-damage-action"><button type="button" class="ts-damage-btn" data-item-uuid="${itemUuid}" data-formula="${damage}"><i class="fas fa-dice"></i> ${buttonLabel}</button></div>`;
    }
    const content = `<p><strong>${label}</strong>${detailText} (${game.i18n.localize('TWILIGHT_SWORD.Roll.Target')}: ${score})</p>
                    <p>${game.i18n.localize('TWILIGHT_SWORD.Roll.Result')}: ${die} — <strong>${outcome}</strong></p>${button}`;

    return roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this.document }),
      flavor: label,
      content,
      rollMode: game.settings.get('core', 'rollMode'),
    });
  }

  /**
   * Fetches the embedded document representing the containing HTML element.
   * @param {HTMLElement} target
   * @returns {Item | ActiveEffect | null}
   */
  _getEmbeddedDocument(target) {
    const li = target.closest('.item[data-item-id], .effect[data-effect-id]');
    if (!li) return null;
    if (li.dataset.itemId) return this.document.items.get(li.dataset.itemId);
    if (li.dataset.effectId) {
      const parentId = li.dataset.parentId;
      if (parentId && parentId !== this.document.id) {
        const parent = this.document.items.get(parentId);
        return parent?.effects.get(li.dataset.effectId) ?? null;
      }
      return this.document.effects.get(li.dataset.effectId);
    }
    return null;
  }
}
