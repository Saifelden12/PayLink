const express = require('express');
const router = express.Router();

const commissionController = require('../controllers/CommissionController');

router.post('/', commissionController.createCommission);

router.post('/calculate', commissionController.calculateCommission);

router.get('/payment/:paymentId', commissionController.getCommissionByPayment);

router.get('/agent/:agentId', commissionController.getAgentCommissions);

router.get('/:commissionId', commissionController.getCommission);

module.exports = router;