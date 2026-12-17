
const { sql, pool } = require('../../../config/database');

// Create Wallet
const create = async (wallet) => {
    const result = await pool.request()
        .input('userId', sql.Int, wallet.userId)
        .input('currency', sql.VarChar(10), wallet.currency)
        .query(`
            INSERT INTO Wallet (
                userId,
                currency
            )
            OUTPUT INSERTED.*
            VALUES (
                @userId,
                @currency
            );
        `);

    return result.recordset[0] || null;
};


// Get Wallet by ID
const getById = async (walletId) => {
    const result = await pool.request()
        .input('walletId', sql.Int, walletId)
        .query(`
            SELECT *
            FROM Wallet
            WHERE walletId = @walletId;
        `);

    return result.recordset[0] || null;
};


// Get Wallet by User ID
const getByUserId = async (userId) => {
    const result = await pool.request()
        .input('userId', sql.Int, userId)
        .query(`
            SELECT *
            FROM Wallet
            WHERE userId = @userId;
        `);

    return result.recordset[0] || null;
};


// Get Wallet Ledger Entries
const getLedgerEntries = async (walletId) => {
    const result = await pool.request()
        .input('walletId', sql.Int, walletId)
        .query(`
            SELECT *
            FROM LedgerEntry
            WHERE walletId = @walletId;
        `);

    return result.recordset;
};


// Get Active Wallet Holds
const getActiveHolds = async (walletId) => {
    const result = await pool.request()
        .input('walletId', sql.Int, walletId)
        .query(`
            SELECT *
            FROM WalletHold
            WHERE walletId = @walletId
            AND status <> 'RELEASED';
        `);

    return result.recordset;
};


// Create Wallet Hold
const createHold = async (hold) => {
    const result = await pool.request()
        .input('walletId', sql.Int, hold.walletId)
        .input('paymentId', sql.Int, hold.paymentId)
        .input('amount', sql.Decimal(18, 2), hold.amount)
        .input('status', sql.VarChar(20), hold.status)
        .input('createdAt', sql.DateTime2, hold.createdAt)
        .input('releasedAt', sql.DateTime2, hold.releasedAt)
        .query(`
            INSERT INTO WalletHold (
                walletId,
                paymentId,
                amount,
                status,
                createdAt,
                releasedAt
            )
            OUTPUT INSERTED.*
            VALUES (
                @walletId,
                @paymentId,
                @amount,
                @status,
                @createdAt,
                @releasedAt
            );
        `);

    return result.recordset[0] || null;
};


// Get Wallet Hold by ID
const getHoldById = async (holdId) => {
    const result = await pool.request()
        .input('holdId', sql.Int, holdId)
        .query(`
            SELECT *
            FROM WalletHold
            WHERE holdId = @holdId;
        `);

    return result.recordset[0] || null;
};


// Update Wallet Hold Status
const updateHoldStatus = async (holdId, status) => {
    const result = await pool.request()
        .input('holdId', sql.Int, holdId)
        .input('status', sql.VarChar(20), status)
        .query(`
            UPDATE WalletHold
            SET
                status = @status,
                releasedAt = CASE
                    WHEN @status = 'RELEASED' THEN GETDATE()
                    ELSE releasedAt
                END
            OUTPUT INSERTED.*
            WHERE holdId = @holdId;
        `);

    return result.recordset[0] || null;
};


// Get Wallet Hold By Payment ID
const getHoldByPaymentId = async (paymentId) => {
    const result = await pool.request()
        .input('paymentId', sql.Int, paymentId)
        .query(`
            SELECT TOP 1 *
            FROM WalletHold
            WHERE paymentId = @paymentId
            ORDER BY holdId DESC;
        `);

    return result.recordset[0] || null;
};


module.exports = {
    create,
    getById,
    getByUserId,
    getLedgerEntries,
    getActiveHolds,
    createHold,
    getHoldById,
    updateHoldStatus,
    getHoldByPaymentId
};
