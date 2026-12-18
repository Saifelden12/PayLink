
const { sql, pool } = require('../../../config/database');

// Create Ledger Entry
const create = async (entry) => {
    const result = await pool.request()
        .input('walletId', sql.Int, entry.walletId)
        .input('paymentId', sql.Int, entry.paymentId)
        .input('amount', sql.Decimal(18, 2), entry.amount)
        .input('type', sql.VarChar(30), entry.type)
        .input('date', sql.DateTime2, entry.date)
        .query(`
            INSERT INTO LedgerEntry (
                walletId,
                paymentId,
                amount,
                type,
                date
            )
            OUTPUT INSERTED.*
            VALUES (
                @walletId,
                @paymentId,
                @amount,
                @type,
                @date
            );
        `);

    return result.recordset[0] || null;
};


// Get Ledger Entry by ID
const getById = async (entryId) => {
    const result = await pool.request()
        .input('entryId', sql.Int, entryId)
        .query(`
            SELECT *
            FROM LedgerEntry
            WHERE entryId = @entryId;
        `);

    return result.recordset[0] || null;
};


// Get Ledger Entries by Wallet ID
const getByWalletId = async (walletId) => {
    const result = await pool.request()
        .input('walletId', sql.Int, walletId)
        .query(`
            SELECT *
            FROM LedgerEntry
            WHERE walletId = @walletId
            ORDER BY date DESC, entryId DESC;
        `);

    return result.recordset;
};


module.exports = {
    create,
    getById,
    getByWalletId
};
