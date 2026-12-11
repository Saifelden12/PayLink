
const express = require('express');

const paymentController = require('../controllers/PaymentController');

const router = express.Router();


// Create Payment
router.post('/', paymentController.createPayment);


// Get All Payments
router.get('/', paymentController.getAllPayments);


// Get Payment By ID
router.get('/:paymentId', paymentController.getPayment);


// Get Payments By Customer
router.get(
    '/customer/:customerId',
    paymentController.getPaymentsByCustomer
);


// Get Payments By Wallet
router.get(
    '/wallet/:walletId',
    paymentController.getPaymentsByWallet
);


// Get Payments By Status
router.get(
    '/status/:status',
    paymentController.getPaymentsByStatus
);


// Transition Payment State
router.patch(
    '/:paymentId/transition',
    paymentController.transitionPayment
);


module.exports = router;
