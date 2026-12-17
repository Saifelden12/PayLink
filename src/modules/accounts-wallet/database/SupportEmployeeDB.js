
const { sql, pool } = require('../../../config/database');

// Create Support Employee
const create = async (employee) => {
    const result = await pool.request()
        .input('name', sql.VarChar(100), employee.name)
        .query(`
            INSERT INTO SupportEmployee (name)
            OUTPUT INSERTED.*
            VALUES (@name);
        `);

    return result.recordset[0] || null;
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
    const result = await pool.request()
        .input('employeeId', sql.Int, employeeId)
        .input('name', sql.VarChar(100), employeeData.name)
        .query(`
            UPDATE SupportEmployee
            SET name = @name
            OUTPUT INSERTED.*
            WHERE employeeId = @employeeId;
        `);

    return result.recordset[0] || null;
};


module.exports = {
    create,
    getById,
    update
};
