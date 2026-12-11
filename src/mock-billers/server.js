
const express = require('express');

const app = express();
const PORT = 5001;

app.use(express.json());

// Health check للـ Mock Server
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'Mock Biller Server is running'
    });
});

// ElectroCo - Bill Inquiry
app.get('/electroco/bills/:meterNumber', (req, res) => {
    const { meterNumber } = req.params;

    if (meterNumber === '000000') {
        return res.status(404).json({
            message: 'Meter not found',
            errorCode: 'METER_NOT_FOUND'
        });
    }

    res.json({
        billReference: `ELEC-${meterNumber}`,
        amount: 250,
        customerName: 'Test Customer'
    });
});

// ElectroCo - Payment
app.post('/electroco/payments', (req, res) => {
    const { meterNumber, amount, reference } = req.body;

    if (!meterNumber || !amount || !reference) {
        return res.status(400).json({
            status: 'failed',
            message: 'Missing payment information',
            errorCode: 'INVALID_REQUEST'
        });
    }

    if (meterNumber === '000000') {
        return res.status(400).json({
            status: 'failed',
            message: 'Payment rejected',
            errorCode: 'PAYMENT_REJECTED'
        });
    }

    res.json({
        status: 'success',
        transactionId: `ELEC-TXN-${reference}`,
        message: 'Payment completed successfully'
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mock Biller Server running on port ${PORT}`);
});
