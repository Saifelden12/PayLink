
const Wallet = require('../classes/Wallet');

// Locks are isolated per database instance and wallet.
const walletLocksByDB = new WeakMap();

const withWalletLock = async (walletId, walletDB, operation) => {
    let walletLocks = walletLocksByDB.get(walletDB);

    if (!walletLocks) {
        walletLocks = new Map();
        walletLocksByDB.set(walletDB, walletLocks);
    }

    const key = String(walletId);

    const previous = walletLocks.get(key) || Promise.resolve();

    let release;

    const current = new Promise(resolve => {
        release = resolve;
    });

    const queued = previous.then(() => current);

    walletLocks.set(key, queued);

    await previous;

    try {
        return await operation();
    } finally {
        release();

        if (walletLocks.get(key) === queued) {
            walletLocks.delete(key);
        }
    }
};


// Create Wallet
const createWallet = async (walletData, walletDB) => {
    const existingWallet = await walletDB.getByUserId(walletData.userId);

    if (existingWallet) {
        throw new Error('User already has a wallet');
    }

    const wallet = new Wallet({
        userId: walletData.userId,
        currency: walletData.currency || 'EGP'
    });

    return await walletDB.create(wallet);
};


// Get Wallet
const getWallet = async (walletId, walletDB) => {
    const wallet = await walletDB.getById(walletId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    return wallet;
};


// Get Wallet Balance
const getWalletBalance = async (walletId, walletDB) => {
    const wallet = await walletDB.getById(walletId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    const entries = await walletDB.getLedgerEntries(walletId);
    const holds = await walletDB.getActiveHolds(walletId);

    let totalBalance = 0;

    entries.forEach(entry => {
        if (entry.type === 'CREDIT') {
            totalBalance += Number(entry.amount);
        }

        if (entry.type === 'DEBIT') {
            totalBalance -= Number(entry.amount);
        }
    });

    let heldBalance = 0;

    holds.forEach(hold => {
        if (hold.status !== 'RELEASED') {
            heldBalance += Number(hold.amount);
        }
    });

    return {
        walletId: wallet.walletId,
        currency: wallet.currency,
        totalBalance,
        heldBalance,
        availableBalance: totalBalance - heldBalance
    };
};


// Top-Up Wallet
const topUpWallet = async (topUpData, walletDB, paymentService) => {
    const wallet = await walletDB.getById(topUpData.walletId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    const amount = Number(topUpData.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Top-up amount must be greater than zero');
    }

    if (!paymentService || typeof paymentService.createPayment !== 'function') {
        throw new Error('Payment service is required');
    }

    const payment = await paymentService.createPayment({
        customerId: topUpData.customerId,
        walletId: wallet.walletId,
        amount,
        type: 'TOP_UP',
        idempotencyKey: topUpData.idempotencyKey
    });

    return payment;
};


// Create Wallet Hold
const createHold = async (holdData, walletDB) => {
    const wallet = await walletDB.getById(holdData.walletId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    const amount = Number(holdData.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Hold amount must be greater than zero');
    }

    return await withWalletLock(
        holdData.walletId,
        walletDB,
        async () => {
            const balance = await getWalletBalance(
                holdData.walletId,
                walletDB
            );

            if (amount > balance.availableBalance) {
                throw new Error('Insufficient available balance');
            }

            const hold = {
                walletId: holdData.walletId,
                paymentId: holdData.paymentId,
                amount,
                status: 'ACTIVE',
                createdAt: new Date(),
                releasedAt: null
            };

            return await walletDB.createHold(hold);
        }
    );
};


// Get Wallet Hold
const getHold = async (holdId, walletDB) => {
    const hold = await walletDB.getHoldById(holdId);

    if (!hold) {
        throw new Error('Wallet hold not found');
    }

    return hold;
};


// Release Wallet Hold
const releaseHold = async (holdId, walletDB) => {
    const hold = await walletDB.getHoldById(holdId);

    if (!hold) {
        throw new Error('Wallet hold not found');
    }

    return await updateHoldStatus(
        holdId,
        'RELEASED',
        walletDB
    );
};


// Update Wallet Hold Status
const updateHoldStatus = async (holdId, status, walletDB) => {
    const hold = await walletDB.getHoldById(holdId);

    if (!hold) {
        throw new Error('Wallet hold not found');
    }

    if (!status || !status.trim()) {
        throw new Error('Hold status is required');
    }

    return await walletDB.updateHoldStatus(holdId, status);
};


// Get Wallet By User ID
const getWalletByUserId = async (userId, walletDB) => {
    const wallet = await walletDB.getByUserId(userId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    return wallet;
};


// Get Hold By Payment ID
const getHoldByPaymentId = async (paymentId, walletDB) => {
    const hold = await walletDB.getHoldByPaymentId(paymentId);

    if (!hold) {
        throw new Error('Wallet hold not found');
    }

    return hold;
};


module.exports = {
    createWallet,
    getWallet,
    getWalletByUserId,
    getWalletBalance,
    topUpWallet,
    createHold,
    getHold,
    getHoldByPaymentId,
    releaseHold,
    updateHoldStatus
};
