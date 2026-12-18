
const LedgerEntry = require('../classes/LedgerEntry');

// Create Ledger Entry
const createLedgerEntry = async (entryData, ledgerDB) => {
    const entry = new LedgerEntry({
        walletId: entryData.walletId,
        paymentId: entryData.paymentId || null,
        amount: Number(entryData.amount),
        type: entryData.type,
        date: entryData.date || new Date()
    });

    return await ledgerDB.create(entry);
};

// Get Ledger Entry
const getLedgerEntry = async (entryId, ledgerDB) => {
    const entry = await ledgerDB.getById(entryId);

    if (!entry) {
        throw new Error('Ledger entry not found');
    }

    return entry;
};

// Get Wallet Ledger Entries
const getWalletLedgerEntries = async (walletId, ledgerDB) => {
    return await ledgerDB.getByWalletId(walletId);
};

module.exports = {
    createLedgerEntry,
    getLedgerEntry,
    getWalletLedgerEntries
};
