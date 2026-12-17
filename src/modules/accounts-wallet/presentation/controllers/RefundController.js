const refundUseCases = require('../../business/use-cases/refundUseCases');
const refundDB = require('../../database/RefundDB');
const paymentProcessing = require('../../../payment-processing');
const walletDB = require('../../database/WalletDB');
const ledgerEntryDB = require('../../database/LedgerEntryDB');


// Create Refund
const createRefund = async (req, res) => {
    try {
        const refund = await refundUseCases.createRefund(
            req.body,
            refundDB,
            paymentProcessing.payment
        );

        return res.status(201).json({
            message: 'Refund created successfully',
            data: refund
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
        const refund = await refundUseCases.refundComplete(
            Number(req.params.refundId),
            refundDB,
            paymentProcessing.payment,
            walletDB,
            ledgerEntryDB
        );

        return res.status(200).json({
            message: 'Refund completed successfully',
            data: refund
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
        const refund = await refundUseCases.refundFail(
            Number(req.params.refundId),
            refundDB
        );

        return res.status(200).json({
            message: 'Refund marked as failed successfully',
            data: refund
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


// Get Refunds By Payment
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
        const refund = await refundUseCases.updateRefundEmployee(
            Number(req.params.refundId),
            req.body.employeeId,
            refundDB
        );

        return res.status(200).json({
            message: 'Refund employee updated successfully',
            data: refund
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
