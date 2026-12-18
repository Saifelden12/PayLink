
const { sql, pool } = require('../../../config/database');

// Create Refund
const create = async (refund) => {
    const result = await pool.request()
        .input('paymentId', sql.Int, refund.paymentId)
        .input('customerId', sql.Int, refund.customerId)
        .input('employeeId', sql.Int, refund.employeeId)
        .input('amount', sql.Decimal(18, 2), refund.amount)
        .input('reason', sql.VarChar(sql.MAX), refund.reason)
        .input('status', sql.VarChar(20), refund.status)
        .query(`
            INSERT INTO Refund (
                paymentId,
                customerId,
                employeeId,
                amount,
                reason,
                status
            )
            OUTPUT INSERTED.*
            VALUES (
                @paymentId,
                @customerId,
                @employeeId,
                @amount,
                @reason,
                @status
            );
        `);

    return result.recordset[0] || null;
};


// Get Refund by ID
const getById = async (refundId) => {
    const result = await pool.request()
        .input('refundId', sql.Int, refundId)
        .query(`
            SELECT *
            FROM Refund
            WHERE refundId = @refundId;
        `);

    return result.recordset[0] || null;
};


// Get Refunds by Payment ID
const getByPaymentId = async (paymentId) => {
    const result = await pool.request()
        .input('paymentId', sql.Int, paymentId)
        .query(`
            SELECT *
            FROM Refund
            WHERE paymentId = @paymentId;
        `);

    return result.recordset;
};


// Update Refund Status
const updateStatus = async (refundId, status) => {
    const result = await pool.request()
        .input('refundId', sql.Int, refundId)
        .input('status', sql.VarChar(20), status)
        .query(`
            UPDATE Refund
            SET status = @status
            OUTPUT INSERTED.*
            WHERE refundId = @refundId;
        `);

    return result.recordset[0] || null;
};


// Update Refund Employee
const updateEmployeeId = async (refundId, employeeId) => {
    const result = await pool.request()
        .input('refundId', sql.Int, refundId)
        .input('employeeId', sql.Int, employeeId)
        .query(`
            UPDATE Refund
            SET employeeId = @employeeId
            OUTPUT INSERTED.*
            WHERE refundId = @refundId;
        `);

    return result.recordset[0] || null;
};


module.exports = {
    create,
    getById,
    getByPaymentId,
    updateStatus,
    updateEmployeeId
};
