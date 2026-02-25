const express = require('express');
const { generateToken } = require('../middlewares/auth');

const router = express.Router();

// Mock Auth Route to get JWT token
router.post('/token', (req, res) => {
    // In a real app, validate username/password against DB
    const { email = 'test@example.com', userId = '123' } = req.body || {};

    const token = generateToken({ email, userId });

    res.json({
        message: 'Auth successful',
        token
    });
});

module.exports = router;
