const mongoose = require('mongoose');
const {
  TICKET_STATUSES,
  TICKET_PRIORITIES,
  TICKET_CATEGORIES,
  PRIORITY_WEIGHT,
} = require('../constants');

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    category: { type: String, enum: TICKET_CATEGORIES, default: 'general' },
    priority: { type: String, enum: TICKET_PRIORITIES, default: 'medium' },
    // Denormalised numeric rank of `priority`, used only for sorting.
    priorityWeight: { type: Number, default: PRIORITY_WEIGHT.medium },
    status: { type: String, enum: TICKET_STATUSES, default: 'open' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    commentsCount: { type: Number, default: 0, min: 0 },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.priorityWeight;
        delete ret.__v;
        return ret;
      },
    },
  }
);

ticketSchema.pre('validate', async function () {
  if (this.isNew || this.isModified('priority')) {
    this.priorityWeight = PRIORITY_WEIGHT[this.priority];
  }
});

// "My tickets" list, newest first
ticketSchema.index({ createdBy: 1, createdAt: -1 });
// Admin filtering by status / priority
ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });
// Admin "assigned to me" / unassigned queue
ticketSchema.index({ assignedTo: 1, status: 1 });

module.exports = mongoose.model('Ticket', ticketSchema);
