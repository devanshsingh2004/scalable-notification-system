const { Queue } = require('bullmq');

// Initialize the queue to connect to Redis
const notificationQueue = new Queue('notification-queue', {
    connection: {
        host: process.env.REDIS_HOST,
        port: process.env.REDIS_PORT
    }
});

const pushNotificationJob = async (jobName, data, opts = {}) => {
    // Push job to queue
    const job = await notificationQueue.add(jobName, data, {
        attempts: 3, // Retry a job 3 times before failing
        backoff: {
            type: 'exponential',
            delay: 5000 // Initial backoff delay: 5s, 10s, 20s
        },
        ...opts
    });

    return job;
};

module.exports = {
    notificationQueue,
    pushNotificationJob
};
