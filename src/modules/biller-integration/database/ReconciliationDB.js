
const { sql, pool } = require('../../../config/database');

// Create Reconciliation
const create = async (reconciliation) => {

    const db = await pool;

    const result = await db.request()
        .input('billerId', sql.Int, reconciliation.billerId)
        .input('date', sql.Date, reconciliation.date)
        .input('status', sql.VarChar(30), reconciliation.status)
        .query(`
            INSERT INTO Reconciliation (
                billerId,
                [date],
                status
            )
            OUTPUT INSERTED.reconciliationId
            VALUES (
                @billerId,
                @date,
                @status
            );
        `);

    return result.recordset[0].reconciliationId;
};


// Get Reconciliation By ID
const getById = async (reconciliationId) => {

    const db = await pool;

    const result = await db.request()
        .input('reconciliationId', sql.Int, reconciliationId)
        .query(`
            SELECT *
            FROM Reconciliation
            WHERE reconciliationId = @reconciliationId;
        `);

    return result.recordset[0] || null;
};


// Get Reconciliation By Biller And Date
const getByBillerAndDate = async (billerId, date) => {

    const db = await pool;

    const result = await db.request()
        .input('billerId', sql.Int, billerId)
        .input('date', sql.Date, date)
        .query(`
            SELECT *
            FROM Reconciliation
            WHERE billerId = @billerId
              AND [date] = @date;
        `);

    return result.recordset[0] || null;
};


// Get All Reconciliations
const getAll = async () => {

    const db = await pool;

    const result = await db.request()
        .query(`
            SELECT *
            FROM Reconciliation
            ORDER BY [date] DESC, reconciliationId DESC;
        `);

    return result.recordset;
};


// Get Reconciliations By Biller
const getByBillerId = async (billerId) => {

    const db = await pool;

    const result = await db.request()
        .input('billerId', sql.Int, billerId)
        .query(`
            SELECT *
            FROM Reconciliation
            WHERE billerId = @billerId
            ORDER BY [date] DESC, reconciliationId DESC;
        `);

    return result.recordset;
};


// Update Reconciliation Status
const updateStatus = async (
    reconciliationId,
    status,
    transaction = null
) => {

    const db = transaction
        ? null
        : await pool;

    const request = transaction
        ? transaction.request()
        : db.request();

    const result = await request
        .input('reconciliationId', sql.Int, reconciliationId)
        .input('status', sql.VarChar(30), status)
        .query(`
            UPDATE Reconciliation
            SET status = @status
            OUTPUT INSERTED.*
            WHERE reconciliationId = @reconciliationId;
        `);

    return result.recordset[0] || null;
};


module.exports = {
    create,
    getById,
    getByBillerAndDate,
    getAll,
    getByBillerId,
    updateStatus
};
