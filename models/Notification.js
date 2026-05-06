const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    notificationId: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      enum: ['Event', 'Result', 'Placement'],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    studentId: {
      type: String,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// ── Compound index for the optimized query ──────────────────────────────
// SELECT * FROM notifications
// WHERE studentID = X AND isRead = false
// ORDER BY createdAt DESC
notificationSchema.index({ studentId: 1, isRead: 1, createdAt: -1 });

// Index for priority inbox (type + timestamp desc)
notificationSchema.index({ type: 1, timestamp: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
