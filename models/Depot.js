const mongoose = require('mongoose');

const depotSchema = new mongoose.Schema(
  {
    depotId: {
      type: Number,
      required: true,
      unique: true,
    },
    mechanicHours: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Depot', depotSchema);
