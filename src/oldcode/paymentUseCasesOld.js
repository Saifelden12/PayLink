
const Payment = require('../classes/Payment');

const paymentUseCases = (paymentDB) => {

    // Create Payment
    const createPayment = async (paymentData) => {
        const payment = new Payment(paymentData);

        // Check idempotency key
        const existingPayment = await paymentDB.getByIdempotencyKey(
            payment.idempotencyKey
        );

        if (existingPayment) {
            return existingPayment;
        }

        return await paymentDB.create(payment);
    };

    // Get Payment By ID
    const getPayment = async (paymentId) => {
        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        const payment = await paymentDB.getById(paymentId);

        if (!payment) {
            throw new Error('Payment not found');
        }

        return payment;
    };

    // Get All Payments
    const getAllPayments = async () => {
        return await paymentDB.getAll();
    };

    // Get Payments By Customer
    const getPaymentsByCustomer = async (customerId) => {
        if (!customerId) {
            throw new Error('Customer ID is required');
        }

        return await paymentDB.getByCustomerId(customerId);
    };

    // Get Payments By Wallet
    const getPaymentsByWallet = async (walletId) => {
        if (!walletId) {
            throw new Error('Wallet ID is required');
        }

        return await paymentDB.getByWalletId(walletId);
    };

    // Update Payment Status
    const updatePaymentStatus = async (paymentId, status) => {
        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        if (!status || typeof status !== 'string') {
            throw new Error('Payment status is required');
        }

        const payment = await paymentDB.getById(paymentId);

        if (!payment) {
            throw new Error('Payment not found');
        }

        return await paymentDB.updateStatus(paymentId, status);
    };

    // Get Payments By Status
    const getPaymentsByStatus = async (status) => {
        if (!status || typeof status !== 'string') {
            throw new Error('Payment status is required');
        }

        return await paymentDB.getByStatus(status);
    };

    return {
        createPayment,
        getPayment,
        getAllPayments,
        getPaymentsByCustomer,
        getPaymentsByWallet,
        updatePaymentStatus,
        getPaymentsByStatus
    };
};

module.exports = paymentUseCases;
