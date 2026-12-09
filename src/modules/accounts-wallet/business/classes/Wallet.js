
class Wallet {
    constructor({
        walletId = null,
        userId,
        currency = 'EGP'
    }) {
        if (!userId || userId <= 0) {
            throw new Error('Valid userId is required');
        }

        if (!currency || !currency.trim()) {
            throw new Error('Currency is required');
        }

        this.walletId = walletId;
        this.userId = userId;
        this.currency = currency;
    }
}

module.exports = Wallet;
