
const { sql, pool } = require('../../../config/database');

// Create Reconciliation Item
const create = async (item, transaction = null) => {

    const db = transaction
        ? null
        : await pool;

    const request = transaction
        ? transaction.request()
        : db.request();

    const result = await request
        .input('reconciliationId', sql.Int, item.reconciliationId)
        .input('paymentId', sql.Int, item.paymentId)
        .input('billerReference', sql.VarChar(150), item.billerReference)
        .input('expectedAmount', sql.Decimal(18, 2), item.expectedAmount)
        .input('actualAmount', sql.Decimal(18, 2), item.actualAmount)
        .input('status', sql.VarChar(30), item.status)
        .input('difference', sql.Decimal(18, 2), item.difference)
        .query(`
            INSERT INTO ReconciliationItem (
                reconciliationId,
                paymentId,
                billerReference,
                expectedAmount,
                actualAmount,
                status,
                difference
            )
            OUTPUT INSERTED.itemId
            VALUES (
                @reconciliationId,
                @paymentId,
                @billerReference,
                @expectedAmount,
                @actualAmount,
                @status,
                @difference
            );
        `);

    return result.recordset[0].itemId;
};


// Get Reconciliation Item By ID
const getById = async (itemId) => {

    const db = await pool;

    const result = await db.request()
        .input('itemId', sql.Int, itemId)
        .query(`
            SELECT *
            FROM ReconciliationItem
            WHERE itemId = @itemId;
        `);

    return result.recordset[0] || null;
};


// Get Items By Reconciliation ID
const getByReconciliationId = async (reconciliationId) => {

    const db = await pool;

    const result = await db.request()
        .input('reconciliationId', sql.Int, reconciliationId)
        .query(`
            SELECT *
            FROM ReconciliationItem
            WHERE reconciliationId = @reconciliationId
            ORDER BY itemId;
        `);

    return result.recordset;
};


// Get Items By Status
const getByStatus = async (reconciliationId, status) => {

    const db = await pool;

    const result = await db.request()
        .input('reconciliationId', sql.Int, reconciliationId)
        .input('status', sql.VarChar(30), status)
        .query(`
            SELECT *
            FROM ReconciliationItem
            WHERE reconciliationId = @reconciliationId
              AND status = @status
            ORDER BY itemId;
        `);

    return result.recordset;
};


module.exports = {
    create,
    getById,
    getByReconciliationId,
    getByStatus
};
