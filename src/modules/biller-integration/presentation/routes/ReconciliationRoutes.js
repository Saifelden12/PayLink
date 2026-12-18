
const express = require('express');

const createReconciliationRoutes = (reconciliationController) => {
    const router = express.Router();

    // Create Reconciliation
    router.post(
        '/',
        reconciliationController.createReconciliation
    );

    // Get All Reconciliations
    router.get(
        '/',
        reconciliationController.getAllReconciliations
    );

    // Get Reconciliations By Biller
    router.get(
        '/biller/:billerId',
        reconciliationController.getReconciliationsByBiller
    );

    // Get Reconciliation Report
    router.get(
        '/:reconciliationId/report',
        reconciliationController.getReconciliationReport
    );

    // Get Reconciliation By ID
    router.get(
        '/:reconciliationId',
        reconciliationController.getReconciliation
    );

    return router;
};

module.exports = createReconciliationRoutes;
