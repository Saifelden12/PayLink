const { sql, pool } = require('../../../config/database');

// Create Service
const create = async (service) => {
    await pool.request()
        .input('billerId', sql.Int, service.billerId)
        .input('adminId', sql.Int, service.adminId)
        .input('name', sql.VarChar, service.name)
        .input('minAmount', sql.Decimal(18, 2), service.minAmount)
        .input('maxAmount', sql.Decimal(18, 2), service.maxAmount)
        .input('status', sql.VarChar, service.status)
        .query(`
            INSERT INTO BillerService (
                billerId,
                adminId,
                name,
                minAmount,
                maxAmount,
                status
            )
            VALUES (
                @billerId,
                @adminId,
                @name,
                @minAmount,
                @maxAmount,
                @status
            )
        `);
};

// Get Service By ID
const getById = async (serviceId) => {
    const result = await pool.request()
        .input('serviceId', sql.Int, serviceId)
        .query(`
            SELECT *
            FROM BillerService
            WHERE serviceId = @serviceId
        `);

    return result.recordset[0] || null;
};

// Get All Services
const getAll = async () => {
    const result = await pool.request()
        .query(`
            SELECT *
            FROM BillerService
        `);

    return result.recordset;
};

// Get Services By Biller ID
const getByBillerId = async (billerId) => {
    const result = await pool.request()
        .input('billerId', sql.Int, billerId)
        .query(`
            SELECT *
            FROM BillerService
            WHERE billerId = @billerId
        `);

    return result.recordset;
};

// Update Service
const update = async (serviceId, serviceData) => {
    await pool.request()
        .input('serviceId', sql.Int, serviceId)
        .input('adminId', sql.Int, serviceData.adminId)
        .input('name', sql.VarChar, serviceData.name)
        .input('minAmount', sql.Decimal(18, 2), serviceData.minAmount)
        .input('maxAmount', sql.Decimal(18, 2), serviceData.maxAmount)
        .query(`
            UPDATE BillerService
            SET adminId = @adminId,
                name = @name,
                minAmount = @minAmount,
                maxAmount = @maxAmount
            WHERE serviceId = @serviceId
        `);
};

// Update Service Status
const updateStatus = async (serviceId, status) => {
    await pool.request()
        .input('serviceId', sql.Int, serviceId)
        .input('status', sql.VarChar, status)
        .query(`
            UPDATE BillerService
            SET status = @status
            WHERE serviceId = @serviceId
        `);
};

module.exports = {
    create,
    getById,
    getAll,
    getByBillerId,
    update,
    updateStatus
};