
const test = require('node:test');
const assert = require('node:assert/strict');

const mockModule = (modulePath, exports) => {
    const resolvedPath = require.resolve(modulePath);
    const previousModule = require.cache[resolvedPath];

    require.cache[resolvedPath] = {
        id: resolvedPath,
        filename: resolvedPath,
        loaded: true,
        exports
    };

    return () => {
        if (previousModule) {
            require.cache[resolvedPath] = previousModule;
        } else {
            delete require.cache[resolvedPath];
        }
    };
};

const payments = new Map();
const notifications = new Map();
const holds = new Map();
const ledgerEntries = [];

let holdCreatedCount = 0;
let holdReleasedCount = 0;
let smsAttempts = 0;

const paymentDB = {
    async getByIdempotencyKey(key) {
        return [...payments.values()].find(
            payment => payment.idempotencyKey === key
        ) || null;
    },

    async create(payment) {
        payment.paymentId = 'PAY-SMS-DOWN-001';
        payments.set(payment.paymentId, payment);
        return payment;
    },

    async getById(paymentId) {
        return payments.get(paymentId) || null;
    },

    async updateStatus(paymentId, status) {
        const payment = payments.get(paymentId);

        if (!payment) {
            throw new Error('Payment not found');
        }

        payment.setStateByStatus(status);
        payments.set(paymentId, payment);

        return payment;
    }
};

const notificationDB = {
    async create(notification) {
        if (!notification.notificationId) {
            notification.notificationId =
                `NOTIFICATION-${notifications.size + 1}`;
        }

        notifications.set(notification.notificationId, notification);
        return notification;
    },

    async getById(notificationId) {
        return notifications.get(notificationId) || null;
    },

    async getByCustomerId(customerId) {
        return [...notifications.values()].filter(
            notification => notification.customerId === customerId
        );
    },

    async update(notification) {
        notifications.set(notification.notificationId, notification);
        return notification;
    }
};

const wallet = {
    async getWalletBalance() {
        return 1000;
    },

    async createHold(data) {
        const hold = {
            holdId: `HOLD-${holds.size + 1}`,
            walletId: data.walletId,
            paymentId: data.paymentId,
            amount: data.amount,
            status: 'ACTIVE'
        };

        holds.set(hold.holdId, hold);
        holdCreatedCount++;

        return hold;
    },

    async getHoldByPaymentId(paymentId) {
        return [...holds.values()].find(
            hold => hold.paymentId === paymentId
        ) || null;
    },

    async releaseHold(holdId) {
        const hold = holds.get(holdId);

        if (!hold) {
            throw new Error('Hold not found');
        }

        hold.status = 'RELEASED';
        holdReleasedCount++;

        return hold;
    }
};

const ledger = {
    async createLedgerEntry(entry) {
        ledgerEntries.push(entry);
        return entry;
    }
};

const feesCommissions = {
    fee: {
        async calculateFee() {
            return 0;
        }
    },

    commission: {
        calculateCommission() {
            return 0;
        }
    }
};

const accountsWallet = {
    wallet,
    ledger,

    agent: {
        async getAgent() {
            throw new Error('Agent should not be requested');
        }
    }
};

const fraudCheckUseCases = () => ({
    async checkPayment() {
        return { allowed: true };
    }
});

const restoreFunctions = [];

try {
    restoreFunctions.push(
        mockModule(
            '../modules/notifications/database/NotificationDB',
            notificationDB
        )
    );

    restoreFunctions.push(
        mockModule(
            '../modules/fees-commissions',
            feesCommissions
        )
    );

    restoreFunctions.push(
        mockModule(
            '../modules/accounts-wallet/index.js',
            accountsWallet
        )
    );

    restoreFunctions.push(
        mockModule(
            '../modules/payment-processing/business/use-cases/fraudCheckUseCases',
            fraudCheckUseCases
        )
    );

    const SMSNotification = require(
        '../modules/notifications/business/classes/SMSNotification'
    );

    const notificationsModule = require('../modules/notifications');

    const paymentUseCasesFactory = require(
        '../modules/payment-processing/business/use-cases/paymentUseCases'
    );

    test(
        'SMS Provider Down - Payment completes and SMS becomes UNDELIVERED after 4 attempts',
        async () => {
            try {
                SMSNotification.setProvider(async () => {
                    smsAttempts++;
                    throw new Error('SMS provider is down');
                });

                const paymentUseCases =
                    paymentUseCasesFactory(paymentDB);

                // Simulate successful biller response
                paymentUseCases.initializeBillerIntegration({
                    async sendPayment(paymentId) {
                        await paymentUseCases.transitionPayment(
                            paymentId,
                            'sendToBiller'
                        );

                        await paymentUseCases.transitionPayment(
                            paymentId,
                            'complete'
                        );
                    }
                });

                const payment = await paymentUseCases.createPayment({
                    customerId: 'CUSTOMER-SMS-001',
                    walletId: 'WALLET-SMS-001',
                    serviceId: 1,
                    agentId: null,
                    type: 'BILL_PAYMENT',
                    idempotencyKey: 'IDEMPOTENCY-SMS-001',
                    amount: 100,
                    billerReference: 'BILL-SMS-001'
                });

                // 1. Payment completes
                assert.equal(payment.status, 'Completed');

                const savedPayment = await paymentDB.getById(
                    'PAY-SMS-DOWN-001'
                );

                assert.equal(savedPayment.status, 'Completed');

                // 2. Exactly four SMS attempts
                assert.equal(smsAttempts, 4);

                // 3. SMS becomes UNDELIVERED
                const customerNotifications =
                    await notificationsModule.notification
                        .getCustomerNotifications('CUSTOMER-SMS-001');

                const smsNotification = customerNotifications.find(
                    notification => notification.type === 'SMS'
                );

                assert.ok(smsNotification);
                assert.equal(smsNotification.status, 'UNDELIVERED');
                assert.equal(smsNotification.retryCount, 3);

                // 4. Hold is released
                assert.equal(holdCreatedCount, 1);
                assert.equal(holdReleasedCount, 1);

                const hold = await wallet.getHoldByPaymentId(
                    'PAY-SMS-DOWN-001'
                );

                assert.equal(hold.status, 'RELEASED');

                // 5. Exactly one debit
                const debitEntries = ledgerEntries.filter(
                    entry => entry.type === 'DEBIT'
                );

                assert.equal(debitEntries.length, 1);
                assert.equal(
                    debitEntries[0].paymentId,
                    'PAY-SMS-DOWN-001'
                );
                assert.equal(debitEntries[0].amount, 100);

                // 6. Final notification state is persisted
                const savedNotification =
                    await notificationsModule.notification.getNotification(
                        smsNotification.notificationId
                    );

                assert.equal(
                    savedNotification.status,
                    'UNDELIVERED'
                );

            } finally {
                SMSNotification.resetProvider();

                for (const restore of restoreFunctions.reverse()) {
                    restore();
                }
            }
        }
    );

} catch (error) {
    for (const restore of restoreFunctions.reverse()) {
        restore();
    }

    throw error;
}
