
const customerUseCases = require('./business/use-cases/customerUseCases');
const agentUseCases = require('./business/use-cases/agentUseCases');
const walletUseCases = require('./business/use-cases/walletUseCases');
const ledgerUseCases = require('./business/use-cases/ledgerUseCases');
const refundUseCases = require('./business/use-cases/refundUseCases');
const adminUseCases = require('./business/use-cases/adminUseCases');
const supportEmployeeUseCases = require('./business/use-cases/supportEmployeeUseCases');

// Database Dependencies
const customerDB = require('./database/CustomerDB');
const agentDB = require('./database/AgentDB');
const walletDB = require('./database/WalletDB');
const ledgerEntryDB = require('./database/LedgerEntryDB');
const refundDB = require('./database/RefundDB');
const adminDB = require('./database/AdminDB');
const supportEmployeeDB = require('./database/SupportEmployeeDB');

// External Module Dependency
let paymentService = null;

module.exports = {

    // Initialize External Payment Service
    initializePaymentService: (service) => {
        if (!service) {
            throw new Error('Payment service is required');
        }

        paymentService = service;
    },

    customer: {
        createCustomer: (customerData) =>
            customerUseCases.createCustomer(customerData, customerDB),

        getCustomer: (customerId) =>
            customerUseCases.getCustomer(customerId, customerDB),

        updateCustomer: (customerId, customerData) =>
            customerUseCases.updateCustomer(customerId, customerData, customerDB),

        getCustomerByUserId: (userId) =>
            customerUseCases.getCustomerByUserId(userId, customerDB),

        updateCustomerBlockStatus: (customerId, status, blockedUntil = null) =>
            customerUseCases.updateCustomerBlockStatus(
                customerId, status, blockedUntil, customerDB
            )
    },

    agent: {
        createAgent: (agentData) =>
            agentUseCases.createAgent(agentData, agentDB),

        getAgent: (agentId) =>
            agentUseCases.getAgent(agentId, agentDB),

        updateAgent: (agentId, agentData) =>
            agentUseCases.updateAgent(agentId, agentData, agentDB)
    },

    wallet: {
        createWallet: (walletData) =>
            walletUseCases.createWallet(walletData, walletDB),

        getWallet: (walletId) =>
            walletUseCases.getWallet(walletId, walletDB),

        getWalletByUserId: (userId) =>
            walletUseCases.getWalletByUserId(userId, walletDB),

        getWalletBalance: (walletId) =>
            walletUseCases.getWalletBalance(walletId, walletDB),

        topUpWallet: (topUpData) => {
            if (!paymentService) {
                throw new Error('Payment service has not been initialized');
            }

            return walletUseCases.topUpWallet(
                topUpData,
                walletDB,
                paymentService
            );
        },

        createHold: (holdData) =>
            walletUseCases.createHold(holdData, walletDB),

        getHold: (holdId) =>
            walletUseCases.getHold(holdId, walletDB),

        releaseHold: (holdId) =>
            walletUseCases.releaseHold(holdId, walletDB),

        updateHoldStatus: (holdId, status) =>
            walletUseCases.updateHoldStatus(holdId, status, walletDB),

        getHoldByPaymentId: (paymentId) =>
            walletUseCases.getHoldByPaymentId(paymentId, walletDB)
    },

    ledger: {
        createLedgerEntry: (entryData) =>
            ledgerUseCases.createLedgerEntry(entryData, ledgerEntryDB),

        getLedgerEntry: (entryId) =>
            ledgerUseCases.getLedgerEntry(entryId, ledgerEntryDB),

        getWalletLedgerEntries: (walletId) =>
            ledgerUseCases.getWalletLedgerEntries(walletId, ledgerEntryDB)
    },

    refund: {
        createRefund: (refundData) => {
            if (!paymentService) {
                throw new Error('Payment service has not been initialized');
            }

            return refundUseCases.createRefund(
                refundData,
                refundDB,
                paymentService
            );
        },

        refundComplete: (refundId) => {
            if (!paymentService) {
                throw new Error('Payment service has not been initialized');
            }

            return refundUseCases.refundComplete(
                refundId,
                refundDB,
                paymentService,
                walletDB,
                ledgerEntryDB
            );
        },

        refundFail: (refundId) =>
            refundUseCases.refundFail(refundId, refundDB),

        updateRefundEmployee: (refundId, employeeId) =>
            refundUseCases.updateRefundEmployee(refundId, employeeId, refundDB),

        getRefund: (refundId) =>
            refundUseCases.getRefund(refundId, refundDB),

        getRefundsByPayment: (paymentId) =>
            refundUseCases.getRefundsByPayment(paymentId, refundDB)
    },

    admin: {
        createAdmin: (adminData) =>
            adminUseCases.createAdmin(adminData, adminDB),

        getAdmin: (adminId) =>
            adminUseCases.getAdmin(adminId, adminDB),

        updateAdmin: (adminId, adminData) =>
            adminUseCases.updateAdmin(adminId, adminData, adminDB)
    },

    supportEmployee: {
        createSupportEmployee: (employeeData) =>
            supportEmployeeUseCases.createSupportEmployee(employeeData, supportEmployeeDB),

        getSupportEmployee: (employeeId) =>
            supportEmployeeUseCases.getSupportEmployee(employeeId, supportEmployeeDB),

        updateSupportEmployee: (employeeId, employeeData) =>
            supportEmployeeUseCases.updateSupportEmployee(
                employeeId,
                employeeData,
                supportEmployeeDB
            )
    }
};
