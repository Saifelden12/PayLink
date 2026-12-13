
const paymentUseCases = require('./business/use-cases/paymentUseCases');

const paymentDB = require('./database/PaymentDB');

// Initialize Payment Use Cases
const payment = paymentUseCases(paymentDB);

module.exports = {
    payment: {
        createPayment: (paymentData) =>
            payment.createPayment(paymentData),

        getPayment: (paymentId) =>
            payment.getPayment(paymentId),

        getAllPayments: () =>
            payment.getAllPayments(),

        getPaymentsByCustomer: (customerId) =>
            payment.getPaymentsByCustomer(customerId),

        getPaymentsByWallet: (walletId) =>
            payment.getPaymentsByWallet(walletId),

        getPaymentsByStatus: (status) =>
            payment.getPaymentsByStatus(status),

        getPaymentsByBillerAndDate: (billerId, date) =>
            payment.getPaymentsByBillerAndDate(billerId, date),

        transitionPayment: (paymentId, action) =>
            payment.transitionPayment(paymentId, action),

        getPaymentWithBiller: (paymentId) =>
            payment.getPaymentWithBiller(paymentId)
    }
};
