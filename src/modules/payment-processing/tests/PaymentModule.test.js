
const test = require('node:test');
const assert = require('node:assert/strict');

const paymentUseCasesFactory = require('../business/use-cases/paymentUseCases');
const fraudCheckUseCases = require('../business/use-cases/fraudCheckUseCases');
const paymentDB = require('../database/PaymentDB');

const Payment = require('../business/classes/Payment');

const accountsWallet = require('../../accounts-wallet');
const feesCommissions = require('../../fees-commissions');

const paymentProcessing = require('../../payment-processing');
const paymentController = require('../presentation/controllers/PaymentController');
const paymentRoutes = require('../presentation/routes/PaymentRoutes');

const { pool } = require('../../../config/database');

// ==========================================
// Helpers
// ==========================================

const createPaymentData = (overrides = {}) => ({
    customerId: 1,
    walletId: 10,
    serviceId: 5,
    agentId: null,
    amount: 100,
    type: 'BILL_PAYMENT',
    idempotencyKey: 'KEY-123',
    ...overrides
});

const createDBMock = (overrides = {}) => ({
    getByIdempotencyKey: async () => null,

    create: async (payment) => ({
        ...payment,
        paymentId: 1
    }),

    getById: async () => null,
    getAll: async () => [],
    getByCustomerId: async () => [],
    getByWalletId: async () => [],
    getByStatus: async () => [],

    updateStatus: async (id, status) => ({
        paymentId: id,
        status
    }),

    getDailyPaymentTotal: async () => 0,
    getRecentPaymentCount: async () => 0,
    getCommissionByPaymentId: async () => null,
    createCommission: async () => ({}),
    getPaymentWithBiller: async () => null,
    getByBillerAndDate: async () => [],

    ...overrides
});

const createMockResponse = () => {
    const res = {
        statusCode: null,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };

    return res;
};

const createActiveCustomer = () => ({
    customerId: 1,
    userId: 100,
    status: 'Active',
    verificationLevel: 'VERIFIED'
});

const createMockRequest = (overrides = {}) => ({
    body: {},
    params: {},
    query: {},
    ...overrides
});

// ==========================================
// PaymentUseCases - Read Operations
// ==========================================

test('PaymentUseCases - Get Payment', async (t) => {
    const payment = {
        paymentId: 1,
        status: 'Initiated'
    };

    const db = createDBMock({
        getById: async () => payment
    });

    const useCases = paymentUseCasesFactory(db);

    await t.test('returns payment by ID', async () => {
        assert.equal(await useCases.getPayment(1), payment);
    });

    await t.test('throws when payment does not exist', async () => {
        const missing = paymentUseCasesFactory(
            createDBMock({
                getById: async () => null
            })
        );

        await assert.rejects(
            missing.getPayment(99),
            /Payment not found/
        );
    });
});

test('PaymentUseCases - Read Operations', async (t) => {
    const payments = [
        { paymentId: 1 },
        { paymentId: 2 }
    ];

    const db = createDBMock({
        getAll: async () => payments,
        getByCustomerId: async () => payments,
        getByWalletId: async () => payments,
        getByStatus: async () => payments,
        getByBillerAndDate: async () => payments
    });

    const useCases = paymentUseCasesFactory(db);

    await t.test('gets all payments', async () => {
        assert.equal(await useCases.getAllPayments(), payments);
    });

    await t.test('gets payments by customer', async () => {
        assert.equal(
            await useCases.getPaymentsByCustomer(1),
            payments
        );
    });

    await t.test('gets payments by wallet', async () => {
        assert.equal(
            await useCases.getPaymentsByWallet(10),
            payments
        );
    });

    await t.test('gets payments by status', async () => {
        assert.equal(
            await useCases.getPaymentsByStatus('Completed'),
            payments
        );
    });

    await t.test('gets payments by biller and date', async () => {
        assert.equal(
            await useCases.getPaymentsByBillerAndDate(5, '2026-01-01'),
            payments
        );
    });
});

test('PaymentUseCases - Get Payment With Biller', async (t) => {
    const payment = {
        paymentId: 1,
        billerName: 'Electricity',
        serviceName: 'Electricity Service'
    };

    await t.test('returns payment with biller', async () => {
        const db = createDBMock({
            getPaymentWithBiller: async () => payment
        });

        const useCases = paymentUseCasesFactory(db);

        assert.equal(
            await useCases.getPaymentWithBiller(1),
            payment
        );
    });

    await t.test('throws when payment does not exist', async () => {
        const db = createDBMock({
            getPaymentWithBiller: async () => null
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.getPaymentWithBiller(99),
            /Payment not found/
        );
    });
});

// ==========================================
// PaymentUseCases - Create Payment
// ==========================================

test('PaymentUseCases - Create Payment', async (t) => {

    await t.test('returns existing payment for duplicate idempotency key', async () => {
        const existing = {
            paymentId: 5,
            status: 'Completed'
        };

        const db = createDBMock({
            getByIdempotencyKey: async () => existing
        });

        const useCases = paymentUseCasesFactory(db);

        assert.equal(
            await useCases.createPayment(createPaymentData()),
            existing
        );
    });

    await t.test('creates TOP_UP without fee calculation', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const db = createDBMock({
            create: async (payment) => ({
                ...payment,
                paymentId: 10,
                status: payment.status
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.createPayment(
            createPaymentData({
                type: 'TOP_UP',
                serviceId: null,
                amount: 200
            })
        );

        assert.equal(result.paymentId, 10);
        assert.equal(result.type, 'TOP_UP');
        assert.equal(result.status, 'Initiated');
        assert.equal(result.fee, 0);
    });

    await t.test('calculates fee for BILL_PAYMENT', async (t) => {
        t.mock.method(
            feesCommissions.fee,
            'calculateFee',
            async () => 5
        );

        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        t.mock.method(
            accountsWallet.wallet,
            'getWalletBalance',
            async () => 500
        );

        t.mock.method(
            accountsWallet.wallet,
            'createHold',
            async () => ({
                holdId: 10
            })
        );

        const db = createDBMock({
            create: async (payment) => ({
                ...payment,
                paymentId: 11
            }),

            getById: async () => ({
                ...createPaymentData(),
                paymentId: 11,
                fee: 5,
                totalAmount: 105,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        useCases.initializeBillerIntegration({
            sendPayment: async () => ({
                success: true
            })
        });

        const result = await useCases.createPayment(
            createPaymentData()
        );

        assert.equal(result.fee, 5);
        assert.equal(result.totalAmount, 105);
    });

    await t.test('rejects payment when fraud check fails', async (t) => {
        t.mock.method(
            feesCommissions.fee,
            'calculateFee',
            async () => 5
        );

        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                status: 'BLOCKED',
                blockedUntil: new Date(Date.now() + 60000)
            })
        );

        const db = createDBMock();

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.createPayment(createPaymentData()),
            /Customer is temporarily blocked/
        );
    });

    await t.test('returns created TOP_UP without Biller Integration', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const db = createDBMock({
            create: async (payment) => ({
                ...payment,
                paymentId: 12,
                status: payment.status
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.createPayment(
            createPaymentData({
                type: 'TOP_UP',
                serviceId: null
            })
        );

        assert.equal(result.paymentId, 12);
        assert.equal(result.type, 'TOP_UP');
    });

    await t.test('rejects BILL_PAYMENT when Biller Integration is not initialized', async (t) => {
        t.mock.method(
            feesCommissions.fee,
            'calculateFee',
            async () => 0
        );

        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        t.mock.method(
            accountsWallet.wallet,
            'getWalletBalance',
            async () => 500
        );

        t.mock.method(
            accountsWallet.wallet,
            'createHold',
            async () => ({
                holdId: 10
            })
        );

        const db = createDBMock({
            create: async (payment) => ({
                ...payment,
                paymentId: 13
            }),

            getById: async () => ({
                ...createPaymentData(),
                paymentId: 13,
                totalAmount: 100,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.createPayment(createPaymentData()),
            /Biller Integration service is not initialized/
        );
    });

    await t.test('rejects when database create fails', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const db = createDBMock({
            create: async () => {
                throw new Error('Database error');
            }
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.createPayment(
                createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                })
            ),
            /Database error/
        );
    });
});

// ==========================================
// PaymentUseCases - Initialize Biller
// ==========================================

test('PaymentUseCases - Initialize Biller Integration', async () => {
    const useCases = paymentUseCasesFactory(
        createDBMock()
    );

    const service = {
        sendPayment: async () => ({
            success: true
        })
    };

    assert.equal(
        useCases.initializeBillerIntegration(service),
        undefined
    );
});

// ==========================================
// PaymentUseCases - Transition Payment
// ==========================================

test('PaymentUseCases - Transition Payment', async (t) => {

    await t.test('throws when payment does not exist', async () => {
        const useCases = paymentUseCasesFactory(
            createDBMock({
                getById: async () => null
            })
        );

        await assert.rejects(
            useCases.transitionPayment(99, 'complete'),
            /Payment not found/
        );
    });

    await t.test('rejects invalid action', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'invalidAction'),
            /Invalid payment action/
        );
    });

    await t.test('rejects TOP_UP holdFunds', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                }),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'holdFunds'),
            /Only BILL_PAYMENT can hold funds/
        );
    });

    await t.test('rejects holdFunds when wallet balance is insufficient', async (t) => {
        t.mock.method(
            accountsWallet.wallet,
            'getWalletBalance',
            async () => 10
        );

        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                totalAmount: 100,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'holdFunds'
        );

        assert.equal(result.status, 'Rejected');
    });

    await t.test('holds funds when wallet balance is sufficient', async (t) => {
        t.mock.method(
            accountsWallet.wallet,
            'getWalletBalance',
            async () => 500
        );

        t.mock.method(
            accountsWallet.wallet,
            'createHold',
            async () => ({
                holdId: 10
            })
        );

        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                totalAmount: 100,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'holdFunds'
        );

        assert.equal(result.status, 'FundsHeld');
    });

    await t.test('rejects confirmTopUp for BILL_PAYMENT', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'confirmTopUp'),
            /Only TOP_UP payments can be confirmed/
        );
    });

    await t.test('rejects confirmTopUp when not Initiated', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                }),
                paymentId: 1,
                status: 'Completed'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'confirmTopUp'),
            /TOP_UP payment is not awaiting confirmation/
        );
    });

    await t.test('confirms TOP_UP and creates ledger entry', async (t) => {
        t.mock.method(
            accountsWallet.ledger,
            'createLedgerEntry',
            async () => ({
                entryId: 1
            })
        );

        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                }),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'confirmTopUp'
        );

        assert.equal(result.status, 'Completed');
    });

    await t.test('rejects complete for TOP_UP', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                }),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'complete'),
            /Use confirmTopUp for TOP_UP payments/
        );
    });

    await t.test('rejects complete from Initiated', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'Initiated'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'complete'),
            /Payment cannot be completed in its current state/
        );
    });

    await t.test('rejects refund for TOP_UP', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData({
                    type: 'TOP_UP',
                    serviceId: null
                }),
                paymentId: 1,
                status: 'Failed'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        await assert.rejects(
            useCases.transitionPayment(1, 'refund'),
            /Only BILL_PAYMENT can be refunded here/
        );
    });

    await t.test('sends payment to biller through state transition', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'FundsHeld'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'sendToBiller'
        );

        assert.equal(result.status, 'SentToBiller');
    });

    await t.test('marks payment as unknown', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'SentToBiller'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'markUnknown'
        );

        assert.equal(result.status, 'Unknown');
    });

    await t.test('fails payment', async () => {
        const db = createDBMock({
            getById: async () => ({
                ...createPaymentData(),
                paymentId: 1,
                status: 'SentToBiller'
            })
        });

        const useCases = paymentUseCasesFactory(db);

        const result = await useCases.transitionPayment(
            1,
            'fail'
        );

        assert.equal(result.status, 'Failed');
    });
});

// ==========================================
// PaymentDB
// ==========================================

test('PaymentDB - Database Operations', async (t) => {
    const originalRequest = pool.request;

    const runQuery = async (recordset) => {
        const inputs = [];

        const request = {
            input(name, type, value) {
                inputs.push({
                    name,
                    type,
                    value
                });

                return this;
            },

            async query(query) {
                return {
                    recordset,
                    rowsAffected: [1],
                    query,
                    inputs
                };
            }
        };

        pool.request = () => request;

        return request;
    };

    try {
        await t.test('create returns inserted payment', async () => {
            const inserted = {
                paymentId: 1,
                amount: 100
            };

            await runQuery([inserted]);

            const result = await paymentDB.create({
                customerId: 1,
                walletId: 10,
                serviceId: 5,
                agentId: null,
                fee: 0,
                type: 'BILL_PAYMENT',
                idempotencyKey: 'KEY',
                billerReference: null,
                amount: 100,
                totalAmount: 100,
                status: 'Initiated',
                date: new Date()
            });

            assert.deepEqual(result, inserted);
        });

        await t.test('getById returns payment', async () => {
            const payment = {
                paymentId: 1
            };

            await runQuery([payment]);

            assert.deepEqual(
                await paymentDB.getById(1),
                payment
            );
        });

        await t.test('getById returns null when missing', async () => {
            await runQuery([]);

            assert.equal(
                await paymentDB.getById(99),
                null
            );
        });

        await t.test('getByIdempotencyKey returns payment', async () => {
            const payment = {
                paymentId: 1
            };

            await runQuery([payment]);

            assert.deepEqual(
                await paymentDB.getByIdempotencyKey('KEY'),
                payment
            );
        });

        await t.test('getByIdempotencyKey returns null for empty key', async () => {
            assert.equal(
                await paymentDB.getByIdempotencyKey(null),
                null
            );
        });

        await t.test('getAll returns all payments', async () => {
            const payments = [
                { paymentId: 1 },
                { paymentId: 2 }
            ];

            await runQuery(payments);

            assert.deepEqual(
                await paymentDB.getAll(),
                payments
            );
        });

        await t.test('getByCustomerId returns customer payments', async () => {
            const payments = [
                { paymentId: 1 }
            ];

            await runQuery(payments);

            assert.deepEqual(
                await paymentDB.getByCustomerId(1),
                payments
            );
        });

        await t.test('getByWalletId returns wallet payments', async () => {
            const payments = [
                { paymentId: 2 }
            ];

            await runQuery(payments);

            assert.deepEqual(
                await paymentDB.getByWalletId(10),
                payments
            );
        });

        await t.test('updateStatus returns updated payment', async () => {
            const payment = {
                paymentId: 1,
                status: 'Completed'
            };

            await runQuery([payment]);

            assert.deepEqual(
                await paymentDB.updateStatus(1, 'Completed'),
                payment
            );
        });

        await t.test('updateStatus returns null when missing', async () => {
            await runQuery([]);

            assert.equal(
                await paymentDB.updateStatus(99, 'Completed'),
                null
            );
        });

        await t.test('getByStatus returns matching payments', async () => {
            const payments = [
                {
                    paymentId: 1,
                    status: 'Completed'
                }
            ];

            await runQuery(payments);

            assert.deepEqual(
                await paymentDB.getByStatus('Completed'),
                payments
            );
        });

        await t.test('getDailyPaymentTotal returns numeric total', async () => {
            await runQuery([
                { dailyTotal: 250 }
            ]);

            assert.equal(
                await paymentDB.getDailyPaymentTotal(100),
                250
            );
        });

        await t.test('getRecentPaymentCount returns count', async () => {
            await runQuery([
                { paymentCount: 3 }
            ]);

            assert.equal(
                await paymentDB.getRecentPaymentCount(100),
                3
            );
        });

        await t.test('getPaymentWithBiller returns joined payment', async () => {
            const payment = {
                paymentId: 1,
                billerName: 'Electricity'
            };

            await runQuery([payment]);

            assert.deepEqual(
                await paymentDB.getPaymentWithBiller(1),
                payment
            );
        });

        await t.test('getPaymentWithBiller returns null when missing', async () => {
            await runQuery([]);

            assert.equal(
                await paymentDB.getPaymentWithBiller(99),
                null
            );
        });

        await t.test('getByBillerAndDate returns matching payments', async () => {
            const payments = [
                { paymentId: 1 }
            ];

            await runQuery(payments);

            assert.deepEqual(
                await paymentDB.getByBillerAndDate(5, '2026-01-01'),
                payments
            );
        });

        await t.test('database errors are propagated', async () => {
            pool.request = () => ({
                input() {
                    return this;
                },

                async query() {
                    throw new Error('Database error');
                }
            });

            await assert.rejects(
                paymentDB.getById(1),
                /Database error/
            );
        });

    } finally {
        pool.request = originalRequest;
    }
});

// ==========================================
// FraudCheckUseCases
// ==========================================

test('FraudCheckUseCases - Base Handler', async (t) => {
    await t.test('creates fraud check use cases', async () => {
        const checks = fraudCheckUseCases(
            createDBMock()
        );

        assert.equal(
            typeof checks.checkPayment,
            'function'
        );
    });
});

test('FraudCheckUseCases - Blocked Account', async (t) => {

    await t.test('rejects missing customer ID', async () => {
        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(null, 100),
            /Customer ID is required/
        );
    });

    await t.test('rejects permanently blocked customer', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                status: 'BLOCKED',
                blockedUntil: null
            })
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(1, 100),
            /Customer is permanently blocked/
        );
    });

    await t.test('rejects temporarily blocked customer', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                status: 'BLOCKED',
                blockedUntil: new Date(Date.now() + 60000)
            })
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(1, 100),
            /Customer is temporarily blocked/
        );
    });

    await t.test('rejects inactive customer', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                status: 'DISABLED'
            })
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(1, 100),
            /Customer account is not active/
        );
    });

    await t.test('reactivates customer after block expires', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                status: 'BLOCKED',
                blockedUntil: new Date(Date.now() - 60000)
            })
        );

        const updateMock = t.mock.method(
            accountsWallet.customer,
            'updateCustomerBlockStatus',
            async () => ({})
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        const result = await checks.checkPayment(1, 100);

        assert.equal(result.allowed, true);
        assert.equal(updateMock.mock.callCount(), 1);
    });
});

// ==========================================
// FraudCheckUseCases - Payment Amount
// ==========================================

test('FraudCheckUseCases - Payment Amount', async (t) => {
    const invalidAmounts = [
        NaN,
        Infinity,
        'invalid'
    ];

    for (const amount of invalidAmounts) {
        await t.test(`rejects invalid amount ${amount}`, async (t) => {
            t.mock.method(
                accountsWallet.customer,
                'getCustomer',
                async () => createActiveCustomer()
            );

            const checks = fraudCheckUseCases(
                createDBMock()
            );

            await assert.rejects(
                checks.checkPayment(1, amount),
                /Invalid payment amount/
            );
        });
    }

    await t.test('rejects amount below minimum', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(1, 4),
            /Minimum payment amount is 5 EGP/
        );
    });

    await t.test('rejects amount above maximum', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const checks = fraudCheckUseCases(
            createDBMock()
        );

        await assert.rejects(
            checks.checkPayment(1, 10001),
            /Maximum payment amount is 10000 EGP/
        );
    });
});

// ==========================================
// FraudCheckUseCases - Daily Limit
// ==========================================

test('FraudCheckUseCases - Daily Limit', async (t) => {

    await t.test('allows verified customer within daily limit', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const checks = fraudCheckUseCases(
            createDBMock({
                getDailyPaymentTotal: async () => 1000,
                getRecentPaymentCount: async () => 0
            })
        );

        const result = await checks.checkPayment(1, 100);

        assert.equal(result.allowed, true);
    });

    await t.test('rejects verified customer exceeding daily limit', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const checks = fraudCheckUseCases(
            createDBMock({
                getDailyPaymentTotal: async () => 29950,
                getRecentPaymentCount: async () => 0
            })
        );

        await assert.rejects(
            checks.checkPayment(1, 100),
            /Daily payment limit exceeded/
        );
    });

    await t.test('uses lower limit for unverified customer', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => ({
                ...createActiveCustomer(),
                verificationLevel: 'UNVERIFIED'
            })
        );

        const checks = fraudCheckUseCases(
            createDBMock({
                getDailyPaymentTotal: async () => 4900,
                getRecentPaymentCount: async () => 0
            })
        );

        await assert.rejects(
            checks.checkPayment(1, 200),
            /Daily payment limit exceeded/
        );
    });
});

// ==========================================
// FraudCheckUseCases - Velocity Check
// ==========================================

test('FraudCheckUseCases - Velocity Check', async (t) => {

    await t.test('allows customer with acceptable payment count', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const checks = fraudCheckUseCases(
            createDBMock({
                getRecentPaymentCount: async () => 5
            })
        );

        const result = await checks.checkPayment(1, 100);

        assert.equal(result.allowed, true);
    });

    await t.test('blocks customer with more than five recent attempts', async (t) => {
        t.mock.method(
            accountsWallet.customer,
            'getCustomer',
            async () => createActiveCustomer()
        );

        const updateMock = t.mock.method(
            accountsWallet.customer,
            'updateCustomerBlockStatus',
            async () => ({})
        );

        const checks = fraudCheckUseCases(
            createDBMock({
                getRecentPaymentCount: async () => 6
            })
        );

        await assert.rejects(
            checks.checkPayment(1, 100),
            /Too many payment attempts/
        );

        assert.equal(updateMock.mock.callCount(), 1);
    });
});

// ==========================================
// PaymentController
// ==========================================

test('PaymentController', async (t) => {
    const useCases = paymentProcessing.payment;

    await t.test('createPayment returns 201', async (t) => {
        const payment = {
            paymentId: 1
        };

        t.mock.method(
            useCases,
            'createPayment',
            async () => payment
        );

        const req = createMockRequest({
            body: createPaymentData()
        });

        const res = createMockResponse();

        await paymentController.createPayment(req, res);

        assert.equal(res.statusCode, 201);
        assert.equal(res.body.data, payment);
    });

    await t.test('createPayment returns 400 on error', async (t) => {
        t.mock.method(
            useCases,
            'createPayment',
            async () => {
                throw new Error('Create failed');
            }
        );

        const res = createMockResponse();

        await paymentController.createPayment(
            createMockRequest(),
            res
        );

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.message, 'Create failed');
    });

    await t.test('getPayment returns 200', async (t) => {
        const payment = {
            paymentId: 1
        };

        t.mock.method(
            useCases,
            'getPayment',
            async () => payment
        );

        const res = createMockResponse();

        await paymentController.getPayment(
            createMockRequest({
                params: {
                    paymentId: '1'
                }
            }),
            res
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.data, payment);
    });

    await t.test('getPayment returns 404 on error', async (t) => {
        t.mock.method(
            useCases,
            'getPayment',
            async () => {
                throw new Error('Payment not found');
            }
        );

        const res = createMockResponse();

        await paymentController.getPayment(
            createMockRequest({
                params: {
                    paymentId: '99'
                }
            }),
            res
        );

        assert.equal(res.statusCode, 404);
    });

    await t.test('getAllPayments returns 200', async (t) => {
        const payments = [
            { paymentId: 1 }
        ];

        t.mock.method(
            useCases,
            'getAllPayments',
            async () => payments
        );

        const res = createMockResponse();

        await paymentController.getAllPayments(
            createMockRequest(),
            res
        );

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.data, payments);
    });

    await t.test('getAllPayments returns 500 on error', async (t) => {
        t.mock.method(
            useCases,
            'getAllPayments',
            async () => {
                throw new Error('Database error');
            }
        );

        const res = createMockResponse();

        await paymentController.getAllPayments(
            createMockRequest(),
            res
        );

        assert.equal(res.statusCode, 500);
    });

    const controllerCases = [
        {
            name: 'getPaymentsByCustomer',
            method: 'getPaymentsByCustomer',
            params: { customerId: '1' },
            query: {},
            result: [{ paymentId: 1 }],
            status: 200
        },
        {
            name: 'getPaymentsByWallet',
            method: 'getPaymentsByWallet',
            params: { walletId: '10' },
            query: {},
            result: [{ paymentId: 1 }],
            status: 200
        },
        {
            name: 'getPaymentsByStatus',
            method: 'getPaymentsByStatus',
            params: { status: 'Completed' },
            query: {},
            result: [{ paymentId: 1 }],
            status: 200
        },
        {
            name: 'getPaymentWithBiller',
            method: 'getPaymentWithBiller',
            params: { paymentId: '1' },
            query: {},
            result: { paymentId: 1 },
            status: 200
        },
        {
            name: 'getPaymentsByBillerAndDate',
            method: 'getPaymentsByBillerAndDate',
            params: { billerId: '5' },
            query: { date: '2026-01-01' },
            result: [{ paymentId: 1 }],
            status: 200
        },
        {
            name: 'transitionPayment',
            method: 'transitionPayment',
            params: { paymentId: '1' },
            query: {},
            body: { action: 'complete' },
            result: {
                paymentId: 1,
                status: 'Completed'
            },
            status: 200
        }
    ];

    for (const item of controllerCases) {
        await t.test(
            `${item.name} returns successful response`,
            async (t) => {
                t.mock.method(
                    useCases,
                    item.name,
                    async () => item.result
                );

                const res = createMockResponse();

                await paymentController[item.method](
                    createMockRequest({
                        params: item.params,
                        query: item.query,
                        body: item.body || {}
                    }),
                    res
                );

                assert.equal(res.statusCode, item.status);
                assert.equal(res.body.data, item.result);
            }
        );
    }

    const errorCases = [
        ['getPaymentsByCustomer', 'getPaymentsByCustomer', 400],
        ['getPaymentsByWallet', 'getPaymentsByWallet', 400],
        ['getPaymentsByStatus', 'getPaymentsByStatus', 400],
        ['getPaymentWithBiller', 'getPaymentWithBiller', 404],
        ['getPaymentsByBillerAndDate', 'getPaymentsByBillerAndDate', 400],
        ['transitionPayment', 'transitionPayment', 400]
    ];

    for (const [name, method, expectedStatus] of errorCases) {
        await t.test(
            `${name} returns error status`,
            async (t) => {
                t.mock.method(
                    useCases,
                    method,
                    async () => {
                        throw new Error('Operation failed');
                    }
                );

                const res = createMockResponse();

                await paymentController[name](
                    createMockRequest({
                        params: {
                            customerId: '1',
                            walletId: '10',
                            status: 'Completed',
                            paymentId: '1',
                            billerId: '5'
                        },
                        query: {
                            date: '2026-01-01'
                        },
                        body: {
                            action: 'complete'
                        }
                    }),
                    res
                );

                assert.equal(res.statusCode, expectedStatus);
                assert.equal(res.body.message, 'Operation failed');
            }
        );
    }
});

// ==========================================
// PaymentRoutes
// ==========================================

test('PaymentRoutes', async (t) => {

    await t.test('exports an Express router', () => {
        assert.ok(paymentRoutes);
        assert.ok(Array.isArray(paymentRoutes.stack));
    });

    await t.test('registers expected routes', () => {
        const routes = paymentRoutes.stack
            .filter((layer) => layer.route)
            .map((layer) => ({
                path: layer.route.path,
                methods: Object.keys(layer.route.methods)
            }));

        const expectedRoutes = [
            { path: '/', method: 'post' },
            { path: '/', method: 'get' },
            { path: '/:paymentId', method: 'get' },
            { path: '/customer/:customerId', method: 'get' },
            { path: '/wallet/:walletId', method: 'get' },
            { path: '/status/:status', method: 'get' },
            { path: '/:paymentId/transition', method: 'patch' }
        ];

        for (const expected of expectedRoutes) {
            assert.ok(
                routes.some(
                    (route) =>
                        route.path === expected.path &&
                        route.methods.includes(expected.method)
                ),
                `Missing route: ${expected.method.toUpperCase()} ${expected.path}`
            );
        }

        assert.equal(
            routes.length,
            expectedRoutes.length
        );
    });

    await t.test('registers correct controller handlers', () => {
        const routes = paymentRoutes.stack.filter(
            (layer) => layer.route
        );

        const expectedHandlers = [
            ['post', '/', 'createPayment'],
            ['get', '/', 'getAllPayments'],
            ['get', '/:paymentId', 'getPayment'],
            ['get', '/customer/:customerId', 'getPaymentsByCustomer'],
            ['get', '/wallet/:walletId', 'getPaymentsByWallet'],
            ['get', '/status/:status', 'getPaymentsByStatus'],
            ['patch', '/:paymentId/transition', 'transitionPayment']
        ];

        for (const [method, path, handlerName] of expectedHandlers) {
            const route = routes.find(
                (layer) =>
                    layer.route.path === path &&
                    layer.route.methods[method]
            );

            assert.ok(
                route,
                `Route not found: ${method} ${path}`
            );

            assert.equal(
                route.route.stack[0].handle,
                paymentController[handlerName]
            );
        }
    });
});
