const { redisClient } = require('../../shared/redis');

// Middleware to prevent duplicate requests with the same idempotency key
const checkIdempotency = () => async (req, res, next) => {
    const idempotencyKey = req.headers['idempotency-key'];

    if (!idempotencyKey) {
        return next(); // If no key, skip idempotency check
    }

    const cacheKey = `idempotency:${idempotencyKey}`;

    try {
        const cachedResponse = await redisClient.get(cacheKey);

        if (cachedResponse) {
            // Short-circuit and return cached response
            return res.status(200).json({
                cached: true,
                message: 'Request already processed (Idempotency Key hit)',
                data: JSON.parse(cachedResponse)
            });
        }

        // Attach method to response object to save result later
        res.saveIdempotentResponse = async (status, responseBody) => {
            // Cache for 24 hours
            await redisClient.setEx(cacheKey, 86400, JSON.stringify(responseBody));
        };

        next();
    } catch (error) {
        next(error);
    }
};

module.exports = checkIdempotency;
