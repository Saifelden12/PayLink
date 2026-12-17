
const { sql, pool } = require('../../../config/database.js');

// Create Biller
const create = async (biller) => {
    const result = await pool.request()
        .input('adminId', sql.Int, biller.adminId)
        .input('name', sql.VarChar, biller.name)
        .input('status', sql.VarChar, biller.status)
        .query(`
            INSERT INTO Biller (adminId, name, status)
            OUTPUT INSERTED.*
            VALUES (@adminId, @name, @status)
        `);

    return result.recordset[0] || null;
};

// Get Biller By ID
const getById = async (billerId) => {
    const result = await pool.request()
        .input('billerId', sql.Int, billerId)
        .query(`
            SELECT *
            FROM Biller
            WHERE billerId = @billerId
        `);

    return result.recordset[0] || null;
};

// Get All Billers
const getAll = async () => {
    const result = await pool.request()
        .query(`
            SELECT *
            FROM Biller
        `);

    return result.recordset;
};

// Update Biller
const update = async (billerId, billerData) => {
    const result = await pool.request()
        .input('billerId', sql.Int, billerId)
        .input('adminId', sql.Int, billerData.adminId)
        .input('name', sql.VarChar, billerData.name)
        .query(`
            UPDATE Biller
            SET adminId = @adminId,
                name = @name
            OUTPUT INSERTED.*
            WHERE billerId = @billerId
        `);

    return result.recordset[0] || null;
};

// Update Biller Status
const updateStatus = async (billerId, status) => {
    const result = await pool.request()
        .input('billerId', sql.Int, billerId)
        .input('status', sql.VarChar, status)
        .query(`
            UPDATE Biller
            SET status = @status
            OUTPUT INSERTED.*
            WHERE billerId = @billerId
        `);

    return result.recordset[0] || null;
};

module.exports = {
    create,
    getById,
    getAll,
    update,
    updateStatus
};
