const mongoose = require('mongoose');
const { EVENTS } = require('../constants');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
    type: { type: String, enum: Object.values(EVENTS), required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Inbox query + unread counter
notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
// Cleanup when a ticket is deleted
notificationSchema.index({ ticket: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
