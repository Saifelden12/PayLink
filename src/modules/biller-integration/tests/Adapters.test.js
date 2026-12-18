
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const BillerAdapter = require('../business/classes/BillerAdapter');
const AquaCoAdapter = require('../business/classes/AquaCoAdapter');
const ElectroCoAdapter = require('../business/classes/ElectroCoAdapter');
const TopUpNetAdapter = require('../business/classes/TopUpNetAdapter');
const NetCoAdapter = require('../business/classes/NetCoAdapter');
const BillerAdapterFactory = require('../business/classes/BillerAdapterFactory');

// Helpers
const mockFetch = (t, implementation) => {
    return t.mock.method(global, 'fetch', implementation);
};

const mockResponse = ({
    ok = true,
    status = 200,
    text = '',
    json = {}
} = {}) => ({
    ok,
    status,
    text: async () => text,
    json: async () => json
});

const timeoutError = () => {
    const error = new Error('Request timed out');
    error.name = 'TimeoutError';
    return error;
};

const networkError = () => new Error('Network connection failed');

const paymentData = {
    paymentId: 100,
    billerReference: 'BILL-100',
    amount: 100,
    billAmount: 150,
    accountNumber: 'ACCOUNT-123',
    meterNumber: 'METER-123',
    phoneNumber: '01012345678'
};

// =====================================================
// BillerAdapter Tests
// =====================================================

test('BillerAdapter Tests', async (t) => {
    const adapter = new BillerAdapter();

    await t.test('inquireBill should throw not supported error', async () => {
        await assert.rejects(
            adapter.inquireBill('123'),
            /inquireBill\(\) is not supported/
        );
    });

    await t.test('sendPayment should throw implementation error', async () => {
        await assert.rejects(
            adapter.sendPayment(paymentData),
            /sendPayment\(\) must be implemented/
        );
    });

    await t.test('handleCallback should throw not supported error', async () => {
        await assert.rejects(
            adapter.handleCallback({}),
            /handleCallback\(\) is not supported/
        );
    });

    await t.test('createBatch should throw not supported error', async () => {
        await assert.rejects(
            adapter.createBatch([]),
            /createBatch\(\) is not supported/
        );
    });

    await t.test('processBatchResult should throw not supported error', async () => {
        await assert.rejects(
            adapter.processBatchResult(''),
            /processBatchResult\(\) is not supported/
        );
    });
});

// =====================================================
// AquaCoAdapter Tests
// =====================================================

test('AquaCoAdapter Tests', async (t) => {
    const adapter = new AquaCoAdapter(
        'https://aquaco.test',
        'test-api-key'
    );

    await t.test('constructor should set baseURL and apiKey', () => {
        assert.equal(adapter.baseURL, 'https://aquaco.test');
        assert.equal(adapter.apiKey, 'test-api-key');
    });

    await t.test('inquireBill should return successful bill inquiry', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(url, 'https://aquaco.test');
            assert.equal(options.method, 'POST');
            assert.equal(options.headers.Authorization, 'Bearer test-api-key');
            assert.match(options.body, /123456/);

            return mockResponse({
                text: '<Amount>250</Amount><BillReference>ABC123</BillReference>'
            });
        });

        const result = await adapter.inquireBill('123456');

        assert.equal(result.success, true);
        assert.equal(result.status, 'SUCCESS');
        assert.equal(result.amount, 250);
        assert.equal(result.billerReference, 'ABC123');
        assert.equal(result.paymentReference, null);
        assert.equal(result.errorCode, null);
    });

    await t.test('inquireBill should handle HTTP failure', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 500
        }));

        const result = await adapter.inquireBill('123456');

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.errorCode, 'INQUIRY_FAILED');
    });

    await t.test('inquireBill should handle bill not found', async (t) => {
        mockFetch(t, async () => mockResponse({
            text: '<BillNotFound>true</BillNotFound>'
        }));

        const result = await adapter.inquireBill('123456');

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'BILL_NOT_FOUND');
        assert.equal(result.message, 'Water bill not found');
    });

    await t.test('inquireBill should handle invalid response', async (t) => {
        mockFetch(t, async () => mockResponse({
            text: '<Response>Invalid</Response>'
        }));

        const result = await adapter.inquireBill('123456');

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'INVALID_RESPONSE');
    });

    await t.test('inquireBill should handle timeout', async (t) => {
        mockFetch(t, async () => {
            throw timeoutError();
        });

        const result = await adapter.inquireBill('123456');

        assert.equal(result.success, false);
        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('inquireBill should handle AbortError', async (t) => {
        mockFetch(t, async () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            throw error;
        });

        const result = await adapter.inquireBill('123456');

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('inquireBill should rethrow unexpected errors', async (t) => {
        mockFetch(t, async () => {
            throw networkError();
        });

        await assert.rejects(
            adapter.inquireBill('123456'),
            /Network connection failed/
        );
    });

    await t.test('sendPayment should return successful payment', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(url, 'https://aquaco.test');
            assert.equal(options.method, 'POST');
            assert.match(options.body, /BILL-100/);
            assert.match(options.body, /100/);

            return mockResponse({
                text: '<Status>SUCCESS</Status>'
            });
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, true);
        assert.equal(result.status, 'SUCCESS');
        assert.equal(result.paymentReference, 100);
        assert.equal(result.billerReference, 'BILL-100');
        assert.equal(result.errorCode, null);
    });

    await t.test('sendPayment should reject amount exceeding bill amount', async () => {
        const result = await adapter.sendPayment({
            ...paymentData,
            amount: 200,
            billAmount: 150
        });

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'AMOUNT_EXCEEDS_BILL');
        assert.equal(result.paymentReference, 100);
    });

    await t.test('sendPayment should handle HTTP failure', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 500
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'PAYMENT_REQUEST_FAILED');
    });

    await t.test('sendPayment should handle insufficient bill response', async (t) => {
        mockFetch(t, async () => mockResponse({
            text: '<ErrorCode>INSUFFICIENT_BILL</ErrorCode>'
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'AMOUNT_EXCEEDS_BILL');
    });

    await t.test('sendPayment should handle rejected payment', async (t) => {
        mockFetch(t, async () => mockResponse({
            text: '<Status>FAILED</Status>'
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'PAYMENT_REJECTED');
        assert.equal(result.message, 'AquaCo rejected the payment');
    });

    await t.test('sendPayment should handle timeout', async (t) => {
        mockFetch(t, async () => {
            throw timeoutError();
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
        assert.equal(result.paymentReference, 100);
    });

    await t.test('sendPayment should handle AbortError', async (t) => {
        mockFetch(t, async () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            throw error;
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('sendPayment should rethrow unexpected errors', async (t) => {
        mockFetch(t, async () => {
            throw networkError();
        });

        await assert.rejects(
            adapter.sendPayment(paymentData),
            /Network connection failed/
        );
    });
});

// =====================================================
// ElectroCoAdapter Tests - API V2
// =====================================================

test('ElectroCoAdapter Tests', async (t) => {
    const SECRET_KEY = 'mock-secret';

    const adapter = new ElectroCoAdapter(
        'https://electroco.test',
        'electro-key',
        SECRET_KEY
    );

    const expectedSignature = (method, path, body = '') => {
        const payload = `${method}\n${path}\n${body}`;

        return crypto
            .createHmac('sha256', SECRET_KEY)
            .update(payload)
            .digest('hex');
    };

    await t.test('constructor should set provided configuration', () => {
        assert.equal(adapter.baseURL, 'https://electroco.test');
        assert.equal(adapter.apiKey, 'electro-key');
        assert.equal(adapter.secretKey, SECRET_KEY);
    });

    await t.test('constructor should use default configuration', () => {
        const defaultAdapter = new ElectroCoAdapter();

        assert.equal(
            defaultAdapter.baseURL,
            'http://localhost:5001/electroco'
        );

        assert.equal(defaultAdapter.apiKey, 'mock-key');

        assert.equal(
            defaultAdapter.secretKey,
            process.env.ELECTROCO_API_SECRET || 'mock-secret'
        );
    });

    await t.test('generateSignature should generate valid HMAC SHA256', () => {
        const body = '{"meter_id":"METER-123"}';

        const signature = adapter.generateSignature(
            'POST',
            '/payments',
            body
        );

        assert.equal(
            signature,
            expectedSignature('POST', '/payments', body)
        );

        assert.match(signature, /^[a-f0-9]{64}$/);
    });

    await t.test('getHeaders should include authentication and signature', () => {
        const body = '{"meter_id":"METER-123"}';

        const headers = adapter.getHeaders(
            'POST',
            '/payments',
            body
        );

        assert.equal(headers.Authorization, 'Bearer electro-key');
        assert.equal(headers['Content-Type'], 'application/json');

        assert.equal(
            headers['X-ElectroCo-Signature'],
            expectedSignature('POST', '/payments', body)
        );
    });

    await t.test('getSignaturePath should include base URL path', () => {
        const adapterWithBasePath = new ElectroCoAdapter(
            'https://electroco.test/electroco',
            'electro-key',
            SECRET_KEY
        );

        assert.equal(
            adapterWithBasePath.getSignaturePath('/payments'),
            '/electroco/payments'
        );

        assert.equal(
            adapterWithBasePath.getSignaturePath('/bills/METER-123'),
            '/electroco/bills/METER-123'
        );
    });

    await t.test('inquireBill should return successful inquiry', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(
                url,
                'https://electroco.test/bills/METER-123'
            );

            assert.equal(options.method, 'GET');
            assert.equal(
                options.headers.Authorization,
                'Bearer electro-key'
            );

            assert.equal(
                options.headers['X-ElectroCo-Signature'],
                expectedSignature('GET', '/bills/METER-123')
            );

            return mockResponse({
                json: {
                    meter_id: 'METER-123',
                    bill_reference: 'ELECTRO-REF',
                    amount_in_piasters: 30000,
                    customer_name: 'Test Customer',
                    status: 'valid'
                }
            });
        });

        const result = await adapter.inquireBill('METER-123');

        assert.equal(result.success, true);
        assert.equal(result.status, 'SUCCESS');
        assert.equal(result.billerReference, 'ELECTRO-REF');
        assert.equal(result.amount, 300);
        assert.equal(result.customerName, 'Test Customer');
        assert.equal(result.paymentReference, null);
        assert.equal(result.errorCode, null);
    });

    await t.test('inquireBill should encode meter number', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(
                url,
                'https://electroco.test/bills/METER%20123'
            );

            assert.equal(
                options.headers['X-ElectroCo-Signature'],
                expectedSignature('GET', '/bills/METER%20123')
            );

            return mockResponse({
                json: {
                    meter_id: 'METER 123',
                    bill_reference: 'REF',
                    amount_in_piasters: 10000,
                    customer_name: 'Test Customer',
                    status: 'valid'
                }
            });
        });

        const result = await adapter.inquireBill('METER 123');

        assert.equal(result.success, true);
        assert.equal(result.amount, 100);
        assert.equal(result.billerReference, 'REF');
    });

    await t.test('inquireBill should handle HTTP failure', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 404,
            json: {
                message: 'Bill not found',
                error_code: 'NOT_FOUND'
            }
        }));

        const result = await adapter.inquireBill('METER-123');

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.message, 'Bill not found');
        assert.equal(result.errorCode, 'NOT_FOUND');
    });

    await t.test('inquireBill should use default error values', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 500,
            json: {}
        }));

        const result = await adapter.inquireBill('METER-123');

        assert.equal(result.message, 'Bill inquiry failed');
        assert.equal(result.errorCode, 'INQUIRY_FAILED');
    });

    await t.test('inquireBill should handle timeout', async (t) => {
        mockFetch(t, async () => {
            throw timeoutError();
        });

        const result = await adapter.inquireBill('METER-123');

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('inquireBill should handle AbortError', async (t) => {
        mockFetch(t, async () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            throw error;
        });

        const result = await adapter.inquireBill('METER-123');

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('inquireBill should rethrow unexpected errors', async (t) => {
        mockFetch(t, async () => {
            throw networkError();
        });

        await assert.rejects(
            adapter.inquireBill('METER-123'),
            /Network connection failed/
        );
    });

    await t.test('sendPayment should return successful payment', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(url, 'https://electroco.test/payments');
            assert.equal(options.method, 'POST');

            const body = JSON.parse(options.body);

            assert.equal(body.meter_id, 'METER-123');
            assert.equal(body.amount_in_piasters, 10000);
            assert.equal(body.reference_id, 100);

            assert.equal(body.meterNumber, undefined);
            assert.equal(body.amount, undefined);
            assert.equal(body.reference, undefined);

            assert.equal(
                options.headers['X-ElectroCo-Signature'],
                expectedSignature('POST', '/payments', options.body)
            );

            return mockResponse({
                json: {
                    status: 'success',
                    transaction_id: 'TX-100'
                }
            });
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, true);
        assert.equal(result.status, 'SUCCESS');
        assert.equal(result.paymentReference, 100);
        assert.equal(result.billerReference, 'TX-100');
        assert.equal(result.errorCode, null);
    });

    await t.test('sendPayment should convert pounds to piasters', async (t) => {
        mockFetch(t, async (url, options) => {
            const body = JSON.parse(options.body);

            assert.equal(body.amount_in_piasters, 10000);

            return mockResponse({
                json: {
                    status: 'success',
                    transaction_id: 'TX-100'
                }
            });
        });

        const result = await adapter.sendPayment({
            ...paymentData,
            amount: 100
        });

        assert.equal(result.success, true);
    });

    await t.test('sendPayment should round converted amount to integer piasters', async (t) => {
        mockFetch(t, async (url, options) => {
            const body = JSON.parse(options.body);

            assert.equal(body.amount_in_piasters, 10001);
            assert.equal(Number.isInteger(body.amount_in_piasters), true);

            return mockResponse({
                json: {
                    status: 'success',
                    transaction_id: 'TX-101'
                }
            });
        });

        const result = await adapter.sendPayment({
            ...paymentData,
            amount: 100.01
        });

        assert.equal(result.success, true);
    });

    await t.test('sendPayment should handle HTTP failure', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 400,
            json: {
                message: 'Rejected',
                error_code: 'INVALID_PAYMENT',
                transaction_id: 'TX-ERR'
            }
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'INVALID_PAYMENT');
        assert.equal(result.billerReference, 'TX-ERR');
    });

    await t.test('sendPayment should handle unsuccessful API status', async (t) => {
        mockFetch(t, async () => mockResponse({
            json: {
                status: 'failed',
                message: 'Payment declined',
                error_code: 'DECLINED'
            }
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'DECLINED');
        assert.equal(result.message, 'Payment declined');
    });

    await t.test('sendPayment should use default error values', async (t) => {
        mockFetch(t, async () => mockResponse({
            json: {
                status: 'failed'
            }
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.errorCode, 'PAYMENT_REJECTED');
        assert.equal(result.message, 'ElectroCo rejected payment');
    });

    await t.test('sendPayment should handle timeout', async (t) => {
        mockFetch(t, async () => {
            throw timeoutError();
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
        assert.equal(result.paymentReference, 100);
        assert.equal(result.billerReference, null);
    });

    await t.test('sendPayment should handle AbortError', async (t) => {
        mockFetch(t, async () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            throw error;
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
    });

    await t.test('sendPayment should rethrow unexpected errors', async (t) => {
        mockFetch(t, async () => {
            throw networkError();
        });

        await assert.rejects(
            adapter.sendPayment(paymentData),
            /Network connection failed/
        );
    });
});

// =====================================================
// NetCoAdapter Tests
// =====================================================

test('NetCoAdapter Tests', async (t) => {
    const adapter = new NetCoAdapter();

    await t.test('createBatch should reject non-array input', async () => {
        await assert.rejects(
            adapter.createBatch('invalid'),
            /Payments list is required/
        );
    });

    await t.test('createBatch should reject empty array', async () => {
        await assert.rejects(
            adapter.createBatch([]),
            /Payments list is required/
        );
    });

    await t.test('createBatch should reject missing paymentId', async () => {
        await assert.rejects(
            adapter.createBatch([{
                accountNumber: 'ACC-1',
                amount: 100
            }]),
            /Invalid payment data/
        );
    });

    await t.test('createBatch should reject missing accountNumber', async () => {
        await assert.rejects(
            adapter.createBatch([{
                paymentId: 1,
                amount: 100
            }]),
            /Invalid payment data/
        );
    });

    await t.test('createBatch should reject invalid amount', async () => {
        await assert.rejects(
            adapter.createBatch([{
                paymentId: 1,
                accountNumber: 'ACC-1',
                amount: 'invalid'
            }]),
            /Invalid payment data/
        );
    });

    await t.test('createBatch should reject zero amount', async () => {
        await assert.rejects(
            adapter.createBatch([{
                paymentId: 1,
                accountNumber: 'ACC-1',
                amount: 0
            }]),
            /Invalid payment data/
        );
    });

    await t.test('createBatch should reject negative amount', async () => {
        await assert.rejects(
            adapter.createBatch([{
                paymentId: 1,
                accountNumber: 'ACC-1',
                amount: -10
            }]),
            /Invalid payment data/
        );
    });

    await t.test('createBatch should create valid CSV file', async () => {
        const payments = [
            {
                paymentId: 1,
                accountNumber: 'ACC-1',
                amount: 100
            },
            {
                paymentId: 2,
                accountNumber: 'ACC-2',
                amount: 200
            }
        ];

        const result = await adapter.createBatch(payments);

        assert.equal(result.success, true);
        assert.equal(result.status, 'READY');
        assert.equal(result.paymentCount, 2);
        assert.equal(result.errorCode, null);

        assert.match(result.fileName, /^netco-batch-\d+\.csv$/);

        assert.match(
            result.content,
            /PaymentReference,AccountNumber,Amount/
        );

        assert.match(result.content, /1,ACC-1,100/);
        assert.match(result.content, /2,ACC-2,200/);
    });

    await t.test('createBatch should escape CSV special characters', async () => {
        const result = await adapter.createBatch([{
            paymentId: 1,
            accountNumber: 'ACC, "ONE"',
            amount: 100
        }]);

        assert.match(
            result.content,
            /"ACC, ""ONE"""/
        );
    });

    await t.test('createBatch should escape newline characters', async () => {
        const result = await adapter.createBatch([{
            paymentId: 1,
            accountNumber: 'ACC\nONE',
            amount: 100
        }]);

        assert.match(result.content, /"ACC\nONE"/);
    });

    await t.test('processBatchResult should reject non-string input', async () => {
        await assert.rejects(
            adapter.processBatchResult({}),
            /Invalid NetCo result file/
        );
    });

    await t.test('processBatchResult should reject empty input', async () => {
        await assert.rejects(
            adapter.processBatchResult('   '),
            /Invalid NetCo result file/
        );
    });

    await t.test('processBatchResult should reject missing headers', async () => {
        await assert.rejects(
            adapter.processBatchResult(
                'PaymentReference,TransactionReference\n1,TX-1'
            ),
            /Invalid NetCo CSV format/
        );
    });

    await t.test('processBatchResult should reject missing status header', async () => {
        await assert.rejects(
            adapter.processBatchResult(
                'PaymentReference,TransactionReference\n1,TX-1'
            ),
            /Invalid NetCo CSV format/
        );
    });

    await t.test('processBatchResult should parse successful result', async () => {
        const csv = [
            'PaymentReference,Status,TransactionReference',
            '100,SUCCESS,TX-100'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result.length, 1);
        assert.equal(result[0].success, true);
        assert.equal(result[0].status, 'SUCCESS');
        assert.equal(result[0].paymentReference, '100');
        assert.equal(result[0].billerReference, 'TX-100');
        assert.equal(result[0].errorCode, null);
    });

    await t.test('processBatchResult should parse failed result', async () => {
        const csv = [
            'PaymentReference,Status,TransactionReference',
            '200,FAILED,TX-200'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result[0].success, false);
        assert.equal(result[0].status, 'FAILED');
        assert.equal(result[0].paymentReference, '200');
        assert.equal(result[0].billerReference, 'TX-200');
        assert.equal(result[0].errorCode, 'PAYMENT_FAILED');
    });

    await t.test('processBatchResult should handle invalid payment reference', async () => {
        const csv = [
            'PaymentReference,Status,TransactionReference',
            ',SUCCESS,TX-1'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result[0].success, false);
        assert.equal(result[0].status, 'UNKNOWN');
        assert.equal(result[0].errorCode, 'INVALID_BATCH_RESULT');
    });

    await t.test('processBatchResult should handle unsupported status', async () => {
        const csv = [
            'PaymentReference,Status,TransactionReference',
            '100,PENDING,TX-100'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result[0].success, false);
        assert.equal(result[0].status, 'UNKNOWN');
        assert.equal(result[0].errorCode, 'INVALID_BATCH_RESULT');
    });

    await t.test('processBatchResult should support missing transaction header', async () => {
        const csv = [
            'PaymentReference,Status',
            '100,SUCCESS'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result[0].success, true);
        assert.equal(result[0].billerReference, null);
    });

    await t.test('processBatchResult should support CRLF line endings', async () => {
        const csv =
            'PaymentReference,Status,TransactionReference\r\n' +
            '100,SUCCESS,TX-100\r\n';

        const result = await adapter.processBatchResult(csv);

        assert.equal(result.length, 1);
        assert.equal(result[0].status, 'SUCCESS');
    });

    await t.test('processBatchResult should process multiple rows', async () => {
        const csv = [
            'PaymentReference,Status,TransactionReference',
            '100,SUCCESS,TX-100',
            '200,FAILED,TX-200',
            '300,PENDING,TX-300'
        ].join('\n');

        const result = await adapter.processBatchResult(csv);

        assert.equal(result.length, 3);
        assert.equal(result[0].status, 'SUCCESS');
        assert.equal(result[1].status, 'FAILED');
        assert.equal(result[2].status, 'UNKNOWN');
    });
});

// =====================================================
// TopUpNetAdapter Tests
// =====================================================

test('TopUpNetAdapter Tests', async (t) => {
    const adapter = new TopUpNetAdapter(
        'https://topupnet.test',
        'topup-key',
        'https://callback.test'
    );

    await t.test('constructor should set configuration', () => {
        assert.equal(adapter.baseURL, 'https://topupnet.test');
        assert.equal(adapter.apiKey, 'topup-key');
        assert.equal(adapter.callbackURL, 'https://callback.test');
    });

    await t.test('sendPayment should return pending on accepted request', async (t) => {
        mockFetch(t, async (url, options) => {
            assert.equal(url, 'https://topupnet.test/topups');
            assert.equal(options.method, 'POST');

            assert.equal(
                options.headers.Authorization,
                'Bearer topup-key'
            );

            const body = JSON.parse(options.body);

            assert.equal(body.phoneNumber, '01012345678');
            assert.equal(body.amount, 100);
            assert.equal(body.reference, 100);
            assert.equal(body.callbackUrl, 'https://callback.test');

            return mockResponse({
                json: {
                    status: 'accepted',
                    transactionId: 'TOPUP-TX-1'
                }
            });
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, true);
        assert.equal(result.status, 'PENDING');
        assert.equal(result.paymentReference, 100);
        assert.equal(result.billerReference, 'TOPUP-TX-1');
        assert.equal(result.errorCode, null);
    });

    await t.test('sendPayment should handle HTTP failure', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 400,
            json: {
                transactionId: 'TOPUP-ERR',
                message: 'Invalid request',
                errorCode: 'INVALID_REQUEST'
            }
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.errorCode, 'INVALID_REQUEST');
        assert.equal(result.billerReference, 'TOPUP-ERR');
    });

    await t.test('sendPayment should use default HTTP error values', async (t) => {
        mockFetch(t, async () => mockResponse({
            ok: false,
            status: 500,
            json: {}
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.errorCode, 'REQUEST_REJECTED');
        assert.equal(result.message, 'TopUpNet rejected the request');
    });

    await t.test('sendPayment should handle invalid response status', async (t) => {
        mockFetch(t, async () => mockResponse({
            json: {
                status: 'unknown',
                transactionId: 'TOPUP-2',
                message: 'Invalid response'
            }
        }));

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.errorCode, 'INVALID_RESPONSE');
        assert.equal(result.billerReference, 'TOPUP-2');
    });

    await t.test('sendPayment should handle timeout', async (t) => {
        mockFetch(t, async () => {
            throw timeoutError();
        });

        const result = await adapter.sendPayment(paymentData);

        assert.equal(result.success, false);
        assert.equal(result.status, 'UNKNOWN');
        assert.equal(result.errorCode, 'TIMEOUT');
        assert.equal(result.paymentReference, 100);
    });

    await t.test('sendPayment should rethrow unexpected errors', async (t) => {
        mockFetch(t, async () => {
            throw networkError();
        });

        await assert.rejects(
            adapter.sendPayment(paymentData),
            /Network connection failed/
        );
    });

    await t.test('handleCallback should reject missing reference', async () => {
        const result = await adapter.handleCallback({
            status: 'success',
            transactionId: 'TX-1'
        });

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.errorCode, 'INVALID_CALLBACK');
        assert.equal(result.paymentReference, null);
    });

    await t.test('handleCallback should reject missing status', async () => {
        const result = await adapter.handleCallback({
            reference: 100,
            transactionId: 'TX-1'
        });

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'INVALID_CALLBACK');
        assert.equal(result.paymentReference, 100);
    });

    await t.test('handleCallback should reject empty callback', async () => {
        const result = await adapter.handleCallback({});

        assert.equal(result.success, false);
        assert.equal(result.errorCode, 'INVALID_CALLBACK');
    });

    await t.test('handleCallback should process successful callback', async () => {
        const result = await adapter.handleCallback({
            reference: 100,
            status: 'success',
            transactionId: 'TX-100'
        });

        assert.equal(result.success, true);
        assert.equal(result.status, 'SUCCESS');
        assert.equal(result.paymentReference, 100);
        assert.equal(result.billerReference, 'TX-100');
        assert.equal(result.errorCode, null);
    });

    await t.test('handleCallback should process failed callback', async () => {
        const result = await adapter.handleCallback({
            reference: 200,
            status: 'failed',
            transactionId: 'TX-200'
        });

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.paymentReference, 200);
        assert.equal(result.billerReference, 'TX-200');
        assert.equal(result.errorCode, 'TOPUP_FAILED');
    });

    await t.test('handleCallback should handle unsupported status', async () => {
        const result = await adapter.handleCallback({
            reference: 300,
            status: 'pending',
            transactionId: 'TX-300'
        });

        assert.equal(result.success, false);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.errorCode, 'INVALID_CALLBACK_STATUS');
    });

    await t.test('handleCallback should allow missing transactionId', async () => {
        const result = await adapter.handleCallback({
            reference: 400,
            status: 'success'
        });

        assert.equal(result.success, true);
        assert.equal(result.billerReference, null);
    });
});

// =====================================================
// BillerAdapterFactory Tests
// =====================================================

test('BillerAdapterFactory Tests', async (t) => {
    const originalEnv = {
        ELECTROCO_BASE_URL: process.env.ELECTROCO_BASE_URL,
        ELECTROCO_API_KEY: process.env.ELECTROCO_API_KEY,
        ELECTROCO_API_SECRET: process.env.ELECTROCO_API_SECRET,
        AQUACO_BASE_URL: process.env.AQUACO_BASE_URL,
        AQUACO_API_KEY: process.env.AQUACO_API_KEY,
        TOPUPNET_BASE_URL: process.env.TOPUPNET_BASE_URL,
        TOPUPNET_API_KEY: process.env.TOPUPNET_API_KEY,
        NETCO_BASE_URL: process.env.NETCO_BASE_URL,
        NETCO_API_KEY: process.env.NETCO_API_KEY
    };

    t.after(() => {
        for (const [key, value] of Object.entries(originalEnv)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    });

    await t.test('create should return ElectroCoAdapter', () => {
        process.env.ELECTROCO_BASE_URL = 'https://electro.test';
        process.env.ELECTROCO_API_KEY = 'electro-key';
        process.env.ELECTROCO_API_SECRET = 'factory-secret';

        const adapter = BillerAdapterFactory.create('ElectroCo');

        assert.ok(adapter instanceof ElectroCoAdapter);
        assert.equal(adapter.baseURL, 'https://electro.test');
        assert.equal(adapter.apiKey, 'electro-key');
        assert.equal(adapter.secretKey, 'factory-secret');
    });

    await t.test('create should return AquaCoAdapter', () => {
        process.env.AQUACO_BASE_URL = 'https://aqua.test';
        process.env.AQUACO_API_KEY = 'aqua-key';

        const adapter = BillerAdapterFactory.create('AquaCo');

        assert.ok(adapter instanceof AquaCoAdapter);
        assert.equal(adapter.baseURL, 'https://aqua.test');
        assert.equal(adapter.apiKey, 'aqua-key');
    });

    await t.test('create should return TopUpNetAdapter', () => {
        process.env.TOPUPNET_BASE_URL = 'https://topup.test';
        process.env.TOPUPNET_API_KEY = 'topup-key';

        const adapter = BillerAdapterFactory.create('TopUpNet');

        assert.ok(adapter instanceof TopUpNetAdapter);
        assert.equal(adapter.baseURL, 'https://topup.test');
        assert.equal(adapter.apiKey, 'topup-key');
    });

    await t.test('create should return NetCoAdapter', () => {
        const adapter = BillerAdapterFactory.create('NetCo');

        assert.ok(adapter instanceof NetCoAdapter);
    });

    await t.test('create should reject unsupported biller', () => {
        assert.throws(
            () => BillerAdapterFactory.create('UnknownBiller'),
            /Unsupported Biller: UnknownBiller/
        );
    });
});
