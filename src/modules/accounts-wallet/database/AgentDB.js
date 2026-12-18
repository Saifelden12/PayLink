
const { sql, pool } = require('../../../config/database');

// Create User
const createUser = async () => {
    const result = await pool.request()
        .input('userType', sql.VarChar(20), 'Agent')
        .query(`
            INSERT INTO Users (userType)
            OUTPUT INSERTED.userId
            VALUES (@userType);
        `);

    return result.recordset[0].userId;
};


// Create Agent
const createAgent = async (agent) => {
    await pool.request()
        .input('userId', sql.Int, agent.userId)
        .input('name', sql.VarChar(100), agent.name)
        .input('shopName', sql.VarChar(100), agent.shopName)
        .query(`
            INSERT INTO Agent (
                userId,
                name,
                shopName
            )
            VALUES (
                @userId,
                @name,
                @shopName
            );
        `);
};


// Get Agent by ID
const getById = async (agentId) => {
    const result = await pool.request()
        .input('agentId', sql.Int, agentId)
        .query(`
            SELECT *
            FROM Agent
            WHERE agentId = @agentId;
        `);

    return result.recordset[0] || null;
};


// Update Agent
const update = async (agentId, agentData) => {
     await pool.request()
        .input('agentId', sql.Int, agentId)
        .input('name', sql.VarChar(100), agentData.name)
        .input('shopName', sql.VarChar(100), agentData.shopName)
        .query(`
            UPDATE Agent
            SET
                name = @name,
                shopName = @shopName
            WHERE agentId = @agentId;
        `);
};


module.exports = {
    createUser,
    createAgent,
    getById,
    update
};
