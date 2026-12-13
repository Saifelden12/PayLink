const express = require('express');

const notificationController = require('../controllers/notificationController');

const router = express.Router();


// Create Notification
router.post('/', notificationController.createNotification);


// Create And Send Notification
router.post('/send', notificationController.createAndSendNotification);


// Get Customer Notifications
router.get('/customer/:customerId', notificationController.getCustomerNotifications);


// Get Notification By ID
router.get('/:notificationId', notificationController.getNotification);


// Send Existing Notification
router.post('/:notificationId/send', notificationController.sendNotification);


// Retry Failed Notification
router.post('/:notificationId/retry', notificationController.retryNotification);


module.exports = router;