
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// =====================================================
// MOCK PAYMENT CLASS
// =====================================================

class MockPayment {
    constructor(data) {
        Object.assign(this, data);
        this.status = data.status || 'Initiated';
    }

    holdFunds() {
        this.status = 'FundsHeld';
        return this;
    }
}

// =====================================================
// MOCK FACTORY
// =====================================================

function createMocks() {
    const calls = {
        idempotencyLookup: 0,
        paymentCreation: 0,
        feeCalculation: 0,
        fraudCheck: 0,
        walletHold: 0,
        billerSend: 0
    };

    const payments = new Map();

    const paymentDB = {
        async getByIdempotencyKey(key) {
            calls.idempotencyLookup++;

            for (const payment of payments.values()) {
                if (payment.idempotencyKey === key) {
                    return payment;
                }
            }

            return null;
        },

        async create(payment) {
            calls.paymentCreation++;

            const createdPayment = {
                ...payment,
                paymentId: 'payment-1',
                status: 'Initiated'
            };

            payments.set(createdPayment.paymentId, createdPayment);

            return createdPayment;
        },

        async getById(paymentId) {
            return payments.get(paymentId) || null;
        },

        async updateStatus(paymentId, status) {
            const payment = payments.get(paymentId);

            if (!payment) {
                return null;
            }

            payment.status = status;

            return payment;
        }
    };

    const feesMock = {
        fee: {
            async calculateFee() {
                calls.feeCalculation++;
                return 5;
            }
        }
    };

    const accountsWalletMock = {
        wallet: {
            async getWalletBalance() {
                return 1000;
            },

            async createHold() {
                calls.walletHold++;
                return {
                    holdId: 'hold-1',
                    status: 'HELD'
                };
            },

            async getHoldByPaymentId() {
                return {
                    holdId: 'hold-1',
                    status: 'HELD'
                };
            },

            async releaseHold() {
                return true;
            }
        },

        ledger: {
            async createLedgerEntry() {
                return true;
            }
        },

        agent: {
            async getAgent() {
                return null;
            }
        }
    };

    const fraudCheckMock = {
        async checkPayment() {
            calls.fraudCheck++;

            return {
                allowed: true
            };
        }
    };

    const notificationsMock = {
        async sendPaymentNotifications() {
            return [];
        }
    };

    const billerIntegrationMock = {
        async sendPayment() {
            calls.billerSend++;
            return true;
        }
    };

    return {
        calls,
        payments,
        paymentDB,
        feesMock,
        accountsWalletMock,
        fraudCheckMock,
        notificationsMock,
        billerIntegrationMock
    };
}

// =====================================================
// LOAD PAYMENT USE CASES WITH MOCKS
// =====================================================

function loadPaymentUseCases(mocks) {
    const projectRoot = path.resolve(__dirname, '..');

    const dependencies = {
        '../../../fees-commissions': mocks.feesMock,
        '../../../accounts-wallet/index.js': mocks.accountsWalletMock,
        './fraudCheckUseCases': () => mocks.fraudCheckMock,
        '../../../notifications': mocks.notificationsMock
    };

    const originalCache = new Map();

    for (const [dependency, mock] of Object.entries(dependencies)) {
        const dependencyPath = require.resolve(
            path.join(
                projectRoot,
                'modules',
                'payment-processing',
                'business',
                'use-cases',
                dependency
            )
        );

        originalCache.set(
            dependencyPath,
            require.cache[dependencyPath]
        );

        require.cache[dependencyPath] = {
            id: dependencyPath,
            filename: dependencyPath,
            loaded: true,
            exports: mock
        };
    }

    const useCasesPath = require.resolve(
        '../modules/payment-processing/business/use-cases/paymentUseCases'
    );

    originalCache.set(
        useCasesPath,
        require.cache[useCasesPath]
    );

    delete require.cache[useCasesPath];

    let paymentUseCasesFactory;

    try {
        paymentUseCasesFactory = require(useCasesPath);
    } finally {
        for (const [modulePath, originalModule] of originalCache) {
            if (originalModule) {
                require.cache[modulePath] = originalModule;
            } else {
                delete require.cache[modulePath];
            }
        }
    }

    return paymentUseCasesFactory;
}

// =====================================================
// PAYMENT DATA
// =====================================================

function createPaymentData() {
    return {
        idempotencyKey: 'unique-payment-request-123',
        customerId: 'customer-1',
        walletId: 'wallet-1',
        serviceId: 'service-1',
        amount: 100,
        type: 'BILL_PAYMENT',
        agentId: null
    };
}

// =====================================================
// IDEMPOTENCY TEST
// =====================================================

test('Idempotency - duplicate payment request returns the existing payment without creating another payment', async () => {
    const mocks = createMocks();

    // Load the factory function
    const paymentUseCasesFactory = loadPaymentUseCases(mocks);

    // Create the actual use cases using the mocked database
    const paymentUseCases = paymentUseCasesFactory(
        mocks.paymentDB
    );

    // Initialize Biller Integration
    paymentUseCases.initializeBillerIntegration(
        mocks.billerIntegrationMock
    );

    const paymentData = createPaymentData();

    // First request
    const firstResult = await paymentUseCases.createPayment(
        paymentData
    );

    // Second request with the same idempotency key
    const secondResult = await paymentUseCases.createPayment(
        paymentData
    );

    // Both requests should return the same payment
    assert.deepStrictEqual(secondResult, firstResult);

    // Only one payment should be created
    assert.equal(mocks.calls.paymentCreation, 1);

    // Idempotency lookup should happen for both requests
    assert.equal(mocks.calls.idempotencyLookup, 2);

    // Fee should be calculated only once
    assert.equal(mocks.calls.feeCalculation, 1);

    // Fraud check should happen only once
    assert.equal(mocks.calls.fraudCheck, 1);

    // Wallet hold should happen only once
    assert.equal(mocks.calls.walletHold, 1);

    // Biller should receive the payment only once
    assert.equal(mocks.calls.billerSend, 1);

    // Database should contain only one payment
    assert.equal(mocks.payments.size, 1);
});
