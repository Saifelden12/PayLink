
const express = require('express');
const router = express.Router();

const walletController = require('../controllers/WalletController');

// Create Wallet
router.post('/', walletController.createWallet);

// Top-Up Wallet
router.post('/top-up', walletController.topUpWallet);

// Create Wallet Hold
router.post('/holds', walletController.createHold);

// Get Wallet Hold
router.get('/holds/:holdId', walletController.getHold);

// Release Wallet Hold
router.patch('/holds/:holdId/release', walletController.releaseHold);

// Update Wallet Hold Status
router.patch('/holds/:holdId/status', walletController.updateHoldStatus);

// Get Wallet Balance
router.get('/:walletId/balance', walletController.getWalletBalance);

// Get Wallet
router.get('/:walletId', walletController.getWallet);

module.exports = router;
