
const express = require('express');

const controller = require('../controllers/BillerIntegrationController');

const router = express.Router();


// Inquire Bill
router.post(
    '/inquire/:billerName',
    controller.inquireBill
);


// Send Payment
router.post(
    '/payments/:paymentId/send',
    controller.sendPayment
);


// Retry Payment
router.post(
    '/payments/:paymentId/retry',
    controller.retryPayment
);


// Biller Callback
router.post(
    '/callbacks/:billerName',
    controller.handleCallback
);


// Create NetCo Batch
router.post(
    '/netco/batch',
    controller.createBatchFile
);


// Process NetCo Batch Result
router.post(
    '/netco/batch/results',
    controller.processBatchResult
);


module.exports = router;
