const notificationUseCases = require('./business/use-cases/notificationUseCases');

const notificationDB = require('./database/NotificationDB');


module.exports = {

    notification: {

        createNotification: (notificationData) =>
            notificationUseCases.createNotification(
                notificationData,
                notificationDB
            ),

        getNotification: (notificationId) =>
            notificationUseCases.getNotification(
                notificationId,
                notificationDB
            ),

        getCustomerNotifications: (customerId) =>
            notificationUseCases.getCustomerNotifications(
                customerId,
                notificationDB
            ),

        sendNotification: (notificationId) =>
            notificationUseCases.sendNotification(
                notificationId,
                notificationDB
            ),

        retryNotification: (notificationId) =>
            notificationUseCases.retryNotification(
                notificationId,
                notificationDB
            ),

        createAndSendNotification: (notificationData) =>
            notificationUseCases.createAndSendNotification(
                notificationData,
                notificationDB
            ),

        sendPaymentNotifications: (payment, templateName) =>
            notificationUseCases.sendPaymentNotifications(
                payment,
                templateName,
                notificationDB
            )
    }
};