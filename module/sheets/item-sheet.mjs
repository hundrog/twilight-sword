import {
  onManageActiveEffect,
  prepareActiveEffectCategories,
} from '../helpers/effects.mjs';

const { api, sheets } = foundry.applications;

/**
 * Extend the basic ItemSheetV2 with system-specific logic.
 * @extends {ItemSheetV2}
 */
export class TwilightSwordItemSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ['twilight-sword', 'sheet', 'item'],
    position: {
      width: 520,
      height: 480,
    },
    window: {
      resizable: true,
    },
    form: {
      submitOnChange: true,
    },
    actions: {
      editImage: TwilightSwordItemSheet._onEditImage,
      viewDoc: TwilightSwordItemSheet._viewDoc,
      createDoc: TwilightSwordItemSheet._createDoc,
      deleteDoc: TwilightSwordItemSheet._deleteDoc,
    },
  };

  /** @override */
  static PARTS = {
    form: {
      template: 'systems/twilight-sword/templates/item/item-sheet.hbs',
      templates: [
        'systems/twilight-sword/templates/item/item-generic-sheet.hbs',
        'systems/twilight-sword/templates/item/item-item-sheet.hbs',
        'systems/twilight-sword/templates/item/item-weapon-sheet.hbs',
        'systems/twilight-sword/templates/item/item-armor-sheet.hbs',
        'systems/twilight-sword/templates/item/item-consumable-sheet.hbs',
        'systems/twilight-sword/templates/item/item-spell-sheet.hbs',
        'systems/twilight-sword/templates/item/item-feature-sheet.hbs',
      ],
      scrollable: [''],
    },
  };

  /** @override */
  static TABS = {
    primary: {
      tabs: [
        { id: 'description', label: 'TWILIGHT_SWORD.Tabs.Description' },
        { id: 'attributes', label: 'TWILIGHT_SWORD.Tabs.Attributes' },
        { id: 'effects', label: 'TWILIGHT_SWORD.Tabs.Effects' },
      ],
      initial: 'description',
    },
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const item = this.document;
    const itemData = item.toPlainObject();

    context.item = item;
    context.system = itemData.system;
    context.flags = itemData.flags;
    context.config = CONFIG.TWILIGHT_SWORD;
    context.isEditable = this.isEditable;
    context.editable = this.isEditable;

    // Weapon feats: available choices plus the selected labels for the description.
    const allFeats = CONFIG.TWILIGHT_SWORD.weaponFeats ?? {};
    const selectedFeats = item.system.feats ?? {};
    context.weaponFeats = Object.entries(allFeats).map(([key, label]) => ({
      key,
      label: game.i18n.localize(label),
      selected: !!selectedFeats[key],
    }));
    context.weaponFeatLabels = Object.keys(allFeats)
      .filter((key) => selectedFeats[key])
      .map((key) => game.i18n.localize(allFeats[key]));

    const TextEditorRef = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    context.enrichedDescription = await TextEditorRef.enrichHTML(item.system.description ?? '', {
      secrets: this.document.isOwner,
      rollData: item.getRollData(),
      relativeTo: item,
    });

    context.effects = prepareActiveEffectCategories(item.effects);
    return context;
  }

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

  static async _viewDoc(event, target) {
    const li = target.closest('.effect[data-effect-id]');
    const effect = li ? this.document.effects.get(li.dataset.effectId) : null;
    effect?.sheet.render(true);
  }

  static async _createDoc(event, target) {
    // For items, effects are the primary embedded docs; keep simple.
    const type = target.dataset.type;
    if (type !== 'effect') return;
    return await this.document.createEmbeddedDocuments('ActiveEffect', [{
      name: 'New Effect',
      icon: 'icons/svg/aura.svg',
      origin: this.document.uuid,
      disabled: false,
    }]);
  }

  static async _deleteDoc(event, target) {
    const li = target.closest('.effect[data-effect-id]');
    const effect = li ? this.document.effects.get(li.dataset.effectId) : null;
    await effect?.delete();
  }
}
