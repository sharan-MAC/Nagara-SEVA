const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  originalId: { type: String, unique: true, sparse: true },
  name:        { type: String, required: true, trim: true },
  location:    { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  category:    { type: String, default: 'agriculture' },
  status: {
    type: String,
    default: 'Pending',
    enum: ['Pending', 'In Progress', 'Completed']
  },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Complaint', complaintSchema);
