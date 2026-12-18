
const express = require('express');
const router = express.Router();

const refundController = require('../controllers/RefundController');

// Create Refund
router.post('/', refundController.createRefund);

// Get Refunds by Payment
router.get('/payment/:paymentId', refundController.getRefundsByPayment);

// Get Refund
router.get('/:refundId', refundController.getRefund);

// Complete Refund
router.patch('/:refundId/complete', refundController.refundComplete);

// Fail Refund
router.patch('/:refundId/fail', refundController.refundFail);

// Update Refund Employee
router.patch('/:refundId/employee', refundController.updateRefundEmployee);

module.exports = router;
