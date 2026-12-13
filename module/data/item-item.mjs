import TwilightSwordItemBase from "./base-item.mjs";

export default class TwilightSwordItem extends TwilightSwordItemBase {

  static defineSchema() {
    const fields = foundry.data.fields;
    const requiredInteger = { required: true, nullable: false, integer: true };
    const schema = super.defineSchema();

    schema.quantity = new fields.NumberField({ ...requiredInteger, initial: 1, min: 1 });
    schema.weight = new fields.NumberField({ required: true, nullable: false, initial: 0, min: 0 });

    // Armor value provided by this item (used by armor type).
    schema.armor = new fields.NumberField({ ...requiredInteger, initial: 0, min: 0 });
    schema.equipped = new fields.BooleanField({ initial: false });

    // Ability used to attack with a weapon.
    schema.attribute = new fields.StringField({ required: true, blank: true, initial: 'str' });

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
    // Build the formula dynamically using string interpolation when roll data exists.
    const roll = this.roll;
    if (roll?.diceNum && roll?.diceSize) {
      this.formula = `${roll.diceNum}${roll.diceSize}${roll.diceBonus ?? ''}`;
    }
  }
}