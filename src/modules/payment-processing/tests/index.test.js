
const test = require('node:test');
const assert = require('node:assert/strict');

const paymentDB = require('../database/PaymentDB');

// Load the original Use Cases module
const useCasesPath = require.resolve(
    '../business/use-cases/paymentUseCases'
);

require(useCasesPath);

// Save original module
const originalUseCasesModule = require.cache[useCasesPath];

// Track calls
const calls = {};

// Expected results
const results = {};

// Methods to mock
const methodNames = [
    'initializeBillerIntegration',
    'createPayment',
    'getPayment',
    'getAllPayments',
    'getPaymentsByCustomer',
    'getPaymentsByWallet',
    'getPaymentsByStatus',
    'getPaymentsByBillerAndDate',
    'transitionPayment',
    'getPaymentWithBiller'
];

// Create fake Use Cases
const fakeUseCases = {};

methodNames.forEach((method) => {
    calls[method] = null;
    results[method] = {
        method,
        success: true
    };

    fakeUseCases[method] = (...args) => {
        calls[method] = args;
        return results[method];
    };
});

// Replace the real Use Cases factory
require.cache[useCasesPath].exports = (db) => {
    assert.equal(db, paymentDB);

    return fakeUseCases;
};

// Reload Index after replacing dependency
const indexPath = require.resolve('../index');
delete require.cache[indexPath];

const paymentModule = require('../index');
const payment = paymentModule.payment;

test('Payment Index Tests', async (t) => {

    await t.test('initializeBillerIntegration forwards service', () => {
        const service = { name: 'Test Biller' };

        const result = payment.initializeBillerIntegration(service);

        assert.deepEqual(calls.initializeBillerIntegration, [service]);
        assert.equal(result, results.initializeBillerIntegration);
    });

    await t.test('createPayment forwards paymentData', () => {
        const paymentData = {
            customerId: 1,
            walletId: 2,
            amount: 100,
            type: 'TOP_UP'
        };

        const result = payment.createPayment(paymentData);

        assert.deepEqual(calls.createPayment, [paymentData]);
        assert.equal(result, results.createPayment);
    });

    await t.test('getPayment forwards paymentId', () => {
        const paymentId = 10;

        const result = payment.getPayment(paymentId);

        assert.deepEqual(calls.getPayment, [paymentId]);
        assert.equal(result, results.getPayment);
    });

    await t.test('getAllPayments forwards correctly', () => {
        const result = payment.getAllPayments();

        assert.deepEqual(calls.getAllPayments, []);
        assert.equal(result, results.getAllPayments);
    });

    await t.test('getPaymentsByCustomer forwards customerId', () => {
        const customerId = 5;

        const result = payment.getPaymentsByCustomer(customerId);

        assert.deepEqual(calls.getPaymentsByCustomer, [customerId]);
        assert.equal(result, results.getPaymentsByCustomer);
    });

    await t.test('getPaymentsByWallet forwards walletId', () => {
        const walletId = 7;

        const result = payment.getPaymentsByWallet(walletId);

        assert.deepEqual(calls.getPaymentsByWallet, [walletId]);
        assert.equal(result, results.getPaymentsByWallet);
    });

    await t.test('getPaymentsByStatus forwards status', () => {
        const status = 'Completed';

        const result = payment.getPaymentsByStatus(status);

        assert.deepEqual(calls.getPaymentsByStatus, [status]);
        assert.equal(result, results.getPaymentsByStatus);
    });

    await t.test('getPaymentsByBillerAndDate forwards arguments', () => {
        const billerId = 3;
        const date = '2026-12-16';

        const result = payment.getPaymentsByBillerAndDate(
            billerId,
            date
        );

        assert.deepEqual(
            calls.getPaymentsByBillerAndDate,
            [billerId, date]
        );

        assert.equal(result, results.getPaymentsByBillerAndDate);
    });

    await t.test('transitionPayment forwards arguments', () => {
        const paymentId = 15;
        const action = 'complete';

        const result = payment.transitionPayment(paymentId, action);

        assert.deepEqual(
            calls.transitionPayment,
            [paymentId, action]
        );

        assert.equal(result, results.transitionPayment);
    });

    await t.test('getPaymentWithBiller forwards paymentId', () => {
        const paymentId = 20;

        const result = payment.getPaymentWithBiller(paymentId);

        assert.deepEqual(
            calls.getPaymentWithBiller,
            [paymentId]
        );

        assert.equal(result, results.getPaymentWithBiller);
    });

    t.after(() => {
        // Restore original module cache
        require.cache[useCasesPath] = originalUseCasesModule;
        delete require.cache[indexPath];
    });
});
