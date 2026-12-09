const express = require('express');
const { connectDB } = require('./config/database');

const app = express();
const PORT = 5000;

app.use(express.json());

// Customer Routes
app.use('/api/customers', require('./modules/accounts-wallet/presentation/routes/CustomerRoutes'));

// Agent Routes
app.use('/api/agents', require('./modules/accounts-wallet/presentation/routes/AgentRoutes'));

// Ledger Entry Routes
app.use('/api/ledger-entries', require('./modules/accounts-wallet/presentation/routes/LedgerEntryRoutes'));

// Admin Routes
app.use('/api/admins', require('./modules/accounts-wallet/presentation/routes/AdminRoutes'));

// Support Employee Routes
app.use('/api/support-employees', require('./modules/accounts-wallet/presentation/routes/SupportEmployeeRoutes'));

// Home Route
app.get('/', (req, res) => {
    res.send('PayLink is running');
});

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`PayLink is running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start PayLink:', error.message);
        process.exit(1);
    }
};

startServer();