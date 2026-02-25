require('dotenv').config();
const express = require('express');
const pinoHttp = require('pino-http');
const logger = require('../shared/logger');
const { connectRedis } = require('../shared/redis');

// Import routes
const authRoutes = require('./routes/auth.routes');
const notificationRoutes = require('./routes/notification.routes');

const app = express();
app.use(express.json());

app.use((req, res, next) => {
    if (req.url === '/health') return next();
    logger.info(`${req.method} ${req.url}`);
    next();
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

// Global Error Handler
app.use((err, req, res, next) => {
    logger.error(err.stack);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error'
    });
});

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        await connectRedis();
        app.listen(PORT, () => {
            logger.info(`API Server running on port ${PORT}`);
        });
    } catch (err) {
        logger.error('Failed to start server:', err);
        process.exit(1);
    }
};

startServer();
