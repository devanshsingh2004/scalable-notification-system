const process = require('process');
const { createClient } = require('redis');

const redisClient = createClient({
    url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`
});

redisClient.on('error', (err) => console.log('Redis Client Error', err));
redisClient.on('connect', () => console.log('Redis Client Connected'));

// Export an async connect function and the client
module.exports = {
    redisClient,
    connectRedis: async () => {
        if (!redisClient.isOpen) {
            await redisClient.connect();
        }
    }
};
