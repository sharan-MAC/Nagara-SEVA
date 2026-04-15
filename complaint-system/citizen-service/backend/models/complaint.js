const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  category: {
    type: String,
    required: true,
    enum: ['fire', 'police', 'power', 'flood', 'hospital', 'agriculture']
  },
  status: {
    type: String,
    default: 'Pending',
    enum: ['Pending', 'In Progress', 'Completed']
  }
}, { timestamps: true });

module.exports = mongoose.model('Complaint', complaintSchema);
