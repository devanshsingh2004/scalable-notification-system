require('dotenv').config();
const { Worker } = require('bullmq');
const { PrismaClient } = require('@prisma/client');
const logger = require('../shared/logger');
const { connectRedis } = require('../shared/redis');
const { sendEmail } = require('./services/ses.service');

const prisma = new PrismaClient();

const startWorker = async () => {
    await connectRedis();

    logger.info('Notification Worker Started. Waiting for jobs...');

    const worker = new Worker('notification-queue', async job => {
        logger.info(`Processing job ${job.id} of type ${job.name}`);
        const { logId, userId, type, payload } = job.data;

        // 1. Mark status as PROCESSING
        await prisma.notificationLog.update({
            where: { id: logId },
            data: { status: 'PROCESSING' }
        });

        try {
            if (type === 'EMAIL') {
                const { to, subject, body } = payload;

                // Mocking failure for demonstration if payload contains "force_fail"
                if (body?.includes('force_fail')) {
                    throw new Error("Simulated Provider Timeout");
                }

                // Send Email via SES
                await sendEmail(to, subject, body || 'Hello from our notification system!');
            } else if (type === 'SMS') {
                // SMS handling could be implemented via SNS or Twilio here
                logger.info(`Simulated sending SMS to payload: ${JSON.stringify(payload)}`);
            } else {
                throw new Error(`Unsupported notification type: ${type}`);
            }

            // 2. Mark status as COMPLETED
            await prisma.notificationLog.update({
                where: { id: logId },
                data: { status: 'COMPLETED' }
            });

            logger.info(`Job ${job.id} completed successfully`);
            return { success: true };

        } catch (error) {
            logger.error(`Error processing job ${job.id}:`, error);

            // We do not mark as FAILED here immediately because BullMQ will retry
            // We only update to FAILED when retries are exhausted (see 'failed' event listener)

            throw error; // Let BullMQ handle retries
        }
    }, {
        connection: {
            host: process.env.REDIS_HOST || '127.0.0.1',
            port: process.env.REDIS_PORT || 6379,
        },
        concurrency: 5 // Process 5 jobs at a time
    });

    // Handle Exhausted Retries (DLQ pattern)
    worker.on('failed', async (job, err) => {
        logger.error(`Job ${job.id} has definitively failed with reason: ${err.message}`);

        // Update DB to FAILED state since retries are exhausted
        if (job?.data?.logId) {
            await prisma.notificationLog.update({
                where: { id: job.data.logId },
                data: {
                    status: 'FAILED',
                    error: err.message
                }
            });
        }
    });

    worker.on('error', err => {
        logger.error('Worker error:', err);
    });
};

startWorker().catch(err => {
    logger.error('Failed to start worker', err);
    process.exit(1);
});
