
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const api = require('../index');

// Use Cases
const customerUseCases = require('../business/use-cases/customerUseCases');
const agentUseCases = require('../business/use-cases/agentUseCases');
const walletUseCases = require('../business/use-cases/walletUseCases');
const ledgerUseCases = require('../business/use-cases/ledgerUseCases');
const refundUseCases = require('../business/use-cases/refundUseCases');
const adminUseCases = require('../business/use-cases/adminUseCases');
const supportEmployeeUseCases = require('../business/use-cases/supportEmployeeUseCases');

// Database Dependencies
const customerDB = require('../database/CustomerDB');
const agentDB = require('../database/AgentDB');
const walletDB = require('../database/WalletDB');
const ledgerEntryDB = require('../database/LedgerEntryDB');
const refundDB = require('../database/RefundDB');
const adminDB = require('../database/AdminDB');
const supportEmployeeDB = require('../database/SupportEmployeeDB');

const paymentService = {
    createPayment: async () => ({ paymentId: 1 }),
    completePayment: async () => ({ success: true })
};

const expectForwarding = async (
    target,
    method,
    invoke,
    expectedArgs
) => {
    const expectedResult = { success: true, id: 100 };

    const methodMock = mock.method(
        target,
        method,
        async (...actualArgs) => {
            assert.deepEqual(actualArgs, expectedArgs);
            return expectedResult;
        }
    );

    try {
        const result = await invoke();

        assert.equal(result, expectedResult);
        assert.equal(methodMock.mock.callCount(), 1);
    } finally {
        methodMock.mock.restore();
    }
};

describe('Accounts Wallet Index Tests', () => {

    // ==========================================
    // Payment Service Initialization
    // ==========================================

    describe('Payment Service Initialization', () => {

        it('should reject missing payment service', () => {
            assert.throws(
                () => api.initializePaymentService(null),
                /Payment service is required/
            );
        });

        it('should reject undefined payment service', () => {
            assert.throws(
                () => api.initializePaymentService(undefined),
                /Payment service is required/
            );
        });

        it('should reject topUpWallet before initialization', async () => {
            await assert.rejects(
                async () => api.wallet.topUpWallet({ amount: 100 }),
                /Payment service has not been initialized/
            );
        });

        it('should reject createRefund before initialization', async () => {
            await assert.rejects(
                async () => api.refund.createRefund({}),
                /Payment service has not been initialized/
            );
        });

        it('should reject refundComplete before initialization', async () => {
            await assert.rejects(
                async () => api.refund.refundComplete(1),
                /Payment service has not been initialized/
            );
        });

        it('should initialize payment service successfully', () => {
            assert.doesNotThrow(() => {
                api.initializePaymentService(paymentService);
            });
        });
    });

    // ==========================================
    // Customer
    // ==========================================

    describe('Customer API', () => {

        const data = { name: 'Ahmed', phone: '01000000000' };

        it('should forward createCustomer correctly', async () => {
            await expectForwarding(
                customerUseCases,
                'createCustomer',
                () => api.customer.createCustomer(data),
                [data, customerDB]
            );
        });

        it('should forward getCustomer correctly', async () => {
            await expectForwarding(
                customerUseCases,
                'getCustomer',
                () => api.customer.getCustomer(1),
                [1, customerDB]
            );
        });

        it('should forward updateCustomer correctly', async () => {
            await expectForwarding(
                customerUseCases,
                'updateCustomer',
                () => api.customer.updateCustomer(1, data),
                [1, data, customerDB]
            );
        });

        it('should forward getCustomerByUserId correctly', async () => {
            await expectForwarding(
                customerUseCases,
                'getCustomerByUserId',
                () => api.customer.getCustomerByUserId(10),
                [10, customerDB]
            );
        });

        it('should forward updateCustomerBlockStatus correctly', async () => {
            const date = new Date();

            await expectForwarding(
                customerUseCases,
                'updateCustomerBlockStatus',
                () => api.customer.updateCustomerBlockStatus(1, 'BLOCKED', date),
                [1, 'BLOCKED', date, customerDB]
            );
        });

        it('should use null as default blockedUntil', async () => {
            await expectForwarding(
                customerUseCases,
                'updateCustomerBlockStatus',
                () => api.customer.updateCustomerBlockStatus(1, 'ACTIVE'),
                [1, 'ACTIVE', null, customerDB]
            );
        });
    });

    // ==========================================
    // Agent
    // ==========================================

    describe('Agent API', () => {

        const data = { name: 'Agent Ahmed' };

        it('should forward createAgent correctly', async () => {
            await expectForwarding(
                agentUseCases,
                'createAgent',
                () => api.agent.createAgent(data),
                [data, agentDB]
            );
        });

        it('should forward getAgent correctly', async () => {
            await expectForwarding(
                agentUseCases,
                'getAgent',
                () => api.agent.getAgent(1),
                [1, agentDB]
            );
        });

        it('should forward updateAgent correctly', async () => {
            await expectForwarding(
                agentUseCases,
                'updateAgent',
                () => api.agent.updateAgent(1, data),
                [1, data, agentDB]
            );
        });
    });

    // ==========================================
    // Wallet
    // ==========================================

    describe('Wallet API', () => {

        const data = { userId: 1, currency: 'EGP' };

        it('should forward createWallet correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'createWallet',
                () => api.wallet.createWallet(data),
                [data, walletDB]
            );
        });

        it('should forward getWallet correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'getWallet',
                () => api.wallet.getWallet(1),
                [1, walletDB]
            );
        });

        it('should forward getWalletByUserId correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'getWalletByUserId',
                () => api.wallet.getWalletByUserId(10),
                [10, walletDB]
            );
        });

        it('should forward getWalletBalance correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'getWalletBalance',
                () => api.wallet.getWalletBalance(1),
                [1, walletDB]
            );
        });

        it('should forward topUpWallet with payment service', async () => {
            const topUpData = { walletId: 1, amount: 100 };

            await expectForwarding(
                walletUseCases,
                'topUpWallet',
                () => api.wallet.topUpWallet(topUpData),
                [topUpData, walletDB, paymentService]
            );
        });

        it('should forward createHold correctly', async () => {
            const holdData = { walletId: 1, amount: 50 };

            await expectForwarding(
                walletUseCases,
                'createHold',
                () => api.wallet.createHold(holdData),
                [holdData, walletDB]
            );
        });

        it('should forward getHold correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'getHold',
                () => api.wallet.getHold(1),
                [1, walletDB]
            );
        });

        it('should forward releaseHold correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'releaseHold',
                () => api.wallet.releaseHold(1),
                [1, walletDB]
            );
        });

        it('should forward updateHoldStatus correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'updateHoldStatus',
                () => api.wallet.updateHoldStatus(1, 'RELEASED'),
                [1, 'RELEASED', walletDB]
            );
        });

        it('should forward getHoldByPaymentId correctly', async () => {
            await expectForwarding(
                walletUseCases,
                'getHoldByPaymentId',
                () => api.wallet.getHoldByPaymentId(20),
                [20, walletDB]
            );
        });
    });

    // ==========================================
    // Ledger
    // ==========================================

    describe('Ledger API', () => {

        const data = { walletId: 1, amount: 100, type: 'CREDIT' };

        it('should forward createLedgerEntry correctly', async () => {
            await expectForwarding(
                ledgerUseCases,
                'createLedgerEntry',
                () => api.ledger.createLedgerEntry(data),
                [data, ledgerEntryDB]
            );
        });

        it('should forward getLedgerEntry correctly', async () => {
            await expectForwarding(
                ledgerUseCases,
                'getLedgerEntry',
                () => api.ledger.getLedgerEntry(1),
                [1, ledgerEntryDB]
            );
        });

        it('should forward getWalletLedgerEntries correctly', async () => {
            await expectForwarding(
                ledgerUseCases,
                'getWalletLedgerEntries',
                () => api.ledger.getWalletLedgerEntries(1),
                [1, ledgerEntryDB]
            );
        });
    });

    // ==========================================
    // Refund
    // ==========================================

    describe('Refund API', () => {

        const data = { paymentId: 1, amount: 100 };

        it('should forward createRefund with payment service', async () => {
            await expectForwarding(
                refundUseCases,
                'createRefund',
                () => api.refund.createRefund(data),
                [data, refundDB, paymentService]
            );
        });

        it('should forward refundComplete with all dependencies', async () => {
            await expectForwarding(
                refundUseCases,
                'refundComplete',
                () => api.refund.refundComplete(1),
                [
                    1,
                    refundDB,
                    paymentService,
                    walletDB,
                    ledgerEntryDB
                ]
            );
        });

        it('should forward refundFail correctly', async () => {
            await expectForwarding(
                refundUseCases,
                'refundFail',
                () => api.refund.refundFail(1),
                [1, refundDB]
            );
        });

        it('should forward updateRefundEmployee correctly', async () => {
            await expectForwarding(
                refundUseCases,
                'updateRefundEmployee',
                () => api.refund.updateRefundEmployee(1, 5),
                [1, 5, refundDB]
            );
        });

        it('should forward getRefund correctly', async () => {
            await expectForwarding(
                refundUseCases,
                'getRefund',
                () => api.refund.getRefund(1),
                [1, refundDB]
            );
        });

        it('should forward getRefundsByPayment correctly', async () => {
            await expectForwarding(
                refundUseCases,
                'getRefundsByPayment',
                () => api.refund.getRefundsByPayment(10),
                [10, refundDB]
            );
        });
    });

    // ==========================================
    // Admin
    // ==========================================

    describe('Admin API', () => {

        const data = { name: 'Admin Ahmed' };

        it('should forward createAdmin correctly', async () => {
            await expectForwarding(
                adminUseCases,
                'createAdmin',
                () => api.admin.createAdmin(data),
                [data, adminDB]
            );
        });

        it('should forward getAdmin correctly', async () => {
            await expectForwarding(
                adminUseCases,
                'getAdmin',
                () => api.admin.getAdmin(1),
                [1, adminDB]
            );
        });

        it('should forward updateAdmin correctly', async () => {
            await expectForwarding(
                adminUseCases,
                'updateAdmin',
                () => api.admin.updateAdmin(1, data),
                [1, data, adminDB]
            );
        });
    });

    // ==========================================
    // Support Employee
    // ==========================================

    describe('Support Employee API', () => {

        const data = { name: 'Support Ahmed' };

        it('should forward createSupportEmployee correctly', async () => {
            await expectForwarding(
                supportEmployeeUseCases,
                'createSupportEmployee',
                () => api.supportEmployee.createSupportEmployee(data),
                [data, supportEmployeeDB]
            );
        });

        it('should forward getSupportEmployee correctly', async () => {
            await expectForwarding(
                supportEmployeeUseCases,
                'getSupportEmployee',
                () => api.supportEmployee.getSupportEmployee(1),
                [1, supportEmployeeDB]
            );
        });

        it('should forward updateSupportEmployee correctly', async () => {
            await expectForwarding(
                supportEmployeeUseCases,
                'updateSupportEmployee',
                () => api.supportEmployee.updateSupportEmployee(1, data),
                [1, data, supportEmployeeDB]
            );
        });
    });
});
