
const { sql, pool } = require('../../../config/database');

// Create Admin
const create = async (admin) => {
    await pool.request()
        .input('name', sql.VarChar(100), admin.name)
        .query(`
            INSERT INTO Admin (name)
            VALUES (@name);
        `);
};


// Get Admin by ID
const getById = async (adminId) => {
    const result = await pool.request()
        .input('adminId', sql.Int, adminId)
        .query(`
            SELECT *
            FROM Admin
            WHERE adminId = @adminId;
        `);

    return result.recordset[0] || null;
};


// Update Admin
const update = async (adminId, adminData) => {
    await pool.request()
        .input('adminId', sql.Int, adminId)
        .input('name', sql.VarChar(100), adminData.name)
        .query(`
            UPDATE Admin
            SET name = @name
            WHERE adminId = @adminId;
        `);
};


module.exports = {
    create,
    getById,
    update
};
