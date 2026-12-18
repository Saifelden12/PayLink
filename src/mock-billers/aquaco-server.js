
const express = require('express');

const app = express();
const PORT = 5002;

const API_KEY = 'mock-key';
const BASE_PATH = '/aquaco';

app.use(express.text({
    type: ['text/xml', 'application/xml', '*/*']
}));

function sendXML(res, statusCode, content) {
    return res
        .status(statusCode)
        .type('text/xml')
        .send(`<?xml version="1.0" encoding="UTF-8"?>${content}`);
}

function getTagValue(xml, tag) {
    const match = xml.match(
        new RegExp(`<${tag}>(.*?)</${tag}>`, 's')
    );

    return match ? match[1].trim() : null;
}

function escapeXML(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// Authentication
app.use((req, res, next) => {
    if (req.path === '/health') return next();

    if (req.headers.authorization !== `Bearer ${API_KEY}`) {
        return sendXML(res, 401, `
            <soap:Envelope>
                <soap:Body>
                    <Error>
                        <ErrorCode>UNAUTHORIZED</ErrorCode>
                        <Message>Invalid API key</Message>
                    </Error>
                </soap:Body>
            </soap:Envelope>
        `);
    }

    next();
});

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        biller: 'AquaCo'
    });
});

// SOAP Inquiry and Payment
app.post(BASE_PATH, async (req, res) => {
    const xml = req.body || '';

    console.log('\n========== AQUACO SOAP REQUEST ==========');
    console.log(xml);

    // Bill Inquiry
    if (xml.includes('<GetBill>')) {
        const accountNumber = getTagValue(xml, 'AccountNumber');

        if (!accountNumber) {
            return sendXML(res, 400, `
                <soap:Envelope>
                    <soap:Body>
                        <Error>
                            <ErrorCode>MISSING_ACCOUNT_NUMBER</ErrorCode>
                        </Error>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        if (accountNumber === '000000') {
            return sendXML(res, 200, `
                <soap:Envelope>
                    <soap:Body>
                        <GetBillResponse>
                            <BillNotFound>true</BillNotFound>
                        </GetBillResponse>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        return sendXML(res, 200, `
            <soap:Envelope>
                <soap:Body>
                    <GetBillResponse>
                        <BillReference>AQUA-BILL-${escapeXML(accountNumber)}</BillReference>
                        <Amount>150</Amount>
                    </GetBillResponse>
                </soap:Body>
            </soap:Envelope>
        `);
    }

    // Payment
    if (xml.includes('<PayBill>')) {
        const accountNumber = getTagValue(xml, 'AccountNumber');
        const billReference = getTagValue(xml, 'BillReference');

        const paymentAmount = Number(
            getTagValue(xml, 'PaymentAmount')
        );

        const transactionReference = getTagValue(
            xml,
            'TransactionReference'
        );

        if (!accountNumber) {
            return sendXML(res, 400, `
                <soap:Envelope>
                    <soap:Body>
                        <Error>
                            <ErrorCode>MISSING_ACCOUNT_NUMBER</ErrorCode>
                        </Error>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        if (
            !billReference ||
            !transactionReference ||
            !Number.isFinite(paymentAmount)
        ) {
            return sendXML(res, 400, `
                <soap:Envelope>
                    <soap:Body>
                        <Error>
                            <ErrorCode>MISSING_REQUIRED_FIELDS</ErrorCode>
                        </Error>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        if (billReference.includes('REJECT')) {
            return sendXML(res, 200, `
                <soap:Envelope>
                    <soap:Body>
                        <PayBillResponse>
                            <Status>FAILED</Status>
                            <ErrorCode>PAYMENT_REJECTED</ErrorCode>
                        </PayBillResponse>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        if (paymentAmount > 150) {
            return sendXML(res, 200, `
                <soap:Envelope>
                    <soap:Body>
                        <PayBillResponse>
                            <Status>FAILED</Status>
                            <ErrorCode>INSUFFICIENT_BILL</ErrorCode>
                        </PayBillResponse>
                    </soap:Body>
                </soap:Envelope>
            `);
        }

        await new Promise(resolve => setTimeout(resolve, 1500));

        return sendXML(res, 200, `
            <soap:Envelope>
                <soap:Body>
                    <PayBillResponse>
                        <Status>SUCCESS</Status>
                        <TransactionReference>AQUA-TXN-${escapeXML(transactionReference)}</TransactionReference>
                    </PayBillResponse>
                </soap:Body>
            </soap:Envelope>
        `);
    }

    return sendXML(res, 400, `
        <soap:Envelope>
            <soap:Body>
                <Error>
                    <ErrorCode>UNKNOWN_OPERATION</ErrorCode>
                </Error>
            </soap:Body>
        </soap:Envelope>
    `);
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`AquaCo Mock Server running on port ${PORT}`);
});
