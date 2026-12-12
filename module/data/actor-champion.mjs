import TwilightSwordActorBase from "./base-actor.mjs";

export default class TwilightSwordChampion extends TwilightSwordActorBase {

  static defineSchema() {
    const fields = foundry.data.fields;
    const requiredInteger = { required: true, nullable: false, integer: true };
    const schema = super.defineSchema();

    schema.details = new fields.SchemaField({
      lineage: new fields.StringField({ required: true, blank: true }),
    });

    schema.attributes = new fields.SchemaField({
      level: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredInteger, initial: 1 })
      }),
      ac: new fields.SchemaField({
        value: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 })
      }),
    });

    schema.hope = new fields.SchemaField({
      value: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      max: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 }),
    });

    schema.armor = new fields.SchemaField({
      name: new fields.StringField({ required: true, blank: true }),
      type: new fields.StringField({ required: true, blank: true }),
    });

    schema.currency = new fields.SchemaField({
      green: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      blue: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      red: new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 }),
    });

    schema.conditions = new fields.SchemaField({
      poison: new fields.BooleanField({ initial: false }),
      stun: new fields.BooleanField({ initial: false }),
      confusion: new fields.BooleanField({ initial: false }),
      wound: new fields.BooleanField({ initial: false }),
      fear: new fields.BooleanField({ initial: false }),
      freeze: new fields.BooleanField({ initial: false }),
      blind: new fields.BooleanField({ initial: false }),
      silence: new fields.BooleanField({ initial: false }),
      burn: new fields.BooleanField({ initial: false }),
      ko: new fields.BooleanField({ initial: false }),
    });

    schema.inventory = new fields.SchemaField({
      maxSlots: new fields.NumberField({ ...requiredInteger, initial: 16, min: 0 }),
    });

    // Iterate over ability names and create a new SchemaField for each.
    schema.abilities = new fields.SchemaField(Object.keys(CONFIG.TWILIGHT_SWORD.abilities).reduce((obj, ability) => {
      obj[ability] = new fields.SchemaField({
        value: new fields.NumberField({ ...requiredInteger, initial: 7, min: 5, max: 9 }),
      });
      return obj;
    }, {}));

    return schema;
  }

  prepareDerivedData() {
    // Loop through ability scores, and add their modifiers to our sheet output.
    for (const key in this.abilities) {
      // System does not require modifiers, 0 as default for now
      this.abilities[key].mod = 0;
      // Handle ability label localization.
      this.abilities[key].label = game.i18n.localize(CONFIG.TWILIGHT_SWORD.abilities[key]) ?? key;
    }
  }

  getRollData() {
    const data = {};

    // Copy the ability scores to the top level, so that rolls can use
    // formulas like `@str.mod + 4`.
    if (this.abilities) {
      for (let [k,v] of Object.entries(this.abilities)) {
        data[k] = foundry.utils.deepClone(v);
      }
    }

    data.lvl = this.attributes.level.value;

    return data
  }
}