const express = require('express');

const app = express();
const PORT = 5003;

const API_KEY = 'mock-key';
const BASE_PATH = '/topupnet';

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
        biller: 'TopUpNet'
    });
});

// Asynchronous Top-up
app.post(`${BASE_PATH}/topups`, (req, res) => {
    const {
        phoneNumber,
        amount,
        reference,
        callbackUrl
    } = req.body;

    console.log('\n========== TOPUPNET REQUEST ==========');
    console.log({
        phoneNumber,
        amount,
        reference,
        callbackUrl
    });

    if (!phoneNumber || !amount || !reference) {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'MISSING_REQUIRED_FIELDS',
            message: 'Missing required fields'
        });
    }

    if (phoneNumber === '0000000000') {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'INVALID_PHONE_NUMBER',
            message: 'Invalid phone number'
        });
    }

    const transactionId = `TOPUP-TXN-${reference}`;

    // Immediate response
    res.status(202).json({
        status: 'accepted',
        transactionId,
        message: 'Top-up request accepted'
    });

    if (!callbackUrl) {
        console.log('No callback URL provided.');
        return;
    }

    // Process asynchronously
    setTimeout(async () => {
        const status =
            phoneNumber === '1111111111'
                ? 'failed'
                : 'success';

        const callbackPayload = {
            reference,
            status,
            transactionId
        };

        try {
            console.log('\n========== TOPUPNET CALLBACK ==========');
            console.log(callbackPayload);

            const callbackResponse = await fetch(callbackUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(callbackPayload)
            });

            const responseText = await callbackResponse.text();

            console.log('Callback HTTP Status:', callbackResponse.status);
            console.log('Callback Response:', responseText);

        } catch (error) {
            console.error('Callback failed:', error.message);
        }
    }, 5000);
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`TopUpNet Mock Server running on port ${PORT}`);
});