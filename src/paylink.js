
require('dotenv').config();
const express = require('express');
const { connectDB } = require('./config/database');

const app = express();

// ================= MIDDLEWARE =================

app.use(express.json());


// ================= BILLER CATALOG ROUTES =================

const billerRoutes = require('./modules/biller-catalog/presentation/routes/BillerRoutes');

const billerServiceRoutes = require('./modules/biller-catalog/presentation/routes/BillerServiceRoutes');

const requiredFieldRoutes = require('./modules/biller-catalog/presentation/routes/ServiceRequiredFieldRoutes');

// Register Biller Routes
app.use('/api/billers', billerRoutes);

app.use('/api/biller-services', billerServiceRoutes);

app.use('/api/required-fields', requiredFieldRoutes);


// ================= PAYMENT PROCESSING ROUTES =================

const paymentRoutes = require('./modules/payment-processing/presentation/routes/PaymentRoutes');

// Register Payment Routes
app.use('/api/payments', paymentRoutes);

// ================= biller integration ROUTES =================
const billerIntegrationRoutes = require(
    './modules/biller-integration/presentation/routes/BillerIntegrationRoutes'
);

app.use('/api/biller-integration', billerIntegrationRoutes);


// ================= FEES AND COMMISSIONS ROUTES =================

const feeRoutes = require('./modules/fees-commissions/presentation/routes/FeeRoutes');

const commissionRoutes = require('./modules/fees-commissions/presentation/routes/CommissionRoutes');

// Register Fees and Commissions Routes
app.use('/api/fees', feeRoutes);

app.use('/api/commissions', commissionRoutes);


// ================= HEALTH CHECK =================

app.get('/health', (req, res) => {
    res.status(200).json({
        message: 'PayLink is running',
        status: 'OK'
    });
});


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
        });

    } catch (error) {
        console.error('Failed to start PayLink:', error.message);
        process.exit(1);
    }
};

startServer();

module.exports = app;