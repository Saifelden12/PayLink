
const { sql, pool } = require('../../../config/database');

// Create Support Employee
const create = async (employee) => {
    await pool.request()
        .input('name', sql.VarChar(100), employee.name)
        .query(`
            INSERT INTO SupportEmployee (name)
            VALUES (@name);
        `);
};


// Get Support Employee by ID
const getById = async (employeeId) => {
    const result = await pool.request()
        .input('employeeId', sql.Int, employeeId)
        .query(`
            SELECT *
            FROM SupportEmployee
            WHERE employeeId = @employeeId;
        `);

    return result.recordset[0] || null;
};


// Update Support Employee
const update = async (employeeId, employeeData) => {
    await pool.request()
        .input('employeeId', sql.Int, employeeId)
        .input('name', sql.VarChar(100), employeeData.name)
        .query(`
            UPDATE SupportEmployee
            SET name = @name
            WHERE employeeId = @employeeId;
        `);
};


module.exports = {
    create,
    getById,
    update
};
