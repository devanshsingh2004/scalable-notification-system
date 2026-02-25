const express = require('express');
const { generateToken } = require('../middlewares/auth');
const { PrismaClient } = require('@prisma/client');

const router = express.Router();
const prisma = new PrismaClient();

// Auth Route to get JWT token
router.post('/token', async (req, res, next) => {
    try {
        const { email = 'test@example.com', userId = '123' } = req.body || {};

        // Create user in DB if not exists
        await prisma.user.upsert({
            where: { id: userId },
            update: {},
            create: {
                id: userId,
                email: email
            }
        });

        const token = generateToken({ email, userId });

        res.json({
            message: 'Auth successful',
            token
        });

    } catch (error) {
        next(error);
    }
});

module.exports = router;
