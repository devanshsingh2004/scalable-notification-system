const winston = require('winston');
const process = require('process');
// const CloudWatchTransport = require('winston-cloudwatch'); // Usually we'd use this for AWS

const { combine, timestamp, json, errors, } = winston.format;

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: combine(
        errors({ stack: true }),
        timestamp(),
        json()
    ),
    defaultMeta: { service: 'notification-service' },
    transports: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        })
        // For Production AWS:
        // new CloudWatchTransport({
        //   logGroupName: 'NotificationSystemLogs',
        //   logStreamName: 'API_Worker',
        //   createLogGroup: true,
        //   createLogStream: true,
        //   awsRegion: process.env.AWS_REGION,
        // })
    ],
});

module.exports = logger;
