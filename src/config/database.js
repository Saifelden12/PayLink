
const sql = require('mssql');

const config = {
    user: 'sa',
    password: '${{ secrets.DB_PASSWORD }}',
    server: 'database',
    port: 1433,
    database: 'PayLink',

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


module.exports = {
    sql,
    pool,
    connectDB
};
