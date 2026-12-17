
const feesCommissions = require('../../../fees-commissions');
const Payment = require('../classes/Payment');
const accountsWallet = require('../../../accounts-wallet/index.js');
const fraudCheckUseCases = require('./fraudCheckUseCases');
const notifications = require('../../../notifications');

const walletUseCases = accountsWallet.wallet;
const ledgerUseCases = accountsWallet.ledger;

const paymentUseCases = (paymentDB) => {

    const fraudChecks = fraudCheckUseCases(paymentDB);

    let billerIntegrationService = null;

    const initializeBillerIntegration = (service) => {
        billerIntegrationService = service;
    };

    // Send Payment Notifications
    const sendPaymentNotifications = async (
        payment,
        templateName,
        reason
    ) => {
        try {
            const results =
                await notifications.notification.sendPaymentNotifications(
                    payment,
                    templateName,
                    undefined,
                    reason
                );

            for (const result of results) {
                if (result.status === 'rejected') {
                    console.error('Notification failed:', result.reason);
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
            console.error('Payment notifications failed:', error.message);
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

        const fee = paymentData.serviceId == null
            ? 0
            : await feesCommissions.fee.calculateFee(
                paymentData.serviceId,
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

        const createdPayment = await paymentDB.create(payment);

        // TOP_UP waits for external deposit confirmation
        if (createdPayment.type === 'TOP_UP') {
            return createdPayment;
        }

        // BILL_PAYMENT: Hold Funds
        const heldPayment = await transitionPayment(
            createdPayment.paymentId,
            'holdFunds'
        );

        if (heldPayment.status !== 'FundsHeld') {
            return heldPayment;
        }

        if (!billerIntegrationService) {
            throw new Error(
                'Biller Integration service is not initialized'
            );
        }

        await billerIntegrationService.sendPayment(
            createdPayment.paymentId,
            paymentData
        );

        return await paymentDB.getById(
            createdPayment.paymentId
        );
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

        if (!hold || hold.status !== 'ACTIVE') {
            throw new Error('Active payment wallet hold not found');
        }

        return hold;
    };

    // Transition Payment
    const transitionPayment = async (
        paymentId,
        action,
        failureReason
    ) => {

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
            'confirmTopUp',
            'fail',
            'markUnknown',
            'refund'
        ];

        if (!allowedActions.includes(action)) {
            throw new Error('Invalid payment action');
        }

        // Hold Funds - BILL_PAYMENT only
        if (action === 'holdFunds') {

            if (payment.type !== 'BILL_PAYMENT') {
                throw new Error('Only BILL_PAYMENT can hold funds');
            }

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

        // Confirm External TOP_UP Deposit
        if (action === 'confirmTopUp') {

            if (payment.type !== 'TOP_UP') {
                throw new Error('Only TOP_UP payments can be confirmed');
            }

            if (payment.status !== 'Initiated') {
                throw new Error('TOP_UP payment is not awaiting confirmation');
            }

            payment.complete();

            await ledgerUseCases.createLedgerEntry({
                walletId: payment.walletId,
                paymentId: payment.paymentId,
                amount: payment.amount,
                type: 'CREDIT'
            });

            const updatedPayment = await paymentDB.updateStatus(
                paymentId,
                payment.status
            );

            await sendPaymentNotifications(
                payment,
                'PAYMENT_COMPLETED'
            );

            return updatedPayment;
        }

        // Complete BILL_PAYMENT
        if (action === 'complete') {

            if (payment.type !== 'BILL_PAYMENT') {
                throw new Error(
                    'Use confirmTopUp for TOP_UP payments'
                );
            }

            if (payment.status !== 'SentToBiller' &&
                payment.status !== 'Unknown') {
                throw new Error('Payment cannot be completed in its current state');
            }

            const hold = await getActivePaymentHold(paymentId);

            await ledgerUseCases.createLedgerEntry({
                walletId: payment.walletId,
                paymentId: payment.paymentId,
                amount: payment.totalAmount,
                type: 'DEBIT'
            });

            if (payment.agentId != null) {

                const existingCommission =
                    await paymentDB.getCommissionByPaymentId(paymentId);

                if (!existingCommission) {

                    const commissionAmount =
                        feesCommissions.commission.calculateCommission(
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

                    await paymentDB.createCommission({
                        paymentId: payment.paymentId,
                        agentId: payment.agentId,
                        amount: commissionAmount
                    });

                    await ledgerUseCases.createLedgerEntry({
                        walletId: agentWallet.walletId,
                        paymentId: payment.paymentId,
                        amount: commissionAmount,
                        type: 'CREDIT'
                    });
                }
            }

            payment.complete();

            await walletUseCases.releaseHold(hold.holdId);

            const updatedPayment = await paymentDB.updateStatus(
                paymentId,
                payment.status
            );

            await sendPaymentNotifications(
                payment,
                'PAYMENT_COMPLETED'
            );

            return updatedPayment;
        }

        // Refund BILL_PAYMENT
        if (action === 'refund') {

            if (payment.type !== 'BILL_PAYMENT') {
                throw new Error('Only BILL_PAYMENT can be refunded here');
            }

            payment.refund();

            const hold = await getActivePaymentHold(paymentId);

            await walletUseCases.releaseHold(hold.holdId);

            const updatedPayment = await paymentDB.updateStatus(
                paymentId,
                payment.status
            );

            await sendPaymentNotifications(
                payment,
                'PAYMENT_REFUNDED'
            );

            return updatedPayment;
        }

        // Other State Transitions
        payment[action]();

        const updatedPayment = await paymentDB.updateStatus(
            paymentId,
            payment.status
        );

        if (action === 'fail') {
            await sendPaymentNotifications(
                payment,
                'PAYMENT_FAILED',
                failureReason
            );
        }

        if (action === 'markUnknown') {
            await sendPaymentNotifications(
                payment,
                'PAYMENT_PROCESSING'
            );
        }

        return updatedPayment;
    };

    // Get Payment With Biller
    const getPaymentWithBiller = async (paymentId) => {
        const payment = await paymentDB.getPaymentWithBiller(paymentId);

        if (!payment) {
            throw new Error('Payment not found');
        }

        return payment;
    };

    // Get Payments By Biller And Date
    const getPaymentsByBillerAndDate = async (billerId, date) => {
        return await paymentDB.getByBillerAndDate(
            billerId,
            date
        );
    };

    return {
        initializeBillerIntegration,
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
