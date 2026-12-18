
const Notification = require('../classes/Notification');
const NotificationSubject = require('../classes/NotificationSubject');

const SMSNotification = require('../classes/SMSNotification');
const EmailNotification = require('../classes/EmailNotification');
const PushNotification = require('../classes/PushNotification');


// Notification Channels
const channels = {
    SMS: SMSNotification,
    EMAIL: EmailNotification,
    PUSH: PushNotification
};


// Message Templates
const templates = {
    PAYMENT_COMPLETED: 'Your payment of {amount} EGP was successful.',
    PAYMENT_FAILED: 'Your payment has failed. Reason: {reason}',
    PAYMENT_REFUNDED: 'Your payment has been refunded.',
    PAYMENT_PROCESSING: 'Your payment of {amount} EGP is being processed.'
};


// Generate Message
const generateMessage = (templateName, data = {}) => {

    if (!Object.hasOwn(templates, templateName)) {
        throw new Error('Notification template not found');
    }

    const template = templates[templateName];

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

    if (!Object.hasOwn(channels, notification.type)) {
        throw new Error('Invalid notification type');
    }

    const Channel = channels[notification.type];

    const channel = new Channel();

    return await channel.send(notification);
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

        let sent = false;

        // Attempt to send notification
        try {

            const result = await sendThroughChannel(notification);

            if (result !== true) {
                throw new Error('Notification sending failed');
            }

            sent = true;

        } catch (error) {
            sent = false;
        }

        // Sending succeeded
        if (sent) {

            notification.markAsSent();

            await notificationDB.update(notification);

            return notification;
        }

        // Sending failed
        notification.markAsFailed();

        await notificationDB.update(notification);

        // Retry if attempts are still available
        if (notification.canRetry()) {

            notification.retry();

            await notificationDB.update(notification);

            continue;
        }

        // All attempts exhausted
        notification.markAsUndelivered();

        await notificationDB.update(notification);

        return notification;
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


// Send Payment Notifications Using Observer Pattern
const sendPaymentNotifications = async (
    payment,
    templateName,
    notificationDB,
    reason = 'The biller rejected the payment'
) => {

    const message = generateMessage(templateName, {
        amount: payment.amount,
        reason
    });

    const subject = new NotificationSubject();

    const notificationHandler = (notificationData) =>
        createAndSendNotification(
            notificationData,
            notificationDB
        );

    for (const Channel of Object.values(channels)) {

        const observer = new Channel(notificationHandler);

        subject.subscribe(observer);
    }

    const event = {
        customerId: payment.customerId,
        paymentId: payment.paymentId,
        message
    };

    return await subject.notify(event);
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
