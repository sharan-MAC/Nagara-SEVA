const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://admin:admin123@localhost:5672';

async function connectConsumer(queueName, handler, retries = 20, delay = 4000) {
  for (let i = 0; i < retries; i++) {
    try {
      const connection = await amqp.connect(RABBITMQ_URL);
      const channel = await connection.createChannel();

      await channel.assertQueue(queueName, { durable: true });
      channel.prefetch(1);

      console.log(`[consumer] Listening on queue: ${queueName}`);

      channel.consume(queueName, async (msg) => {
        if (!msg) return;
        try {
          const data = JSON.parse(msg.content.toString());
          console.log(`[consumer] Processing message:`, data.id, '| name:', data.name);
          await handler(data);
          channel.ack(msg);
        } catch (err) {
          console.error('[consumer] Handler error, requeuing:', err.message);
          // Requeue the message so it isn't lost
          channel.nack(msg, false, true);
        }
      });

      connection.on('error', (err) => {
        console.error('[consumer] Connection error:', err.message);
        setTimeout(() => connectConsumer(queueName, handler, retries, delay), delay);
      });

      connection.on('close', () => {
        console.warn('[consumer] Connection closed, reconnecting...');
        setTimeout(() => connectConsumer(queueName, handler, retries, delay), delay);
      });

      return;
    } catch (err) {
      console.error(`[consumer] Attempt ${i + 1}/${retries} failed:`, err.message);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  console.error('[consumer] Could not connect to RabbitMQ after all retries');
}

module.exports = { connectConsumer };
