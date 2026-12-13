const notificationUseCases = require('../../business/use-cases/notificationUseCases');
const notificationDB = require('../../database/NotificationDB');

// Create Notification
const createNotification = async (req, res, next) => {

    try {

        const notification =
            await notificationUseCases.createNotification(
                req.body,
                notificationDB
            );

        res.status(201).json(notification);

    } catch (error) {
        next(error);
    }
};


// Get Notification
const getNotification = async (req, res, next) => {

    try {

        const notification =
            await notificationUseCases.getNotification(
                Number(req.params.notificationId),
                notificationDB
            );

        res.status(200).json(notification);

    } catch (error) {
        next(error);
    }
};


// Get Customer Notifications
const getCustomerNotifications = async (req, res, next) => {

    try {

        const notifications =
            await notificationUseCases.getCustomerNotifications(
                Number(req.params.customerId),
                notificationDB
            );

        res.status(200).json(notifications);

    } catch (error) {
        next(error);
    }
};


// Send Notification
const sendNotification = async (req, res, next) => {

    try {

        const notification =
            await notificationUseCases.sendNotification(
                Number(req.params.notificationId),
                notificationDB
            );

        res.status(200).json(notification);

    } catch (error) {
        next(error);
    }
};


// Retry Notification
const retryNotification = async (req, res, next) => {

    try {

        const notification =
            await notificationUseCases.retryNotification(
                Number(req.params.notificationId),
                notificationDB
            );

        res.status(200).json(notification);

    } catch (error) {
        next(error);
    }
};


// Create And Send Notification
const createAndSendNotification = async (req, res, next) => {

    try {

        const notification =
            await notificationUseCases.createAndSendNotification(
                req.body,
                notificationDB
            );

        res.status(201).json(notification);

    } catch (error) {
        next(error);
    }
};


module.exports = {
    createNotification,
    getNotification,
    getCustomerNotifications,
    sendNotification,
    retryNotification,
    createAndSendNotification
};