
const sql = require('mssql');
const knex = require('knex');

const databaseName = 'PayLink_Test';

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 1433),

    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

const createTestDatabase = async () => {
    let pool;

    try {
        if (!config.password) {
            throw new Error('DB_PASSWORD environment variable is required');
        }

        pool = await new sql.ConnectionPool({
            ...config,
            database: 'master'
        }).connect();

        await pool.request().query(`
            IF DB_ID('${databaseName}') IS NULL
            BEGIN
                CREATE DATABASE [${databaseName}];
            END
        `);

        console.log(`${databaseName} is ready`);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
};

const runMigrations = async () => {
    const db = knex({
        client: 'mssql',

        connection: {
            ...config,
            database: databaseName
        },

        migrations: {
            directory: './migrations',
            tableName: 'knex_migrations'
        },

        pool: {
            min: 0,
            max: 5
        }
    });

    try {
        const [batchNo, migrations] = await db.migrate.latest();

        console.log('Migration Batch:', batchNo);
        console.log('Migrations executed:', migrations);

        const [completed, pending] = await db.migrate.list();

        console.log('Completed migrations:', completed.length);
        console.log('Pending migrations:', pending.length);

        if (pending.length > 0) {
            throw new Error('Some migrations are still pending');
        }
    } finally {
        await db.destroy();
    }
};

const setup = async () => {
    try {
        await createTestDatabase();
        await runMigrations();

        console.log('Test Database Setup Completed Successfully');
    } catch (error) {
        console.error('Test Database Setup Failed:', error.message);
        process.exitCode = 1;
    }
};

setup();
