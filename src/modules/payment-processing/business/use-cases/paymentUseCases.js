
const Payment = require('../classes/Payment');

const accountsWallet = require('../../../accounts-wallet/index.js');

const fraudCheckUseCases = require('./fraudCheckUseCases');

const walletUseCases = accountsWallet.wallet;
const ledgerUseCases = accountsWallet.ledger;

const paymentUseCases = (
    paymentDB,
    walletDB,
    ledgerDB,
    customerDB
) => {

    const fraudChecks = fraudCheckUseCases(
        customerDB,
        paymentDB
    );


    // Create Payment
    const createPayment = async (paymentData) => {

        // Check Idempotency First
        if (paymentData.idempotencyKey) {

            const existingPayment =
                await paymentDB.getByIdempotencyKey(
                    paymentData.idempotencyKey
                );

            if (existingPayment) {
                return existingPayment;
            }
        }

        // Create Payment Object
        const payment = new Payment({
            ...paymentData,
            status: 'Initiated'
        });

        // Save Payment Before Fraud Checks
        const createdPayment = await paymentDB.create(payment);

        // Execute Fraud Checks
        try {

            await fraudChecks.checkPayment(
                createdPayment.customerId,
                createdPayment.amount
            );

        } catch (error) {

            // Only Fraud Rejection Changes Payment Status
            if (error.code !== 'FRAUD_CHECK_REJECTED') {
                throw error;
            }

            const rejectedPayment = new Payment(createdPayment);

            rejectedPayment.reject();

            await paymentDB.updateStatus(
                createdPayment.paymentId,
                rejectedPayment.status
            );

            throw error;
        }

        return createdPayment;
    };


    // Get Payment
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


    // Get Payments By Status
    const getPaymentsByStatus = async (status) => {

        if (!status || typeof status !== 'string') {
            throw new Error('Payment status is required');
        }

        return await paymentDB.getByStatus(status);
    };


    // Get Active Payment Hold
    const getActivePaymentHold = async (paymentId) => {

        const hold = await walletDB.getHoldByPaymentId(paymentId);

        if (!hold) {
            throw new Error('Payment wallet hold not found');
        }

        if (hold.status !== 'ACTIVE') {
            throw new Error('Payment wallet hold is not active');
        }

        return hold;
    };


    // Transition Payment
    const transitionPayment = async (paymentId, action) => {

        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        const allowedActions = [
            'holdFunds',
            'reject',
            'sendToBiller',
            'complete',
            'fail',
            'markUnknown',
            'refund'
        ];

        if (!allowedActions.includes(action)) {
            throw new Error('Invalid payment transition action');
        }

        const paymentData = await paymentDB.getById(paymentId);

        if (!paymentData) {
            throw new Error('Payment not found');
        }

        const payment = new Payment(paymentData);


        // Initiated -> FundsHeld
        if (action === 'holdFunds') {

            // Check Available Wallet Balance
            const balance = await walletUseCases.getWalletBalance(
                payment.walletId,
                walletDB
            );

            if (balance.availableBalance < payment.totalAmount) {

                payment.reject();

                await paymentDB.updateStatus(
                    paymentId,
                    payment.status
                );

                throw new Error(
                    'Insufficient available balance'
                );
            }

            // Validate State Transition
            payment.holdFunds();

            // Create Wallet Hold
            await walletUseCases.createHold(
                {
                    walletId: payment.walletId,
                    paymentId: payment.paymentId,
                    amount: payment.totalAmount
                },
                walletDB
            );

            // Update Payment Status
            return await paymentDB.updateStatus(
                paymentId,
                payment.status
            );
        }


        // SentToBiller / Unknown -> Completed
        if (action === 'complete') {

            payment.complete();

            const hold = await getActivePaymentHold(paymentId);

            await ledgerUseCases.createLedgerEntry(
                {
                    walletId: payment.walletId,
                    paymentId: payment.paymentId,
                    amount: payment.totalAmount,
                    type: 'DEBIT'
                },
                ledgerDB
            );

            await walletUseCases.releaseHold(
                hold.holdId,
                walletDB
            );

            return await paymentDB.updateStatus(
                paymentId,
                payment.status
            );
        }


        // Failed -> Refunded
        if (action === 'refund') {

            payment.refund();

            const hold = await getActivePaymentHold(paymentId);

            await walletUseCases.releaseHold(
                hold.holdId,
                walletDB
            );

            return await paymentDB.updateStatus(
                paymentId,
                payment.status
            );
        }


        // Other State Transitions
        payment[action]();

        return await paymentDB.updateStatus(
            paymentId,
            payment.status
        );
    };
    const getPaymentWithBiller = async (paymentId) => {

    if (!paymentId) {
        throw new Error('Payment ID is required');
    }

    const payment = await paymentDB.getPaymentWithBiller(paymentId);

    if (!payment) {
        throw new Error('Payment not found');
    }

    return payment;
};


return {
    createPayment,
    getPayment,
    getPaymentWithBiller,
    getAllPayments,
    getPaymentsByCustomer,
    getPaymentsByWallet,
    getPaymentsByStatus,
    transitionPayment
};
};

module.exports = paymentUseCases;
