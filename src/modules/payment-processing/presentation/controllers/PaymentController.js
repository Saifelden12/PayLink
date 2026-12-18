
// Import the shared payment use cases instance
const paymentProcessing = require('../../../payment-processing');
const paymentUseCases = paymentProcessing.payment;


// Create Payment
const createPayment = async (req, res) => {
    try {
        const payment = await paymentUseCases.createPayment(req.body);

        return res.status(201).json({
            message: 'Payment created successfully',
            data: payment
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Payment
const getPayment = async (req, res) => {
    try {
        const payment = await paymentUseCases.getPayment(
            Number(req.params.paymentId)
        );

        return res.status(200).json({
            data: payment
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Get All Payments
const getAllPayments = async (req, res) => {
    try {
        const payments = await paymentUseCases.getAllPayments();

        return res.status(200).json({
            data: payments
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};


// Get Payments By Customer
const getPaymentsByCustomer = async (req, res) => {
    try {
        const payments = await paymentUseCases.getPaymentsByCustomer(
            Number(req.params.customerId)
        );

        return res.status(200).json({
            data: payments
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Payments By Wallet
const getPaymentsByWallet = async (req, res) => {
    try {
        const payments = await paymentUseCases.getPaymentsByWallet(
            Number(req.params.walletId)
        );

        return res.status(200).json({
            data: payments
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Payments By Status
const getPaymentsByStatus = async (req, res) => {
    try {
        const payments = await paymentUseCases.getPaymentsByStatus(
            req.params.status
        );

        return res.status(200).json({
            data: payments
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Payment With Biller
const getPaymentWithBiller = async (req, res) => {
    try {
        const payment = await paymentUseCases.getPaymentWithBiller(
            Number(req.params.paymentId)
        );

        return res.status(200).json({
            data: payment
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Get Payments By Biller And Date
const getPaymentsByBillerAndDate = async (req, res) => {
    try {
        const payments = await paymentUseCases.getPaymentsByBillerAndDate(
            Number(req.params.billerId),
            req.query.date
        );

        return res.status(200).json({
            data: payments
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Transition Payment
const transitionPayment = async (req, res) => {
    try {
        const payment = await paymentUseCases.transitionPayment(
            Number(req.params.paymentId),
            req.body.action
        );

        return res.status(200).json({
            message: 'Payment status updated successfully',
            data: payment
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createPayment,
    getPayment,
    getAllPayments,
    getPaymentsByCustomer,
    getPaymentsByWallet,
    getPaymentsByStatus,
    getPaymentWithBiller,
    getPaymentsByBillerAndDate,
    transitionPayment
};
