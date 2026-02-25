const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { pushNotificationJob } = require('../queue/producer');
const { verifyToken } = require('../middlewares/auth');
const rateLimiter = require('../middlewares/rateLimiter');
const checkIdempotency = require('../middlewares/idempotency');

const router = express.Router();
const prisma = new PrismaClient();

// Apply auth and rate limit middleware to all notification routes
router.use(verifyToken);
router.use(rateLimiter(50, 1)); // 50 requests per minute

/**
 * @route POST /api/v1/notifications
 * @desc Create a new notification job
 */
router.post('/', checkIdempotency(), async (req, res, next) => {
    try {
        const { type, payload } = req.body;
        const { userId } = req.user; // from JWT
        const idempotencyKey = req.headers['idempotency-key'];

        if (!type || !payload) {
            return res.status(400).json({ error: 'Missing type or payload' });
        }

        // Default status is 'PENDING'
        const notificationLog = await prisma.notificationLog.create({
            data: {
                userId,
                type,
                payload,
                idempotencyKey
            }
        });

        // Push to Redis Queue via BullMQ
        const job = await pushNotificationJob('send-notification', {
            logId: notificationLog.id,
            userId,
            type,
            payload
        }, { jobId: notificationLog.id }); // Use DB ID as Job ID for tracing

        const responseFormat = {
            message: 'Notification queued successfully',
            jobId: notificationLog.id,
            status: 'PENDING'
        };

        // Save for idempotency if applicable
        if (res.saveIdempotentResponse) {
            await res.saveIdempotentResponse(202, responseFormat);
        }

        return res.status(202).json(responseFormat);

    } catch (error) {
        if (error.code === 'P2002' && error.meta?.target?.includes('idempotencyKey')) {
            return res.status(409).json({ error: 'Duplicate idempotency key (DB constraint)' });
        }
        next(error);
    }
});

/**
 * @route GET /api/v1/notifications/:id
 * @desc Get status of a specific notification
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        const notification = await prisma.notificationLog.findUnique({
            where: { id }
        });

        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        return res.json({
            id: notification.id,
            status: notification.status,
            type: notification.type,
            error: notification.error,
            createdAt: notification.createdAt,
            updatedAt: notification.updatedAt
        });

    } catch (error) {
        next(error);
    }
});

module.exports = router;
