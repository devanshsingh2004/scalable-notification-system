const { SESClient, SendEmailCommand } = require("@aws-sdk/client-ses");
const logger = require('../../shared/logger');

// Initialize SES Client
// In AWS EC2 with IAM roles, credentials are automatically resolved.
// For local testing, it picks up AWS_ACCESS_KEY_ID from .env.
const sesClient = new SESClient({ region: process.env.AWS_REGION || "us-east-1" });

/**
 * Sends an email using AWS SES
 * @param {string} toEmail - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} body - Email body (text)
 */
const sendEmail = async (toEmail, subject, body) => {
    const params = {
        Destination: {
            ToAddresses: [toEmail],
        },
        Message: {
            Body: {
                Text: { Data: body },
            },
            Subject: { Data: subject },
        },
        Source: process.env.AWS_SES_FROM_EMAIL || "noreply@example.com",
    };

    try {
        const command = new SendEmailCommand(params);
        const response = await sesClient.send(command);
        logger.info(`Email sent to ${toEmail}. Message ID: ${response.MessageId}`);
        return response;
    } catch (error) {
        logger.error(`Error sending email to ${toEmail}:`, error);
        throw error;
    }
};

module.exports = {
    sendEmail,
};
