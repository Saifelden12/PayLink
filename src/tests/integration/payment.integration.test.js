
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Force integration tests to use the test database.
process.env.DB_NAME = 'PayLink_Test';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';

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
        // Connect to PayLink_Test.
        await connectDB();

        // 1. Create a real customer.
        const createdCustomer =
            await accountsWallet.customer.createCustomer({
                name: 'Integration Test Customer',
                phone: `01${Date.now().toString().slice(-9)}`,
                verificationLevel: 'VERIFIED',
                status: 'Active'
            });

        assert.ok(
            createdCustomer,
            'createCustomer did not return a customer'
        );

        assert.ok(
            createdCustomer.customerId,
            'Created customer does not contain customerId'
        );

        assert.ok(
            createdCustomer.userId,
            'Created customer does not contain userId'
        );

        customer = createdCustomer;

        // 2. Create a real wallet.
        const createdWallet =
            await accountsWallet.wallet.createWallet({
                userId: customer.userId,
                currency: 'EGP'
            });

        assert.ok(
            createdWallet,
            'createWallet did not return a wallet'
        );

        assert.ok(
            createdWallet.walletId,
            'Created wallet does not contain walletId'
        );

        wallet = createdWallet;

        // 3. Create a real TOP_UP payment.
        const idempotencyKey = `integration-${crypto.randomUUID()}`;

        const createdPayment =
            await payments.payment.createPayment({
                customerId: customer.customerId,
                walletId: wallet.walletId,
                type: 'TOP_UP',
                amount: 100,
                idempotencyKey
            });

        assert.ok(
            createdPayment,
            'createPayment did not return a payment'
        );

        assert.ok(
            createdPayment.paymentId,
            'Created payment does not contain paymentId'
        );

        payment = createdPayment;

        assert.equal(
            createdPayment.customerId,
            customer.customerId
        );

        assert.equal(
            createdPayment.walletId,
            wallet.walletId
        );

        assert.equal(createdPayment.type, 'TOP_UP');
        assert.equal(Number(createdPayment.amount), 100);
        assert.equal(createdPayment.status, 'Initiated');

        // 4. Read payment through the public interface.
        const savedPayment =
            await payments.payment.getPayment(payment.paymentId);

        assert.ok(savedPayment, 'Payment was not found');

        assert.equal(savedPayment.paymentId, payment.paymentId);
        assert.equal(savedPayment.customerId, customer.customerId);
        assert.equal(savedPayment.walletId, wallet.walletId);
        assert.equal(savedPayment.type, 'TOP_UP');
        assert.equal(Number(savedPayment.amount), 100);
        assert.equal(savedPayment.status, 'Initiated');

        // 5. Verify idempotency.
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

                // Delete payment test data.
                if (payment) {
                    await db.request()
                        .input('paymentId', payment.paymentId)
                        .query(`
                            DELETE FROM Payment
                            WHERE paymentId = @paymentId;
                        `);
                }

                // Delete wallet test data.
                if (wallet) {
                    await db.request()
                        .input('walletId', wallet.walletId)
                        .query(`
                            DELETE FROM Wallet
                            WHERE walletId = @walletId;
                        `);
                }

                // Delete customer and user test data.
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
