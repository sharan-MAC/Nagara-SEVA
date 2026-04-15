const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const { connectConsumer } = require('./rabbitmq');
const Complaint = require('./models/complaint');

const app = express();
const PORT = process.env.PORT || 3006;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/agriculturedb';
const SERVICE_NAME = 'agriculture';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, './frontend')));

// Connect MongoDB FIRST, then start RabbitMQ consumer
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log(`[${SERVICE_NAME}-service] MongoDB connected`);
    // Only start consuming AFTER MongoDB is ready
    connectConsumer(SERVICE_NAME + '_queue', async (complaintData) => {
      try {
        const existing = await Complaint.findOne({ originalId: complaintData.id });
        if (existing) {
          console.log(`[${SERVICE_NAME}-service] Duplicate skipped: ${complaintData.id}`);
          return;
        }
        const complaint = new Complaint({
          originalId: complaintData.id,
          name: complaintData.name,
          location: complaintData.location,
          description: complaintData.description,
          category: complaintData.category,
          status: 'Pending',
          submittedAt: complaintData.createdAt ? new Date(complaintData.createdAt) : new Date()
        });
        await complaint.save();
        console.log(`[${SERVICE_NAME}-service] Complaint saved: ${complaint._id}`);
      } catch (err) {
        console.error(`[${SERVICE_NAME}-service] Error saving complaint:`, err.message);
        throw err;
      }
    });
  })
  .catch(err => console.error(`[${SERVICE_NAME}-service] MongoDB error:`, err));

app.get('/complaints', async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ submittedAt: -1 });
    res.json(complaints);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/complaints/:id', async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Not found' });
    res.json(complaint);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/complaints/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'In Progress', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!complaint) return res.status(404).json({ error: 'Not found' });
    console.log(`[${SERVICE_NAME}-service] Status updated: ${req.params.id} -> ${status}`);
    res.json(complaint);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, './frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`[${SERVICE_NAME}-service] Running on port ${PORT}`);
});
