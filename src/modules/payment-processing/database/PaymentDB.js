
const { sql, pool } = require('../../../config/database');

// Create Payment
const create = async (payment) => {
    const db = await pool;

    const result = await db.request()
        .input('customerId', sql.Int, payment.customerId)
        .input('walletId', sql.Int, payment.walletId)
        .input('serviceId', sql.Int, payment.serviceId)
        .input('agentId', sql.Int, payment.agentId)
        .input('fee', sql.Decimal(18, 2), payment.fee)
        .input('type', sql.VarChar(20), payment.type)
        .input('idempotencyKey', sql.VarChar(100), payment.idempotencyKey)
        .input('billerReference', sql.VarChar(150), payment.billerReference)
        .input('amount', sql.Decimal(18, 2), payment.amount)
        .input('totalAmount', sql.Decimal(18, 2), payment.totalAmount)
        .input('status', sql.VarChar(30), payment.status)
        .input('date', sql.DateTime2, payment.date)
        .query(`
            INSERT INTO Payment (
                customerId,
                walletId,
                serviceId,
                agentId,
                fee,
                [type],
                idempotencyKey,
                billerReference,
                amount,
                totalAmount,
                status,
                [date]
            )
            OUTPUT INSERTED.*
            VALUES (
                @customerId,
                @walletId,
                @serviceId,
                @agentId,
                @fee,
                @type,
                @idempotencyKey,
                @billerReference,
                @amount,
                @totalAmount,
                @status,
                @date
            );
        `);

    return result.recordset[0];
};


// Get Payment By ID
const getById = async (paymentId) => {
    const db = await pool;

    const result = await db.request()
        .input('paymentId', sql.Int, paymentId)
        .query(`
            SELECT *
            FROM Payment
            WHERE paymentId = @paymentId;
        `);

    return result.recordset[0] || null;
};


// Get Payment By Idempotency Key
const getByIdempotencyKey = async (idempotencyKey) => {
    if (!idempotencyKey) {
        return null;
    }

    const db = await pool;

    const result = await db.request()
        .input('idempotencyKey', sql.VarChar(100), idempotencyKey)
        .query(`
            SELECT *
            FROM Payment
            WHERE idempotencyKey = @idempotencyKey;
        `);

    return result.recordset[0] || null;
};


// Get All Payments
const getAll = async () => {
    const db = await pool;

    const result = await db.request()
        .query(`
            SELECT *
            FROM Payment
            ORDER BY [date] DESC, paymentId DESC;
        `);

    return result.recordset;
};


// Get Payments By Customer
const getByCustomerId = async (customerId) => {
    const db = await pool;

    const result = await db.request()
        .input('customerId', sql.Int, customerId)
        .query(`
            SELECT *
            FROM Payment
            WHERE customerId = @customerId
            ORDER BY [date] DESC, paymentId DESC;
        `);

    return result.recordset;
};


// Get Payments By Wallet
const getByWalletId = async (walletId) => {
    const db = await pool;

    const result = await db.request()
        .input('walletId', sql.Int, walletId)
        .query(`
            SELECT *
            FROM Payment
            WHERE walletId = @walletId
            ORDER BY [date] DESC, paymentId DESC;
        `);

    return result.recordset;
};


// Update Payment Status
const updateStatus = async (paymentId, status) => {
    const db = await pool;

    const result = await db.request()
        .input('paymentId', sql.Int, paymentId)
        .input('status', sql.VarChar(30), status)
        .query(`
            UPDATE Payment
            SET status = @status
            OUTPUT INSERTED.*
            WHERE paymentId = @paymentId;
        `);

    return result.recordset[0] || null;
};


// Get Payments By Status
const getByStatus = async (status) => {
    const db = await pool;

    const result = await db.request()
        .input('status', sql.VarChar(30), status)
        .query(`
            SELECT *
            FROM Payment
            WHERE status = @status
            ORDER BY [date] DESC, paymentId DESC;
        `);

    return result.recordset;
};

// Get Daily Completed Payment Total By User
const getDailyPaymentTotal = async (userId) => {
    const db = await pool;

    const result = await db.request()
        .input('userId', sql.Int, userId)
        .query(`
            SELECT ISNULL(SUM(p.amount), 0) AS dailyTotal
            FROM Payment p
            INNER JOIN Customer c
                ON p.customerId = c.customerId
            WHERE c.userId = @userId
              AND p.status = 'Completed'
              AND p.[date] >= CAST(GETDATE() AS DATE)
              AND p.[date] < DATEADD(DAY, 1, CAST(GETDATE() AS DATE));
        `);

    return Number(result.recordset[0].dailyTotal);
};


// Get Recent Payment Count By User
const getRecentPaymentCount = async (userId) => {
    const db = await pool;

    const result = await db.request()
        .input('userId', sql.Int, userId)
        .query(`
            SELECT COUNT(*) AS paymentCount
            FROM Payment p
            INNER JOIN Customer c
                ON p.customerId = c.customerId
            WHERE c.userId = @userId
              AND p.[date] >= DATEADD(SECOND, -60, GETDATE());
        `);

    return result.recordset[0].paymentCount;
};

// Get Payment With Biller Information
const getPaymentWithBiller = async (paymentId) => {
    const db = await pool;

    const result = await db.request()
        .input('paymentId', sql.Int, paymentId)
        .query(`
            SELECT
                p.*,
                bs.billerId,
                bs.name AS serviceName,
                b.name AS billerName
            FROM Payment p
            INNER JOIN BillerService bs
                ON p.serviceId = bs.serviceId
            INNER JOIN Biller b
                ON bs.billerId = b.billerId
            WHERE p.paymentId = @paymentId;
        `);

    return result.recordset[0] || null;
};


// Get Payments By Biller And Date
const getByBillerAndDate = async (billerId, date) => {
    const db = await pool;

    const result = await db.request()
        .input('billerId', sql.Int, billerId)
        .input('date', sql.Date, date)
        .query(`
            SELECT p.*
            FROM Payment p
            INNER JOIN BillerService bs
                ON p.serviceId = bs.serviceId
            WHERE bs.billerId = @billerId
              AND p.status = ('Completed', 'Failed')
              AND p.[date] >= @date
              AND p.[date] < DATEADD(DAY, 1, @date)
            ORDER BY p.[date], p.paymentId;
        `);

    return result.recordset;
};



module.exports = {
    create,
    getById,
    getByIdempotencyKey,
    getAll,
    getByCustomerId,
    getByWalletId,
    updateStatus,
    getByStatus,
    getDailyPaymentTotal,
    getRecentPaymentCount,
    getPaymentWithBiller,
    getByBillerAndDate
};
