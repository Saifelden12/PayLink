const paymentUseCases = require('./business/use-cases/paymentUseCases');
const paymentDB = require('./database/PaymentDB');

// Initialize Payment Use Cases
const payment = paymentUseCases(paymentDB);

module.exports = {
    payment: {
        // Initialize Biller Integration
        initializeBillerIntegration: (service) =>
            payment.initializeBillerIntegration(service),

        // Create Payment
        createPayment: (paymentData) =>
            payment.createPayment(paymentData),

        // Get Payment
        getPayment: (paymentId) =>
            payment.getPayment(paymentId),

        // Get All Payments
        getAllPayments: () =>
            payment.getAllPayments(),

        // Get Payments By Customer
        getPaymentsByCustomer: (customerId) =>
            payment.getPaymentsByCustomer(customerId),

        // Get Payments By Wallet
        getPaymentsByWallet: (walletId) =>
            payment.getPaymentsByWallet(walletId),

        // Get Payments By Status
        getPaymentsByStatus: (status) =>
            payment.getPaymentsByStatus(status),

        // Get Payments By Biller And Date
        getPaymentsByBillerAndDate: (billerId, date) =>
            payment.getPaymentsByBillerAndDate(billerId, date),

        // Transition Payment
        transitionPayment: (paymentId, action) =>
            payment.transitionPayment(paymentId, action),

        // Get Payment With Biller
        getPaymentWithBiller: (paymentId) =>
            payment.getPaymentWithBiller(paymentId)
    }
};
