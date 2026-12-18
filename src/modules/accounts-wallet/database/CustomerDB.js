
const { sql, pool } = require('../../../config/database');

// Create User
const createUser = async () => {
    const result = await pool.request()
        .input('userType', sql.VarChar(20), 'Customer')
        .query(`
            INSERT INTO Users (userType)
            OUTPUT INSERTED.userId
            VALUES (@userType);
        `);

    return result.recordset[0].userId;
};


// Create Customer
const createCustomer = async (customer) => {
      const result = await pool.request()
        .input('userId', sql.Int, customer.userId)
        .input('name', sql.VarChar(100), customer.name)
        .input('phone', sql.VarChar(20), customer.phone)
        .input('verificationLevel', sql.VarChar(30), customer.verificationLevel)
        .input('status', sql.VarChar(20), customer.status)
        .query(`
            INSERT INTO Customer (
                userId,
                name,
                phone,
                verificationLevel,
                status
            )
                OUTPUT INSERTED.*
            VALUES (
                @userId,
                @name,
                @phone,
                @verificationLevel,
                @status
            );
        `);
        return result.recordset[0] || null;
};


// Get Customer by Phone
const getByPhone = async (phone) => {
    const result = await pool.request()
        .input('phone', sql.VarChar(20), phone)
        .query(`
            SELECT *
            FROM Customer
            WHERE phone = @phone;
        `);

    return result.recordset[0] || null;
};


// Get Customer by ID
const getById = async (customerId) => {
    const result = await pool.request()
        .input('customerId', sql.Int, customerId)
        .query(`
            SELECT *
            FROM Customer
            WHERE customerId = @customerId;
        `);

    return result.recordset[0] || null;
};


// Update Customer
const update = async (customerId, customerData) => {
     await pool.request()
        .input('customerId', sql.Int, customerId)
        .input('name', sql.VarChar(100), customerData.name)
        .input('phone', sql.VarChar(20), customerData.phone)
        .input('verificationLevel', sql.VarChar(30), customerData.verificationLevel)
        .input('status', sql.VarChar(20), customerData.status)
        .query(`
            UPDATE Customer
            SET
                name = @name,
                phone = @phone,
                verificationLevel = @verificationLevel,
                status = @status

            WHERE customerId = @customerId;
        `);

};


// Get Customer By User ID
const getByUserId = async (userId) => {
    const result = await pool.request()
        .input('userId', sql.Int, userId)
        .query(`
            SELECT *
            FROM Customer
            WHERE userId = @userId;
        `);

    return result.recordset[0] || null;
};


// Update Customer Block Status
const updateBlockStatus = async (customerId, status, blockedUntil = null) => {
    const result = await pool.request()
        .input('customerId', sql.Int, customerId)
        .input('status', sql.VarChar(20), status)
        .input('blockedUntil', sql.DateTime2, blockedUntil)
        .query(`
            UPDATE Customer
            SET
                status = @status,
                blockedUntil = @blockedUntil
            OUTPUT INSERTED.*
            WHERE customerId = @customerId;
        `);

    return result.recordset[0] || null;
};



module.exports = {
    createUser,
    createCustomer,
    getByPhone,
    getById,
    update,
    getByUserId,
    updateBlockStatus
};
