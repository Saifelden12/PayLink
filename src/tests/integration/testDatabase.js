
const sql = require('mssql');

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 1433),
    database: 'PayLink_Test',

    options: {
        encrypt: false,
        trustServerCertificate: true
    },

    pool: {
        max: 5,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

const pool = new sql.ConnectionPool(config);

const connectTestDB = async () => {
    try {
        if (!config.password) {
            throw new Error('DB_PASSWORD environment variable is required');
        }

        if (!pool.connected) {
            await pool.connect();
        }

        console.log('Test Database Connected Successfully');

        return pool;
    } catch (error) {
        console.error('Test Database Connection Failed:', error.message);
        throw error;
    }
};

const closeTestDB = async () => {
    try {
        if (pool.connected) {
            await pool.close();
            console.log('Test Database Connection Closed');
        }
    } catch (error) {
        console.error('Test Database Closing Failed:', error.message);
        throw error;
    }
};

module.exports = {
    sql,
    pool,
    connectTestDB,
    closeTestDB
};
