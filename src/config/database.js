
const sql = require('mssql');

const config = {
    user: 'sa',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST || 'database',
    port: 1433,
    database: process.env.DB_NAME || 'PayLink',

    options: {
        encrypt: false,
        trustServerCertificate: true
    },

    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

const pool = new sql.ConnectionPool(config);

const connectDB = async () => {
    try {
        await pool.connect();
        console.log('Database Connected Successfully');
    } catch (error) {
        console.error('Database Connection Failed:', error.message);
        throw error;
    }
};
const closeDB = async () => {
    if (pool.connected) {
        await pool.close();
    }
};


module.exports = {
    sql,
    pool,
    connectDB,
    closeDB
};
