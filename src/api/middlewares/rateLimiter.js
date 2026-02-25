const logger = require('../../shared/logger');
const { redisClient } = require('../../shared/redis');

// Token Bucket Rate Limiting using Redis
// Limits each IP to `limit` requests per `windowMins`
const rateLimiter = (limit = 100, windowMins = 1) => async (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const key = `rate_limit:${ip}`;

    try {
        const currentCount = await redisClient.get(key);

        if (currentCount && parseInt(currentCount) >= limit) {
            logger.warn(`Rate limit exceeded for IP: ${ip}`);
            return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }

        // Increment count & set expire if not exists
        const multi = redisClient.multi();
        multi.incr(key);

        if (!currentCount) {
            multi.expire(key, windowMins * 60);
        }

        await multi.exec();

        next();
    } catch (error) {
        logger.error('Rate Limiter Redis Error:', error);
        // Fail open if Redis is down (or change to fail closed depending on requirements)
        next();
    }
};

module.exports = rateLimiter;
