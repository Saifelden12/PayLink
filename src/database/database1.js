
const { pool, connectDB } = require('../config/database.js');

const runQuery = async (query) => {
    try {
        await connectDB();

        const result = await pool.request().query(query);

        return result.recordset;
    } catch (error) {
        console.error('Query Failed:', error.message);
        throw error;
    }
};

// Test Query
const testDB = async () => {
    try {
        const result = await runQuery('SELECT * FROM Customer');
        console.log("55555555")
        console.log(result);
    } catch (error) {
        console.error(error.message);
    }
};

module.exports = {testDB};
