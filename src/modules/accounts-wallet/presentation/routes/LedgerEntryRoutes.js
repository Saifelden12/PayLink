const express = require('express');
const router = express.Router();

const ledgerEntryController = require('../controllers/LedgerEntryController');

router.post('/', ledgerEntryController.createLedgerEntry);
router.get('/wallet/:walletId', ledgerEntryController.getWalletLedgerEntries);
router.get('/:entryId', ledgerEntryController.getLedgerEntry);

module.exports = router;