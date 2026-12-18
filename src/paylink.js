
require('dotenv').config();

const express = require('express');
const path = require('path');
const { connectDB } = require('./config/database');

const app = express();

// ================= MIDDLEWARE =================

app.use(express.json());

// ================= NOTIFICATION ROUTES =================

const notificationRoutes = require(
    './modules/notifications/presentation/routes/notificationRoutes'
);

app.use('/api/notifications', notificationRoutes);

// ================= MODULE COMPOSITION =================

const accountsWallet = require('./modules/accounts-wallet');

const paymentProcessing = require('./modules/payment-processing');

const billerIntegration = require('./modules/biller-integration');

// Inject Payment Service into Accounts Wallet
accountsWallet.initializePaymentService(
    paymentProcessing.payment
);

// Initialize Biller Integration and Reconciliation
billerIntegration.initialize(
    paymentProcessing.payment
);

// ================= ACCOUNTS WALLET ROUTES =================

// Admin Routes
const adminRoutes = require(
    './modules/accounts-wallet/presentation/routes/AdminRoutes'
);

// Agent Routes
const agentRoutes = require(
    './modules/accounts-wallet/presentation/routes/AgentRoutes'
);

// Customer Routes
const customerRoutes = require(
    './modules/accounts-wallet/presentation/routes/CustomerRoutes'
);

// Ledger Entry Routes
const ledgerEntryRoutes = require(
    './modules/accounts-wallet/presentation/routes/LedgerEntryRoutes'
);

// Refund Routes
const refundRoutes = require(
    './modules/accounts-wallet/presentation/routes/RefundRoutes'
);

// Support Employee Routes
const supportEmployeeRoutes = require(
    './modules/accounts-wallet/presentation/routes/SupportEmployeeRoutes'
);

// Wallet Routes
const walletRoutes = require(
    './modules/accounts-wallet/presentation/routes/WalletRoutes'
);

// Register Accounts Wallet Routes
app.use('/api/admins', adminRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/ledger-entries', ledgerEntryRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/support-employees', supportEmployeeRoutes);
app.use('/api/wallets', walletRoutes);

// ================= BILLER CATALOG ROUTES =================

const billerRoutes = require(
    './modules/biller-catalog/presentation/routes/BillerRoutes'
);

const billerServiceRoutes = require(
    './modules/biller-catalog/presentation/routes/BillerServiceRoutes'
);

const requiredFieldRoutes = require(
    './modules/biller-catalog/presentation/routes/ServiceRequiredFieldRoutes'
);

app.use('/api/billers', billerRoutes);
app.use('/api/biller-services', billerServiceRoutes);
app.use('/api/required-fields', requiredFieldRoutes);

// ================= PAYMENT PROCESSING ROUTES =================

const paymentRoutes = require(
    './modules/payment-processing/presentation/routes/PaymentRoutes'
);

app.use('/api/payments', paymentRoutes);

// ================= BILLER INTEGRATION COMPOSITION =================

// Controller
const createBillerIntegrationController = require(
    './modules/biller-integration/presentation/controllers/BillerIntegrationController'
);

// Routes
const createBillerIntegrationRoutes = require(
    './modules/biller-integration/presentation/routes/BillerIntegrationRoutes'
);

// Inject Payment Processing Public Interface into Controller
const billerIntegrationController =
    createBillerIntegrationController(
        paymentProcessing.payment
    );

// Create Biller Integration Routes
const billerIntegrationRoutes =
    createBillerIntegrationRoutes(
        billerIntegrationController
    );

// Register Routes
app.use('/api/biller-integration', billerIntegrationRoutes);

// ================= RECONCILIATION ROUTES =================

// Controller
const createReconciliationController = require(
    './modules/biller-integration/presentation/controllers/ReconciliationController'
);

// Routes
const createReconciliationRoutes = require(
    './modules/biller-integration/presentation/routes/ReconciliationRoutes'
);

// Inject Biller Integration Public Interface into Controller
const reconciliationController =
    createReconciliationController(
        billerIntegration
    );

// Create Reconciliation Routes
const reconciliationRoutes =
    createReconciliationRoutes(
        reconciliationController
    );

// Register Routes
app.use('/api/reconciliations', reconciliationRoutes);

// ================= FEES AND COMMISSIONS ROUTES =================

const feeRoutes = require(
    './modules/fees-commissions/presentation/routes/FeeRoutes'
);

const commissionRoutes = require(
    './modules/fees-commissions/presentation/routes/CommissionRoutes'
);

app.use('/api/fees', feeRoutes);
app.use('/api/commissions', commissionRoutes);

// ================= HEALTH CHECK =================

app.get('/health', (req, res) => {
    res.status(200).json({
        message: 'PayLink is running',
        status: 'OK'
    });
});

// ================= FRONTEND STATIC FILES =================

const frontendPath = path.join(__dirname, 'admin-ui');

app.use(express.static(frontendPath));

// ================= 404 HANDLER =================

app.use((req, res) => {
    res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// ================= ERROR HANDLER =================

app.use((err, req, res, next) => {
    console.error('Server Error:', err);

    res.status(500).json({
        message: 'Internal Server Error'
    });
});

// ================= START SERVER =================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`PayLink is running on port ${PORT}`);
            console.log(`Admin Dashboard: http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Failed to start PayLink:', error.message);
        process.exit(1);
    }
};

startServer();

module.exports = app;
