const { sql, pool } = require('../../../config/database');
async function create(commission) {
    await pool.request()
        .input('paymentId', sql.Int, commission.paymentId)
        .input('agentId', sql.Int, commission.agentId)
        .input('amount', sql.Decimal(18, 2), commission.amount)
        .query(`
            INSERT INTO Commission (paymentId, agentId, amount)
            VALUES (@paymentId, @agentId, @amount)
        `);
}

async function getById(commissionId) {
    const result = await pool.request()
        .input('commissionId', sql.Int, commissionId)
        .query(`
            SELECT *
            FROM Commission
            WHERE commissionId = @commissionId
        `);

    return result.recordset[0];
}

async function getByPaymentId(paymentId) {
    const result = await pool.request()
        .input('paymentId', sql.Int, paymentId)
        .query(`
            SELECT *
            FROM Commission
            WHERE paymentId = @paymentId
        `);

    return result.recordset[0];
}

async function getByAgentId(agentId) {
    const result = await pool.request()
        .input('agentId', sql.Int, agentId)
        .query(`
            SELECT *
            FROM Commission
            WHERE agentId = @agentId
        `);

    return result.recordset;
}

module.exports = {
    create,
    getById,
    getByPaymentId,
    getByAgentId
};