
class LedgerEntry {
    constructor({
        entryId = null,
        walletId,
        paymentId = null,
        amount,
        type,
        date = new Date()
    }) {
        if (!walletId || walletId <= 0) {
            throw new Error('Valid walletId is required');
        }

        if (typeof amount !== 'number' || amount <= 0) {
            throw new Error('Amount must be greater than zero');
        }

        if (!type || !type.trim()) {
            throw new Error('Entry type is required');
        }

        this.entryId = entryId;
        this.walletId = walletId;
        this.paymentId = paymentId;
        this.amount = amount;
        this.type = type;
        this.date = date;
    }
}

module.exports = LedgerEntry;
