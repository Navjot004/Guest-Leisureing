const mongoose = require('mongoose');

const recipientSchema = new mongoose.Schema(
  {
    label: { type: String, default: '', trim: true },
    roleKey: { type: String, default: 'recipient', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    enabled: { type: Boolean, default: true },
    notifyOnSubmit: { type: Boolean, default: true },
    notifyOnDecision: { type: Boolean, default: true },
    notifyOnDeparture: { type: Boolean, default: true },
    notifyOnFacilityUpdate: { type: Boolean, default: true },
  },
  { _id: true }
);

const notificationSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    unique: true,
    default: 'institutional_heads',
  },
  recipients: {
    type: [recipientSchema],
    default: [],
  },
  updatedBy: {
    type: String,
    default: '',
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

notificationSettingsSchema.statics.getOrSeed = async function () {
  let doc = await this.findOne({ key: 'institutional_heads' });
  if (!doc) {
    doc = await this.create({
      key: 'institutional_heads',
      recipients: [],
      updatedBy: '',
      updatedAt: new Date(),
    });
  }
  return doc;
};

module.exports = mongoose.model('NotificationSettings', notificationSettingsSchema);
