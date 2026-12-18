
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Force integration tests to use the test database.
process.env.DB_NAME = 'PayLink_Test';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';

// Display database configuration without exposing the password.
console.log('Integration Test DB Config:', {
    DB_HOST: process.env.DB_HOST,
    DB_PORT: process.env.DB_PORT,
    DB_NAME: process.env.DB_NAME,
    DB_USER: process.env.DB_USER,
    DB_PASSWORD_EXISTS: Boolean(process.env.DB_PASSWORD),
    DB_PASSWORD_LENGTH: process.env.DB_PASSWORD?.length
});

// Database connection lifecycle.
const {
    pool,
    connectDB,
    closeDB
} = require('../../config/database');

// Public module interfaces only.
const payments = require('../../modules/payment-processing/index');
const accountsWallet = require('../../modules/accounts-wallet/index');

let customer = null;
let wallet = null;
let payment = null;

test('Payment Database Integration Tests', async () => {
    try {
        await connectDB();

        const createdCustomer =
            await accountsWallet.customer.createCustomer({
                name: 'Integration Test Customer',
                phone: `01${Date.now().toString().slice(-9)}`,
                verificationLevel: 'VERIFIED',
                status: 'Active'
            });

        assert.ok(createdCustomer);
        assert.ok(createdCustomer.customerId);
        assert.ok(createdCustomer.userId);
        customer = createdCustomer;

        const createdWallet =
            await accountsWallet.wallet.createWallet({
                userId: customer.userId,
                currency: 'EGP'
            });

        assert.ok(createdWallet);
        assert.ok(createdWallet.walletId);
        wallet = createdWallet;

        const idempotencyKey = `integration-${crypto.randomUUID()}`;

        const createdPayment =
            await payments.payment.createPayment({
                customerId: customer.customerId,
                walletId: wallet.walletId,
                type: 'TOP_UP',
                amount: 100,
                idempotencyKey
            });

        assert.ok(createdPayment);
        assert.ok(createdPayment.paymentId);
        payment = createdPayment;

        assert.equal(createdPayment.customerId, customer.customerId);
        assert.equal(createdPayment.walletId, wallet.walletId);
        assert.equal(createdPayment.type, 'TOP_UP');
        assert.equal(Number(createdPayment.amount), 100);
        assert.equal(createdPayment.status, 'Initiated');

        const savedPayment =
            await payments.payment.getPayment(payment.paymentId);

        assert.ok(savedPayment);
        assert.equal(savedPayment.paymentId, payment.paymentId);
        assert.equal(savedPayment.customerId, customer.customerId);
        assert.equal(savedPayment.walletId, wallet.walletId);
        assert.equal(savedPayment.type, 'TOP_UP');
        assert.equal(Number(savedPayment.amount), 100);
        assert.equal(savedPayment.status, 'Initiated');

        const duplicatePayment =
            await payments.payment.createPayment({
                customerId: customer.customerId,
                walletId: wallet.walletId,
                type: 'TOP_UP',
                amount: 100,
                idempotencyKey
            });

        assert.equal(
            duplicatePayment.paymentId,
            payment.paymentId,
            'Idempotency created a duplicate payment'
        );

        console.log('Payment Integration Test Passed Successfully');

    } finally {
        try {
            if (pool.connected) {
                const db = await pool;

                if (payment) {
                    await db.request()
                        .input('paymentId', payment.paymentId)
                        .query(`
                            DELETE FROM Payment
                            WHERE paymentId = @paymentId;
                        `);
                }

                if (wallet) {
                    await db.request()
                        .input('walletId', wallet.walletId)
                        .query(`
                            DELETE FROM Wallet
                            WHERE walletId = @walletId;
                        `);
                }

                if (customer) {
                    await db.request()
                        .input('customerId', customer.customerId)
                        .input('userId', customer.userId)
                        .query(`
                            DELETE FROM Customer
                            WHERE customerId = @customerId;

                            DELETE FROM Users
                            WHERE userId = @userId;
                        `);
                }
            }
        } finally {
            await closeDB();
        }
    }
});
