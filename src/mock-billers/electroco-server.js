const express = require('express');

const app = express();
const PORT = 5001;

const API_KEY = 'mock-key';
const BASE_PATH = '/electroco';

app.use(express.json());

// Authentication
app.use((req, res, next) => {
    if (req.path === '/health') return next();

    if (req.headers.authorization !== `Bearer ${API_KEY}`) {
        return res.status(401).json({
            status: 'failed',
            errorCode: 'UNAUTHORIZED',
            message: 'Invalid API key'
        });
    }

    next();
});

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        biller: 'ElectroCo'
    });
});

// Bill Inquiry
app.get(`${BASE_PATH}/bills/:meterNumber`, (req, res) => {
    const { meterNumber } = req.params;

    console.log('\n========== ELECTROCO BILL INQUIRY ==========');
    console.log({ meterNumber });

    if (meterNumber === '000000') {
        return res.status(404).json({
            status: 'failed',
            errorCode: 'INVALID_METER_NUMBER',
            message: 'Meter number not found'
        });
    }

    res.json({
        meterNumber,
        billReference: `ELEC-BILL-${meterNumber}`,
        customerName: 'ElectroCo Test Customer',
        amount: 100,
        status: 'VALID'
    });
});

// Payment
app.post(`${BASE_PATH}/payments`, async (req, res) => {
    const { meterNumber, amount, reference } = req.body;

    console.log('\n========== ELECTROCO PAYMENT ==========');
    console.log({ meterNumber, amount, reference });

    if (!meterNumber || !amount || !reference) {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'MISSING_REQUIRED_FIELDS',
            message: 'Missing required fields'
        });
    }

    if (meterNumber === '000000') {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'INVALID_METER_NUMBER',
            message: 'Payment rejected: Invalid meter number'
        });
    }

    if (meterNumber === '111111') {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'INSUFFICIENT_FUNDS',
            message: 'Payment rejected: Customer account has insufficient funds',
            transactionId: null
        });
    }

    // Simulate timeout (Adapter timeout = 12 seconds)
    if (meterNumber === '222222') {
        console.log('Simulating slow response...');

        await new Promise(resolve => setTimeout(resolve, 15000));

        return res.json({
            status: 'success',
            transactionId: `ELEC-TXN-${reference}`,
            message: 'Payment completed successfully'
        });
    }

    await new Promise(resolve => setTimeout(resolve, 2000));

    return res.json({
        status: 'success',
        transactionId: `ELEC-TXN-${reference}`,
        message: 'Payment completed successfully'
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElectroCo Mock Server running on port ${PORT}`);
});