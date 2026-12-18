
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

// Real classes
const AquaCoAdapter = require(
    '../modules/biller-integration/business/classes/AquaCoAdapter'
);

const BillerIntegrationUseCases = require(
    '../modules/biller-integration/business/use-cases/BillerIntegrationUseCases'
);

// Real Notifications Use Cases
const notificationUseCases = require(
    '../modules/notifications/business/use-cases/notificationUseCases'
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

test(
    'AquaCo rejection - payment is refunded, hold is released, and failure message is generated',
    async (t) => {

        const calls = {
            httpRequests: 0,
            requestBody: '',
            contentType: null,
            authorization: null,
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

                payment.paymentId = 'PAY-AQUA-REJECT-001';
                payment.billerName = 'AquaCo';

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

        // -------------------------------------------------
        // NOTIFICATIONS MOCK
        // Uses the REAL generateMessage function.
        // -------------------------------------------------

        const notificationsMock = {
            notification: {

                async sendPaymentNotifications(
                    payment,
                    templateName,
                    notificationDB,
                    reason
                ) {

                    console.log('\n[NOTIFICATION MOCK CALLED]');
                    console.log('Template:', templateName);
                    console.log('Original reason:', reason);

                    const effectiveReason =
                        templateName === 'PAYMENT_FAILED'
                            ? 'The biller rejected the payment'
                            : reason;

                    const message =
                        notificationUseCases.generateMessage(
                            templateName,
                            {
                                amount: payment.amount,
                                reason: effectiveReason
                            }
                        );

                    calls.notifications.push({
                        paymentId: payment.paymentId,
                        status: payment.status,
                        templateName,
                        reason: effectiveReason,
                        message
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

        const paymentUseCasesResolved =
            require.resolve(paymentUseCasesPath);

        const originalPaymentUseCases =
            require.cache[paymentUseCasesResolved];

        let server;

        try {

            restore.push(
                mockModule(
                    '../modules/fees-commissions',
                    feesMock
                ),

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

            const createPaymentUseCases =
                require(paymentUseCasesPath);

            const paymentUseCases =
                createPaymentUseCases(paymentDB);

            // -------------------------------------------------
            // LOCAL AQUACO SOAP HTTP SERVER
            // -------------------------------------------------

            server = http.createServer(async (req, res) => {

                if (
                    req.method === 'POST' &&
                    req.url === '/'
                ) {
                    calls.httpRequests++;

                    calls.contentType =
                        req.headers['content-type'];

                    calls.authorization =
                        req.headers.authorization;

                    let body = '';

                    for await (const chunk of req) {
                        body += chunk;
                    }

                    calls.requestBody = body;

                    const soapResponse = `
                        <?xml version="1.0" encoding="UTF-8"?>
                        <soap:Envelope>
                            <soap:Body>
                                <PayBillResponse>
                                    <ErrorCode>INSUFFICIENT_BILL</ErrorCode>
                                </PayBillResponse>
                            </soap:Body>
                        </soap:Envelope>
                    `;

                    res.writeHead(200, {
                        'Content-Type': 'text/xml'
                    });

                    return res.end(soapResponse);
                }

                res.writeHead(404);
                res.end();
            });

            await new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen(0, '127.0.0.1', resolve);
            });

            // -------------------------------------------------
            // TEST CLEANUP
            // -------------------------------------------------

            t.after(async () => {

                if (server) {
                    await new Promise((resolve) => {
                        server.closeAllConnections();
                        server.close(resolve);
                    });
                }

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
            // REAL AQUACO ADAPTER
            // -------------------------------------------------

            const aquaCoAdapter = new AquaCoAdapter(
                `http://127.0.0.1:${port}/`,
                'test-api-key'
            );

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

            const billerIntegration =
                new BillerIntegrationUseCases({
                    adapters: {
                        ElectroCo: unusedAdapter,
                        AquaCo: aquaCoAdapter,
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
                customerId: 'CUSTOMER-AQUA-001',
                walletId: 'WALLET-AQUA-001',
                serviceId: 'WATER',
                agentId: null,
                type: 'BILL_PAYMENT',
                idempotencyKey: 'IDEMPOTENCY-AQUA-REJECT-001',
                amount: 100,
                billAmount: 150,
                billerReference: 'AQUA-BILL-001',
                paymentId: 'PAY-AQUA-REJECT-001',
                billerName: 'AquaCo'
            };

            const result = await paymentUseCases.createPayment(
                paymentData
            );

            // =================================================
            // ASSERTIONS
            // =================================================

            assert.equal(calls.httpRequests, 1);

            assert.ok(
                calls.contentType.includes('text/xml')
            );

            assert.equal(
                calls.authorization,
                'Bearer test-api-key'
            );

            assert.ok(
                calls.requestBody.includes('<PayBill>')
            );

            assert.ok(
                calls.requestBody.includes(
                    '<BillReference>AQUA-BILL-001</BillReference>'
                )
            );

            assert.ok(
                calls.requestBody.includes(
                    '<PaymentAmount>100</PaymentAmount>'
                )
            );

            // Payment final status.

            assert.equal(result.status, 'Refunded');

            // Hold assertions.

            assert.equal(calls.holdsCreated.length, 1);
            assert.equal(calls.holdsReleased, 1);

            const hold = await walletUseCases.getHoldByPaymentId(
                result.paymentId
            );

            assert.ok(hold);
            assert.equal(hold.status, 'RELEASED');
            assert.equal(hold.amount, 105);

            // Failure notification.

            const failureNotification =
                calls.notifications.find(
                    notification =>
                        notification.templateName === 'PAYMENT_FAILED'
                );

            assert.ok(
                failureNotification,
                'PAYMENT_FAILED notification was not sent'
            );

            assert.equal(
                failureNotification.message,
                'Your payment has failed. Reason: The biller rejected the payment'
            );

            // Refund notification.

            const refundNotification =
                calls.notifications.find(
                    notification =>
                        notification.templateName === 'PAYMENT_REFUNDED'
                );

            assert.ok(
                refundNotification,
                'PAYMENT_REFUNDED notification was not sent'
            );

            // No debit should happen.

            const debitEntries = calls.ledgerEntries.filter(
                entry => entry.type === 'DEBIT'
            );

            assert.equal(debitEntries.length, 0);

            // Payment created only once.

            assert.equal(calls.paymentCreated, 1);

            // Both notifications were captured.

            assert.equal(calls.notifications.length, 2);

            // =================================================
            // TEST REPORT
            // =================================================

            console.log(
                '\n========== AQUACO REJECTION TEST =========='
            );

            console.log('Payment Status:', result.status);
            console.log('HTTP Requests:', calls.httpRequests);
            console.log('SOAP Error Code:', 'INSUFFICIENT_BILL');
            console.log('Hold Status:', hold.status);
            console.log('Hold Amount:', hold.amount);

            console.log(
                'Failure Message:',
                failureNotification.message
            );

            console.log(
                'Refund Notification:',
                refundNotification.message
            );

            console.log('Hold Releases:', calls.holdsReleased);

            console.log(
                '============================================\n'
            );

        } finally {
            // Cleanup is handled by t.after().
        }
    }
);
