const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://admin:admin123@localhost:5672';
const QUEUES = ['fire_queue', 'police_queue', 'power_queue', 'flood_queue', 'hospital_queue', 'agriculture_queue'];

let channel = null;
let connection = null;

async function connectRabbitMQ(retries = 10, delay = 3000) {
  for (let i = 0; i < retries; i++) {
    try {
      connection = await amqp.connect(RABBITMQ_URL);
      channel = await connection.createChannel();

      // Assert all queues
      for (const queue of QUEUES) {
        await channel.assertQueue(queue, { durable: true });
        console.log(`[citizen-service] Queue asserted: ${queue}`);
      }

      connection.on('error', (err) => {
        console.error('[citizen-service] RabbitMQ connection error:', err);
        setTimeout(() => connectRabbitMQ(), delay);
      });

      connection.on('close', () => {
        console.warn('[citizen-service] RabbitMQ connection closed, reconnecting...');
        setTimeout(() => connectRabbitMQ(), delay);
      });

      console.log('[citizen-service] Connected to RabbitMQ');
      return;
    } catch (err) {
      console.error(`[citizen-service] RabbitMQ connection attempt ${i + 1} failed:`, err.message);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw new Error('[citizen-service] Could not connect to RabbitMQ after retries');
}

async function publishComplaint(queueName, complaintData) {
  if (!channel) {
    throw new Error('RabbitMQ channel not initialized');
  }
  const message = JSON.stringify(complaintData);
  channel.sendToQueue(queueName, Buffer.from(message), { persistent: true });
  console.log(`[citizen-service] Message sent to ${queueName}`);
}

module.exports = { connectRabbitMQ, publishComplaint };
