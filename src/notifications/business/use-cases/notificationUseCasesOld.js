const Notification = require('../classes/Notification');

const SMSNotification = require('../classes/SMSNotification');
const EmailNotification = require('../classes/EmailNotification');
const PushNotification = require('../classes/PushNotification');


const smsNotification = new SMSNotification();
const emailNotification = new EmailNotification();
const pushNotification = new PushNotification();


// Message Templates
const templates = {
    PAYMENT_COMPLETED: 'Your payment of {amount} EGP was successful.',
    PAYMENT_FAILED: 'Your payment has failed.',
    PAYMENT_REFUNDED: 'Your payment has been refunded.'
};


// Generate Message
const generateMessage = (templateName, data = {}) => {

    const template = templates[templateName];

    if (!template) {
        throw new Error('Notification template not found');
    }

    return template.replace(/\{(\w+)\}/g, (match, key) => {

        if (data[key] == null) {
            throw new Error(`Missing template field: ${key}`);
        }

        return String(data[key]);
    });
};


// Create Notification
const createNotification = async (notificationData, notificationDB) => {

    const notification = new Notification({
        ...notificationData,
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
        sentAt: null
    });

    return await notificationDB.create(notification);
};


// Get Notification
const getNotification = async (notificationId, notificationDB) => {

    const notification = await notificationDB.getById(notificationId);

    if (!notification) {
        throw new Error('Notification not found');
    }

    return notification;
};


// Get Customer Notifications
const getCustomerNotifications = async (customerId, notificationDB) => {

    if (!customerId) {
        throw new Error('Customer ID is required');
    }

    return await notificationDB.getByCustomerId(customerId);
};


// Send Through Notification Channel
const sendThroughChannel = async (notification) => {

    if (notification.type === 'SMS') {

        return await smsNotification.send(notification);

    } else if (notification.type === 'EMAIL') {

        return await emailNotification.send(notification);

    } else if (notification.type === 'PUSH') {

        return await pushNotification.send(notification);

    } else {

        throw new Error('Invalid notification type');
    }
};


// Send Notification
const sendNotification = async (notificationId, notificationDB) => {

    const notificationData = await getNotification(
        notificationId,
        notificationDB
    );

    const notification = new Notification(notificationData);

    if (notification.status !== 'PENDING') {
        throw new Error('Notification is not pending');
    }

    while (true) {

        try {

            const result = await sendThroughChannel(notification);

            if (result !== true) {
                throw new Error('Notification sending failed');
            }

            notification.markAsSent();

        } catch (error) {

            notification.markAsFailed();
        }

        await notificationDB.update(notification);

        // Successfully Sent
        if (notification.status === 'SENT') {
            return notification;
        }

        // Maximum Retries Reached
        if (!notification.canRetry()) {
            return notification;
        }

        // Prepare Next Attempt
        notification.retry();

        await notificationDB.update(notification);
    }
};


// Retry Notification
const retryNotification = async (notificationId, notificationDB) => {

    const notificationData = await getNotification(
        notificationId,
        notificationDB
    );

    const notification = new Notification(notificationData);

    notification.retry();

    await notificationDB.update(notification);

    return await sendNotification(
        notificationId,
        notificationDB
    );
};


// Create And Send Notification
const createAndSendNotification = async (
    notificationData,
    notificationDB
) => {

    const notification = await createNotification(
        notificationData,
        notificationDB
    );

    return await sendNotification(
        notification.notificationId,
        notificationDB
    );
};


// Send Payment Notifications
const sendPaymentNotifications = async (
    payment,
    templateName,
    notificationDB
) => {

    const message = generateMessage(templateName, {
        amount: payment.amount
    });

    const notificationData = {
        customerId: payment.customerId,
        paymentId: payment.paymentId,
        message
    };

    // Send SMS Directly
    const sms = createAndSendNotification(
        {
            ...notificationData,
            type: 'SMS'
        },
        notificationDB
    );

    // Send Email Directly
    const email = createAndSendNotification(
        {
            ...notificationData,
            type: 'EMAIL'
        },
        notificationDB
    );

    // Send Push Directly
    const push = createAndSendNotification(
        {
            ...notificationData,
            type: 'PUSH'
        },
        notificationDB
    );

    return await Promise.allSettled([sms, email, push]);
};


module.exports = {
    generateMessage,
    createNotification,
    getNotification,
    getCustomerNotifications,
    sendNotification,
    retryNotification,
    createAndSendNotification,
    sendPaymentNotifications
};