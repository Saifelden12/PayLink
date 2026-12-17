
const express = require('express');

const app = express();
const PORT = 5001;

app.use(express.json());

// Health Check
app.get('/health', (req, res) => {
    res.json({ status: 'OK' });
});

// ElectroCo Bill Inquiry
app.get('/electroco/bills/:meterNumber', (req, res) => {
    const { meterNumber } = req.params;

    res.json({
        meterNumber,
        amount: 100,
        status: 'VALID'
    });
});

// ElectroCo Payment
app.post('/electroco/payments', async (req, res) => {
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

    // Invalid meter number
    if (meterNumber === '000000') {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'INVALID_METER_NUMBER',
            message: 'Payment rejected: Invalid meter number'
        });
    }

    // Simulate payment rejection
    if (meterNumber === '111111') {
        console.log('Payment rejected: INSUFFICIENT_FUNDS');

        return res.status(400).json({
            status: 'failed',
            errorCode: 'INSUFFICIENT_FUNDS',
            message: 'Payment rejected: Customer account has insufficient funds.',
            transactionId: null
        });
    }

    // Simulate ElectroCo taking 12 seconds to respond
    console.log('Processing payment...');

    await new Promise(resolve => setTimeout(resolve, 12000));

    return res.json({
        status: 'success',
        transactionId: `ELEC-TXN-${reference}`,
        message: 'Payment completed successfully'
    });
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mock Billers running on port ${PORT}`);
});
