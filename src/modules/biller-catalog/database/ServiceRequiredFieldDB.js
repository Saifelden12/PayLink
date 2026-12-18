
const { sql, pool } = require('../../../config/database.js');

// Create Required Field
const create = async (field) => {
    const db = await pool;

    const result = await db.request()
        .input('serviceId', sql.Int, field.serviceId)
        .input('fieldName', sql.VarChar, field.fieldName)
        .input('fieldType', sql.VarChar, field.fieldType)
        .input('validationRule', sql.VarChar, field.validationRule)
        .query(`
            INSERT INTO ServiceRequiredField (
                serviceId,
                fieldName,
                fieldType,
                validationRule
            )
            OUTPUT INSERTED.*
            VALUES (
                @serviceId,
                @fieldName,
                @fieldType,
                @validationRule
            )
        `);

    return result.recordset[0] || null;
};

// Get Required Field By ID
const getById = async (fieldId) => {
    const db = await pool;

    const result = await db.request()
        .input('fieldId', sql.Int, fieldId)
        .query(`
            SELECT *
            FROM ServiceRequiredField
            WHERE fieldId = @fieldId
        `);

    return result.recordset[0] || null;
};

// Get Required Fields By Service ID
const getByServiceId = async (serviceId) => {
    const db = await pool;

    const result = await db.request()
        .input('serviceId', sql.Int, serviceId)
        .query(`
            SELECT *
            FROM ServiceRequiredField
            WHERE serviceId = @serviceId
        `);

    return result.recordset;
};

// Update Required Field
const update = async (fieldId, fieldData) => {
    const db = await pool;

    const result = await db.request()
        .input('fieldId', sql.Int, fieldId)
        .input('fieldName', sql.VarChar, fieldData.fieldName)
        .input('fieldType', sql.VarChar, fieldData.fieldType)
        .input('validationRule', sql.VarChar, fieldData.validationRule)
        .query(`
            UPDATE ServiceRequiredField
            SET fieldName = @fieldName,
                fieldType = @fieldType,
                validationRule = @validationRule
            OUTPUT INSERTED.*
            WHERE fieldId = @fieldId
        `);

    return result.recordset[0] || null;
};

// Delete Required Field
const deleteField = async (fieldId) => {
    const db = await pool;

    const result = await db.request()
        .input('fieldId', sql.Int, fieldId)
        .query(`
            DELETE FROM ServiceRequiredField
            WHERE fieldId = @fieldId
        `);

    return result.rowsAffected[0] > 0;
};

module.exports = {
    create,
    getById,
    getByServiceId,
    update,
    delete: deleteField
};
