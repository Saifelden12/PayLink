const { sql, pool } = require('../../../config/database');


// Create Notification
const create = async (notification) => {

    const db = await pool;

    const result = await db.request()
        .input('customerId', sql.Int, notification.customerId)
        .input('paymentId', sql.Int, notification.paymentId)
        .input('type', sql.VarChar(30), notification.type)
        .input('message', sql.VarChar(sql.MAX), notification.message)
        .input('status', sql.VarChar(20), notification.status)
        .input('retryCount', sql.Int, notification.retryCount)
        .input('createdAt', sql.DateTime2, notification.createdAt)
        .input('sentAt', sql.DateTime2, notification.sentAt)
        .query(`
            INSERT INTO Notification (
                customerId,
                paymentId,
                [type],
                message,
                status,
                retryCount,
                createdAt,
                sentAt
            )
            OUTPUT INSERTED.*
            VALUES (
                @customerId,
                @paymentId,
                @type,
                @message,
                @status,
                @retryCount,
                @createdAt,
                @sentAt
            );
        `);

    return result.recordset[0];
};


// Get Notification By ID
const getById = async (notificationId) => {

    const db = await pool;

    const result = await db.request()
        .input('notificationId', sql.Int, notificationId)
        .query(`
            SELECT *
            FROM Notification
            WHERE notificationId = @notificationId;
        `);

    return result.recordset[0] || null;
};


// Get Notifications By Customer ID
const getByCustomerId = async (customerId) => {

    const db = await pool;

    const result = await db.request()
        .input('customerId', sql.Int, customerId)
        .query(`
            SELECT *
            FROM Notification
            WHERE customerId = @customerId
            ORDER BY createdAt DESC;
        `);

    return result.recordset;
};


// Update Notification
const update = async (notification) => {

    const db = await pool;

    await db.request()
        .input('notificationId', sql.Int, notification.notificationId)
        .input('status', sql.VarChar(20), notification.status)
        .input('retryCount', sql.Int, notification.retryCount)
        .input('sentAt', sql.DateTime2, notification.sentAt)
        .query(`
            UPDATE Notification
            SET
                status = @status,
                retryCount = @retryCount,
                sentAt = @sentAt
            WHERE notificationId = @notificationId;
        `);
};


module.exports = {
    create,
    getById,
    getByCustomerId,
    update
};