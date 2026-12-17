
const ledgerUseCases = require('../../business/use-cases/ledgerUseCases');
const ledgerDB = require('../../database/LedgerEntryDB');

// Create Ledger Entry
const createLedgerEntry = async (req, res) => {
    try {
        const entry = await ledgerUseCases.createLedgerEntry(
            req.body,
            ledgerDB
        );

        return res.status(201).json({
            message: 'Ledger entry created successfully',
            data: entry
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Ledger Entry
const getLedgerEntry = async (req, res) => {
    try {
        const entry = await ledgerUseCases.getLedgerEntry(
            Number(req.params.entryId),
            ledgerDB
        );

        return res.status(200).json({
            data: entry
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Get Wallet Ledger Entries
const getWalletLedgerEntries = async (req, res) => {
    try {
        const entries = await ledgerUseCases.getWalletLedgerEntries(
            Number(req.params.walletId),
            ledgerDB
        );

        return res.status(200).json({
            data: entries
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createLedgerEntry,
    getLedgerEntry,
    getWalletLedgerEntries
};
