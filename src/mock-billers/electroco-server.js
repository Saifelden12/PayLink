
const express = require('express');
const crypto = require('crypto');

const app = express();
const PORT = 5001;

const API_KEY = process.env.ELECTROCO_API_KEY || 'mock-key';
const SECRET_KEY =
    process.env.ELECTROCO_API_SECRET || 'mock-secret';

const BASE_PATH = '/electroco';

// Preserve the exact raw request body for signature validation.
app.use(express.json({
    verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
    }
}));

// Generate expected HMAC-SHA256 signature
function generateSignature(method, path, body = '') {
    const payload = `${method}\n${path}\n${body}`;

    return crypto
        .createHmac('sha256', SECRET_KEY)
        .update(payload)
        .digest('hex');
}

// Authentication and request signature validation
app.use((req, res, next) => {
    if (req.path === '/health') {
        return next();
    }

    const authorization = req.headers.authorization;
    const receivedSignature =
        req.headers['x-electroco-signature'];

    // Validate API Key
    if (authorization !== `Bearer ${API_KEY}`) {
        return res.status(401).json({
            status: 'failed',
            error_code: 'UNAUTHORIZED',
            message: 'Invalid API key'
        });
    }

    // Use the exact raw body sent by the client.
    const body =
        req.method === 'POST'
            ? req.rawBody || ''
            : '';

    const expectedSignature = generateSignature(
        req.method,
        req.path,
        body
    );

    // Validate signature format
    if (
        typeof receivedSignature !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(receivedSignature)
    ) {
        return res.status(401).json({
            status: 'failed',
            error_code: 'INVALID_SIGNATURE',
            message: 'Missing or invalid request signature'
        });
    }

    const receivedBuffer = Buffer.from(
        receivedSignature,
        'hex'
    );

    const expectedBuffer = Buffer.from(
        expectedSignature,
        'hex'
    );

    const validSignature =
        receivedBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(
            receivedBuffer,
            expectedBuffer
        );

    if (!validSignature) {
        console.log('[ElectroCo] Invalid request signature');

        return res.status(401).json({
            status: 'failed',
            error_code: 'INVALID_SIGNATURE',
            message: 'Invalid request signature'
        });
    }

    next();
});

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        biller: 'ElectroCo',
        apiVersion: 'v2'
    });
});

// Bill Inquiry - API V2
app.get(`${BASE_PATH}/bills/:meter_id`, (req, res) => {
    const { meter_id } = req.params;

    console.log('\n========== ELECTROCO V2 BILL INQUIRY ==========');
    console.log({ meter_id });

    if (meter_id === '000000') {
        return res.status(404).json({
            status: 'failed',
            error_code: 'INVALID_METER_NUMBER',
            message: 'Meter number not found'
        });
    }

    return res.json({
        meter_id,
        bill_reference: `ELEC-BILL-${meter_id}`,
        customer_name: 'ElectroCo Test Customer',
        amount_in_piasters: 10000,
        status: 'valid'
    });
});

// Payment - API V2
app.post(`${BASE_PATH}/payments`, async (req, res) => {
    const {
        meter_id,
        amount_in_piasters,
        reference_id
    } = req.body;

    console.log('\n========== ELECTROCO V2 PAYMENT ==========');
    console.log({
        meter_id,
        amount_in_piasters,
        reference_id
    });

    // Validate required fields
    if (
        !meter_id ||
        !Number.isInteger(amount_in_piasters) ||
        amount_in_piasters <= 0 ||
        !reference_id
    ) {
        return res.status(400).json({
            status: 'failed',
            error_code: 'MISSING_REQUIRED_FIELDS',
            message: 'Invalid or missing required fields'
        });
    }

    // Invalid meter number
    if (meter_id === '000000') {
        return res.status(400).json({
            status: 'failed',
            error_code: 'INVALID_METER_NUMBER',
            message: 'Payment rejected: Invalid meter number'
        });
    }

    // Insufficient funds
    if (meter_id === '111111') {
        return res.status(400).json({
            status: 'failed',
            error_code: 'INSUFFICIENT_FUNDS',
            message:
                'Payment rejected: Customer account has insufficient funds',
            transaction_id: null
        });
    }

    // Simulate timeout: Adapter timeout = 12 seconds
    if (meter_id === '222222') {
        console.log('[ElectroCo] Simulating slow response...');

        await new Promise(resolve =>
            setTimeout(resolve, 15000)
        );

        return res.json({
            status: 'success',
            transaction_id: `ELEC-TXN-${reference_id}`,
            message: 'Payment completed successfully'
        });
    }

    // Normal payment response
    await new Promise(resolve =>
        setTimeout(resolve, 2000)
    );

    return res.json({
        status: 'success',
        transaction_id: `ELEC-TXN-${reference_id}`,
        message: 'Payment completed successfully'
    });
});

// Start Mock Server
app.listen(PORT, '0.0.0.0', () => {
    console.log(
        `ElectroCo Mock Server V2 running on port ${PORT}`
    );
});
