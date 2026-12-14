import TwilightSwordItemBase from "./base-item.mjs";
import { TWILIGHT_SWORD } from "../helpers/config.mjs";

export default class TwilightSwordItem extends TwilightSwordItemBase {

  static defineSchema() {
    const fields = foundry.data.fields;
    const requiredInteger = { required: true, nullable: false, integer: true };
    const schema = super.defineSchema();

    schema.quantity = new fields.NumberField({ ...requiredInteger, initial: 1, min: 1 });
    schema.weight = new fields.NumberField({ required: true, nullable: false, initial: 0, min: 0 });

    // Armor value provided by this item (used by armor type).
    schema.armor = new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 });
    schema.armorType = new fields.StringField({ required: true, blank: true, initial: 'clothing' });
    schema.equipped = new fields.BooleanField({ initial: false });

    // Ability used to attack with a weapon.
    schema.attribute = new fields.StringField({ required: true, blank: true, initial: 'str' });

    // Weapon attack data.
    schema.weaponType = new fields.StringField({ required: true, blank: true, initial: 'melee' });
    schema.range = new fields.StringField({ required: true, blank: true, initial: 'close' });
    schema.damage = new fields.SchemaField({
      diceNum: new fields.NumberField({ ...requiredInteger, initial: 1, min: 0 }),
      diceSize: new fields.StringField({ required: true, blank: false, initial: 'd6' }),
    });
    schema.slots = new fields.NumberField({ ...requiredInteger, initial: 1, min: 0 });
    schema.zin = new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 });

    // Weapon feats (labels only for now, no mechanical effects).
    schema.feats = new fields.SchemaField(
      Object.fromEntries(Object.keys(TWILIGHT_SWORD.weaponFeats).map((key) => (
        [key, new fields.BooleanField({ initial: false })]
      ))),
      { initial: {} }
    );

    // Break down roll formula into three independent fields
    // schema.roll = new fields.SchemaField({
    //   diceNum: new fields.NumberField({ ...requiredInteger, initial: 1, min: 1 }),
    //   diceSize: new fields.StringField({ initial: "d20" }),
    //   diceBonus: new fields.StringField({ initial: "+@str.mod+ceil(@lvl / 2)" })
    // })

    schema.formula = new fields.StringField({ blank: true });

    return schema;
  }

  prepareDerivedData() {
    // Build the damage formula from the configured dice.
    const { diceNum, diceSize } = this.damage ?? {};
    if (diceNum && diceSize) {
      this.formula = `${diceNum}${diceSize}`;
    }
  }
}