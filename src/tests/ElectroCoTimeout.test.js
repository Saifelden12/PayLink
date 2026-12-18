
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

// Real classes
const Payment = require('../modules/payment-processing/business/classes/Payment');

const ElectroCoAdapter = require(
    '../modules/biller-integration/business/classes/ElectroCoAdapter'
);

const BillerIntegrationUseCases = require(
    '../modules/biller-integration/business/use-cases/BillerIntegrationUseCases'
);

// =====================================================
// MOCK MODULES
// =====================================================

function mockModule(modulePath, exports) {
    const resolvedPath = require.resolve(modulePath);
    const original = require.cache[resolvedPath];

    require.cache[resolvedPath] = {
        id: resolvedPath,
        filename: resolvedPath,
        loaded: true,
        exports,
        children: [],
        paths: []
    };

    return () => {
        if (original) {
            require.cache[resolvedPath] = original;
        } else {
            delete require.cache[resolvedPath];
        }
    };
}

// =====================================================
// TEST
// =====================================================

test('ElectroCo timeout - payment becomes Unknown, customer is notified, funds stay held', async (t) => {

    const calls = {
        httpRequests: 0,
        notifications: [],
        ledgerEntries: [],
        holdsCreated: [],
        holdsReleased: 0,
        paymentCreated: 0
    };

    const payments = new Map();
    const holds = new Map();

    // -------------------------------------------------
    // DATABASE MOCK
    // -------------------------------------------------

    const paymentDB = {

        async getByIdempotencyKey(key) {
            for (const payment of payments.values()) {
                if (payment.idempotencyKey === key) {
                    return payment;
                }
            }

            return null;
        },

        async create(payment) {
            calls.paymentCreated++;

            payment.paymentId = 'PAY-TIMEOUT-001';
            payment.billerName = 'ElectroCo';

            payments.set(payment.paymentId, payment);

            return payment;
        },

        async getById(paymentId) {
            return payments.get(paymentId) || null;
        },

        async getPaymentWithBiller(paymentId) {
            return payments.get(paymentId) || null;
        },

        async updateStatus(paymentId, status) {
            const payment = payments.get(paymentId);

            if (!payment) {
                throw new Error('Payment not found');
            }

            payment.setStateByStatus(status);

            return payment;
        }
    };

    // -------------------------------------------------
    // WALLET MOCK
    // -------------------------------------------------

    const walletUseCases = {

        async getWalletBalance() {
            return 1000;
        },

        async createHold(data) {
            const hold = {
                holdId: `HOLD-${data.paymentId}`,
                paymentId: data.paymentId,
                walletId: data.walletId,
                amount: data.amount,
                status: 'ACTIVE'
            };

            holds.set(data.paymentId, hold);
            calls.holdsCreated.push(hold);

            return hold;
        },

        async getHoldByPaymentId(paymentId) {
            return holds.get(paymentId) || null;
        },

        async releaseHold(holdId) {
            calls.holdsReleased++;

            for (const hold of holds.values()) {
                if (hold.holdId === holdId) {
                    hold.status = 'RELEASED';
                }
            }
        }
    };

    // -------------------------------------------------
    // LEDGER MOCK
    // -------------------------------------------------

    const ledgerUseCases = {
        async createLedgerEntry(entry) {
            calls.ledgerEntries.push(entry);
            return entry;
        }
    };

    // -------------------------------------------------
    // OTHER DEPENDENCIES
    // -------------------------------------------------

    const feesMock = {
        fee: {
            async calculateFee() {
                return 5;
            }
        },
        commission: {
            calculateCommission() {
                return 0;
            }
        }
    };

    const accountsWalletMock = {
        wallet: walletUseCases,
        ledger: ledgerUseCases,
        agent: {
            async getAgent() {
                return null;
            }
        }
    };

    const notificationsMock = {
        notification: {
            async sendPaymentNotifications(payment, templateName) {
                calls.notifications.push({
                    paymentId: payment.paymentId,
                    status: payment.status,
                    templateName
                });

                return [{
                    status: 'fulfilled',
                    value: {
                        status: 'SUCCESS'
                    }
                }];
            }
        }
    };

    const fraudCheckMock = () => ({
        async checkPayment() {
            return {
                allowed: true
            };
        }
    });

    // -------------------------------------------------
    // INJECT MOCK DEPENDENCIES
    // -------------------------------------------------

    const restore = [];

    const paymentUseCasesPath =
        '../modules/payment-processing/business/use-cases/paymentUseCases';

    const paymentUseCasesResolved = require.resolve(paymentUseCasesPath);

    const originalPaymentUseCases = require.cache[paymentUseCasesResolved];

    try {
        restore.push(
            mockModule('../modules/fees-commissions', feesMock),

            mockModule(
                '../modules/accounts-wallet/index.js',
                accountsWalletMock
            ),

            mockModule(
                '../modules/notifications',
                notificationsMock
            ),

            mockModule(
                '../modules/payment-processing/business/use-cases/fraudCheckUseCases',
                fraudCheckMock
            )
        );

        delete require.cache[paymentUseCasesResolved];

        const createPaymentUseCases = require(paymentUseCasesPath);

        const paymentUseCases = createPaymentUseCases(paymentDB);

        // -------------------------------------------------
        // LOCAL ELECTROCO HTTP SERVER
        // -------------------------------------------------

        const server = http.createServer((req, res) => {
            if (
                req.method === 'POST' &&
                req.url === '/payments'
            ) {
                calls.httpRequests++;

                // Simulate ElectroCo receiving the request
                // but never responding.
                // The real adapter must detect the timeout.
                return;
            }

            res.writeHead(404);
            res.end();
        });

        await new Promise((resolve) => {
            server.listen(0, '127.0.0.1', resolve);
        });

        t.after(async () => {
            await new Promise((resolve) => {
                server.closeAllConnections();
                server.close(resolve);
            });

            if (originalPaymentUseCases) {
                require.cache[paymentUseCasesResolved] =
                    originalPaymentUseCases;
            } else {
                delete require.cache[paymentUseCasesResolved];
            }

            for (const restoreModule of restore.reverse()) {
                restoreModule();
            }
        });

        const port = server.address().port;

        // -------------------------------------------------
        // REAL ELECTROCO ADAPTER
        // -------------------------------------------------

        const electroCoAdapter = new ElectroCoAdapter(
            `http://127.0.0.1:${port}`,
            'test-api-key'
        );

        // Other billers are not involved in this test.
        const unusedAdapter = {
            async inquireBill() {
                throw new Error('Unexpected adapter call');
            },
            async sendPayment() {
                throw new Error('Unexpected adapter call');
            }
        };

        // -------------------------------------------------
        // REAL BILLER INTEGRATION
        // -------------------------------------------------

        const billerIntegration = new BillerIntegrationUseCases({
            adapters: {
                ElectroCo: electroCoAdapter,
                AquaCo: unusedAdapter,
                TopUpNet: unusedAdapter,
                NetCo: unusedAdapter
            },
            paymentUseCases
        });

        paymentUseCases.initializeBillerIntegration(
            billerIntegration
        );

        // -------------------------------------------------
        // CREATE PAYMENT
        // -------------------------------------------------

        const paymentData = {
            customerId: 'CUSTOMER-001',
            walletId: 'WALLET-001',
            serviceId: 'ELECTRICITY',
            type: 'BILL_PAYMENT',
            idempotencyKey: 'IDEMPOTENCY-TIMEOUT-001',
            amount: 100,
            meterNumber: '123456789',
            billerName: 'ElectroCo'
        };

        const startedAt = Date.now();

        const result = await paymentUseCases.createPayment(
            paymentData
        );

        const elapsed = Date.now() - startedAt;

        // =================================================
        // ASSERTIONS
        // =================================================

        // 1. Real HTTP request was sent
        assert.equal(calls.httpRequests, 1);

        // 2. Payment becomes Unknown
        assert.equal(result.status, 'Unknown');

        // 3. Customer receives processing notification
        assert.equal(calls.notifications.length, 1);

        assert.equal(
            calls.notifications[0].templateName,
            'PAYMENT_PROCESSING'
        );

        assert.equal(
            calls.notifications[0].status,
            'Unknown'
        );

        // 4. Money remains held
        const activeHold = await walletUseCases.getHoldByPaymentId(
            result.paymentId
        );

        assert.ok(activeHold);

        assert.equal(activeHold.status, 'ACTIVE');
        assert.equal(activeHold.amount, 105);

        // 5. No final debit
        const debitEntries = calls.ledgerEntries.filter(
            entry => entry.type === 'DEBIT'
        );

        assert.equal(debitEntries.length, 0);

        // 6. No refund
        const refundEntries = calls.ledgerEntries.filter(
            entry => entry.type === 'REFUND'
        );

        assert.equal(refundEntries.length, 0);

        // 7. Hold was not released
        assert.equal(calls.holdsReleased, 0);

        // 8. Exactly one hold was created
        assert.equal(calls.holdsCreated.length, 1);

        // 9. Payment was created once
        assert.equal(calls.paymentCreated, 1);

        // 10. Actual timeout occurred after approximately 12 seconds
        assert.ok(
            elapsed >= 11000,
            `Expected timeout around 12 seconds, got ${elapsed}ms`
        );

        assert.ok(
            elapsed < 15000,
            `Timeout took too long: ${elapsed}ms`
        );

        console.log('\n========== ELECTROCO TIMEOUT TEST ==========');
        console.log('Payment Status:', result.status);
        console.log('Notification:', calls.notifications[0].templateName);
        console.log('Hold Status:', activeHold.status);
        console.log('Hold Amount:', activeHold.amount);
        console.log('HTTP Requests:', calls.httpRequests);
        console.log('Elapsed:', `${elapsed}ms`);
        console.log('============================================\n');
    } finally {
        // Restore modules if setup fails before test cleanup.
        // Normal cleanup is handled by t.after().
    }
});
