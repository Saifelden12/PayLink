
const test = require('node:test');
const assert = require('node:assert/strict');

const walletUseCases = require(
    '../modules/accounts-wallet/business/use-cases/walletUseCases'
);

test('Concurrent payments - only one hold succeeds when balance covers one payment', async () => {

    // Initial wallet balance: 150 EGP
    const wallet = {
        walletId: 'WALLET-001',
        userId: 1,
        currency: 'EGP'
    };

    const ledgerEntries = [
        {
            type: 'CREDIT',
            amount: 150
        }
    ];

    const holds = [];

    let nextHoldId = 1;

    const walletDB = {
        getById: async (walletId) => {
            return walletId === wallet.walletId ? wallet : null;
        },

        getLedgerEntries: async () => {
            return ledgerEntries;
        },

        getActiveHolds: async (walletId) => {
            return holds.filter(
                hold =>
                    hold.walletId === walletId &&
                    hold.status !== 'RELEASED'
            );
        },

        createHold: async (holdData) => {
            // Simulate asynchronous database operation.
            await new Promise(resolve => setImmediate(resolve));

            const hold = {
                ...holdData,
                holdId: nextHoldId++
            };

            holds.push(hold);

            return hold;
        }
    };

    // Two payments, same wallet, same amount.
    const payment1 = {
        walletId: 'WALLET-001',
        paymentId: 'PAYMENT-001',
        amount: 100
    };

    const payment2 = {
        walletId: 'WALLET-001',
        paymentId: 'PAYMENT-002',
        amount: 100
    };

    // Execute both hold requests concurrently.
    const results = await Promise.allSettled([
        walletUseCases.createHold(payment1, walletDB),
        walletUseCases.createHold(payment2, walletDB)
    ]);

    const successful = results.filter(
        result => result.status === 'fulfilled'
    );

    const rejected = results.filter(
        result => result.status === 'rejected'
    );

    // Exactly one hold must succeed.
    assert.equal(successful.length, 1);

    // Exactly one payment must be rejected.
    assert.equal(rejected.length, 1);

    assert.match(
        rejected[0].reason.message,
        /Insufficient available balance/
    );

    // Only one active hold should exist.
    assert.equal(holds.length, 1);
    assert.equal(holds[0].amount, 100);
    assert.equal(holds[0].status, 'ACTIVE');

    // Verify final wallet balance.
    const balance = await walletUseCases.getWalletBalance(
        'WALLET-001',
        walletDB
    );

    assert.equal(balance.totalBalance, 150);
    assert.equal(balance.heldBalance, 100);
    assert.equal(balance.availableBalance, 50);

    assert.ok(balance.availableBalance >= 0);

});
