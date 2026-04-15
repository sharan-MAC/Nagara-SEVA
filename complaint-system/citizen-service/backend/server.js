const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const { connectRabbitMQ, publishComplaint } = require('./rabbitmq');
const Complaint = require('./models/complaint');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/citizendb';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, './frontend')));

// Connect MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('[citizen-service] MongoDB connected'))
  .catch(err => console.error('[citizen-service] MongoDB error:', err));

// Connect RabbitMQ
connectRabbitMQ().then(() => {
  console.log('[citizen-service] RabbitMQ producer ready');
}).catch(err => console.error('[citizen-service] RabbitMQ error:', err));

// POST /complaints - citizen submits a complaint
app.post('/complaints', async (req, res) => {
  try {
    const { name, location, description, category } = req.body;

    if (!name || !location || !description || !category) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const validCategories = ['fire', 'police', 'power', 'flood', 'hospital', 'agriculture'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: 'Invalid category' });
    }

    const complaint = new Complaint({ name, location, description, category, status: 'Pending' });
    await complaint.save();

    // Publish to RabbitMQ → appropriate queue
    const queueName = `${category}_queue`;
    await publishComplaint(queueName, {
      id: complaint._id.toString(),
      name,
      location,
      description,
      category,
      status: 'Pending',
      createdAt: complaint.createdAt
    });

    console.log(`[citizen-service] Complaint published to ${queueName}: ${complaint._id}`);
    res.status(201).json({ message: 'Complaint submitted successfully', complaint });
  } catch (err) {
    console.error('[citizen-service] Error submitting complaint:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /complaints - get all submitted complaints (citizen history)
app.get('/complaints', async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ createdAt: -1 });
    res.json(complaints);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, './frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`[citizen-service] Running on port ${PORT}`);
});
