
const express = require('express');

const createBillerIntegrationRoutes = (controller) => {
    const router = express.Router();

    router.post('/inquire/:billerName', controller.inquireBill);
    router.post('/payments/:paymentId/send', controller.sendPayment);
    router.post('/payments/:paymentId/retry', controller.retryPayment);
    router.post('/callbacks/:billerName', controller.handleCallback);
    router.post('/netco/batch', controller.createBatchFile);
    router.post('/netco/batch/results', controller.processBatchResult);

    return router;
};

module.exports = createBillerIntegrationRoutes;
