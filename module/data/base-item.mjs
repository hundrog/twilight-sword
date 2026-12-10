import TwilightSwordDataModel from "./base-model.mjs";

export default class TwilightSwordItemBase extends TwilightSwordDataModel {

  static defineSchema() {
    const fields = foundry.data.fields;
    const schema = {};

    schema.description = new fields.StringField({ required: true, blank: true });

    return schema;
  }

}