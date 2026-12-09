
const refundUseCases = require('../../business/use-cases/refundUseCases');
const refundDB = require('../../database/RefundDB');
const paymentDB = require('../../../payment-processing/database/PaymentDB');
const walletDB = require('../../database/WalletDB');
const ledgerEntryDB = require('../../database/LedgerEntryDB');

// Create Refund
const createRefund = async (req, res) => {
    try {
        await refundUseCases.createRefund(
            req.body,
            refundDB,
            paymentDB
        );

        return res.status(201).json({
            message: 'Refund created successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Complete Refund
const refundComplete = async (req, res) => {
    try {
        await refundUseCases.refundComplete(
            Number(req.params.refundId),
            refundDB,
            paymentDB,
            walletDB,
            ledgerEntryDB
        );

        return res.status(200).json({
            message: 'Refund completed successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Fail Refund
const refundFail = async (req, res) => {
    try {
        await refundUseCases.refundFail(
            Number(req.params.refundId),
            refundDB
        );

        return res.status(200).json({
            message: 'Refund marked as failed successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Refund
const getRefund = async (req, res) => {
    try {
        const refund = await refundUseCases.getRefund(
            Number(req.params.refundId),
            refundDB
        );

        return res.status(200).json({
            data: refund
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Get Refunds by Payment
const getRefundsByPayment = async (req, res) => {
    try {
        const refunds = await refundUseCases.getRefundsByPayment(
            Number(req.params.paymentId),
            refundDB
        );

        return res.status(200).json({
            data: refunds
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Update Refund Employee
const updateRefundEmployee = async (req, res) => {
    try {
        await refundUseCases.updateRefundEmployee(
            Number(req.params.refundId),
            req.body.employeeId,
            refundDB
        );

        return res.status(200).json({
            message: 'Refund employee updated successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createRefund,
    refundComplete,
    refundFail,
    getRefund,
    getRefundsByPayment,
    updateRefundEmployee
};
