const feesCommissions = require('../../../fees-commissions');
const Payment = require('../classes/Payment');
const accountsWallet = require('../../../accounts-wallet/index.js');
const fraudCheckUseCases = require('./fraudCheckUseCases');
const notifications = require('../../../notifications');

const walletUseCases = accountsWallet.wallet;
const ledgerUseCases = accountsWallet.ledger;

const paymentUseCases = (paymentDB) => {

    const fraudChecks = fraudCheckUseCases(paymentDB);

    // Send Payment Notifications
    const sendPaymentNotifications = async (payment, templateName) => {
        try {
            const results =
                await notifications.notification.sendPaymentNotifications(
                    payment,
                    templateName
                );

            for (const result of results) {
                if (result.status === 'rejected') {
                    console.error(
                        'Notification failed:',
                        result.reason
                    );
                }

                if (
                    result.status === 'fulfilled' &&
                    result.value.status === 'FAILED'
                ) {
                    console.error(
                        'Notification failed after retries:',
                        result.value.notificationId
                    );
                }
            }
        } catch (error) {
            console.error(
                'Payment notifications failed:',
                error.message
            );
        }
    };

    // Create Payment
    const createPayment = async (paymentData) => {
        const existingPayment =
            await paymentDB.getByIdempotencyKey(
                paymentData.idempotencyKey
            );

        if (existingPayment) {
            return existingPayment;
        }

        const fee = feesCommissions.calculateFee(
            paymentData.amount
        );

        const payment = new Payment({
            ...paymentData,
            fee,
            totalAmount: Number(paymentData.amount) + fee
        });

        const fraudResult = await fraudChecks.checkPayment(
            payment.customerId,
            payment.amount
        );

        if (!fraudResult.allowed) {
            throw new Error('Payment rejected by fraud checks');
        }

        return await paymentDB.create(payment);
    };

    // Get Payment
    const getPayment = async (paymentId) => {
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
        return await paymentDB.getByCustomerId(customerId);
    };

    // Get Payments By Wallet
    const getPaymentsByWallet = async (walletId) => {
        return await paymentDB.getByWalletId(walletId);
    };

    // Get Payments By Status
    const getPaymentsByStatus = async (status) => {
        return await paymentDB.getByStatus(status);
    };

    // Get Active Payment Hold
    const getActivePaymentHold = async (paymentId) => {
        const hold =
            await walletUseCases.getHoldByPaymentId(paymentId);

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
        const paymentData = await paymentDB.getById(paymentId);

        if (!paymentData) {
            throw new Error('Payment not found');
        }

        const payment = new Payment(paymentData);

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
            throw new Error('Invalid payment action');
        }

        // Hold Funds
        if (action === 'holdFunds') {
            const balance =
                await walletUseCases.getWalletBalance(
                    payment.walletId
                );

            if (balance < payment.totalAmount) {
                payment.reject();

                return await paymentDB.updateStatus(
                    paymentId,
                    payment.status
                );
            }

            payment.holdFunds();

            await walletUseCases.createHold({
                walletId: payment.walletId,
                paymentId: payment.paymentId,
                amount: payment.totalAmount
            });

            return await paymentDB.updateStatus(
                paymentId,
                payment.status
            );
        }

        // Complete Payment
        if (action === 'complete') {
            payment.complete();

            const hold =
                await getActivePaymentHold(paymentId);

            const commissionAmount =
                feesCommissions.calculateCommission(
                    payment.amount
                );

            const agent =
                await accountsWallet.agent.getAgent(
                    payment.agentId
                );

            const agentWallet =
                await walletUseCases.getWalletByUserId(
                    agent.userId
                );

            const existingCommission =
                await paymentDB.getCommissionByPaymentId(
                    paymentId
                );

            if (!existingCommission) {
                await paymentDB.createCommission({
                    paymentId: payment.paymentId,
                    agentId: payment.agentId,
                    amount: commissionAmount
                });

                // Debit Customer Wallet
                await ledgerUseCases.createLedgerEntry({
                    walletId: payment.walletId,
                    paymentId: payment.paymentId,
                    amount: payment.totalAmount,
                    type: 'DEBIT'
                });

                // Credit Agent Wallet
                await ledgerUseCases.createLedgerEntry({
                    walletId: agentWallet.walletId,
                    paymentId: payment.paymentId,
                    amount: commissionAmount,
                    type: 'CREDIT'
                });
            }

            await walletUseCases.releaseHold(hold.holdId);

            const updatedPayment =
                await paymentDB.updateStatus(
                    paymentId,
                    payment.status
                );

            // Send Completed Payment Notifications
            await sendPaymentNotifications(
                payment,
                'PAYMENT_COMPLETED'
            );

            return updatedPayment;
        }

        // Refund Payment
        if (action === 'refund') {
            payment.refund();

            const hold =
                await getActivePaymentHold(paymentId);

            await walletUseCases.releaseHold(hold.holdId);

            const updatedPayment =
                await paymentDB.updateStatus(
                    paymentId,
                    payment.status
                );

            // Send Refunded Payment Notifications
            await sendPaymentNotifications(
                payment,
                'PAYMENT_REFUNDED'
            );

            return updatedPayment;
        }

        // Other Actions
        payment[action]();

        const updatedPayment =
            await paymentDB.updateStatus(
                paymentId,
                payment.status
            );

        // Send Failed Payment Notifications
        if (action === 'fail') {
            await sendPaymentNotifications(
                payment,
                'PAYMENT_FAILED'
            );
        }

        return updatedPayment;
    };

    // Get Payment With Biller
    const getPaymentWithBiller = async (paymentId) => {
        const payment = await getPayment(paymentId);

        const biller =
            await paymentDB.getBillerByPaymentId(paymentId);

        return {
            ...payment,
            biller
        };
    };

    // Get Payments By Biller And Date
    const getPaymentsByBillerAndDate = async (billerId, date) => {
        return await paymentDB.getByBillerAndDate(
            billerId,
            date
        );
    };

    return {
        createPayment,
        getPayment,
        getAllPayments,
        getPaymentsByCustomer,
        getPaymentsByWallet,
        getPaymentsByStatus,
        transitionPayment,
        getPaymentWithBiller,
        getPaymentsByBillerAndDate
    };
};

module.exports = paymentUseCases;