
const walletUseCases = require('../../business/use-cases/walletUseCases');
const walletDB = require('../../database/WalletDB');
const paymentProcessing = require('../../../payment-processing');

// Create Wallet
const createWallet = async (req, res) => {
    try {
        const wallet = await walletUseCases.createWallet(
            req.body,
            walletDB
        );

        return res.status(201).json({
            message: 'Wallet created successfully',
            data: wallet
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Top-Up Wallet
const topUpWallet = async (req, res) => {
    try {
        const payment = await walletUseCases.topUpWallet(
            req.body,
            walletDB,
            paymentProcessing.payment
        );

        return res.status(201).json({
            message: 'Top-up payment created successfully',
            data: payment
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Wallet
const getWallet = async (req, res) => {
    try {
        const wallet = await walletUseCases.getWallet(
            Number(req.params.walletId),
            walletDB
        );

        return res.status(200).json({
            data: wallet
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Get Wallet Balance
const getWalletBalance = async (req, res) => {
    try {
        const balance = await walletUseCases.getWalletBalance(
            Number(req.params.walletId),
            walletDB
        );

        return res.status(200).json({
            data: balance
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Create Wallet Hold
const createHold = async (req, res) => {
    try {
        const hold = await walletUseCases.createHold(
            req.body,
            walletDB
        );

        return res.status(201).json({
            message: 'Wallet hold created successfully',
            data: hold
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Wallet Hold
const getHold = async (req, res) => {
    try {
        const hold = await walletUseCases.getHold(
            Number(req.params.holdId),
            walletDB
        );

        return res.status(200).json({
            data: hold
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Release Wallet Hold
const releaseHold = async (req, res) => {
    try {
        const hold = await walletUseCases.releaseHold(
            Number(req.params.holdId),
            walletDB
        );

        return res.status(200).json({
            message: 'Wallet hold released successfully',
            data: hold
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Update Wallet Hold Status
const updateHoldStatus = async (req, res) => {
    try {
        const hold = await walletUseCases.updateHoldStatus(
            Number(req.params.holdId),
            req.body.status,
            walletDB
        );

        return res.status(200).json({
            message: 'Wallet hold status updated successfully',
            data: hold
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createWallet,
    topUpWallet,
    getWallet,
    getWalletBalance,
    createHold,
    getHold,
    releaseHold,
    updateHoldStatus
};
