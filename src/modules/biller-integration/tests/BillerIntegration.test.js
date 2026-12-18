
const test = require('node:test');
const assert = require('node:assert/strict');

const BillerIntegrationUseCases = require(
    '../business/use-cases/BillerIntegrationUseCases'
);

const createBillerIntegrationController = require(
    '../presentation/controllers/BillerIntegrationController'
);

const createBillerIntegrationRoutes = require(
    '../presentation/routes/BillerIntegrationRoutes'
);

// =====================================================
// SHARED MOCKS
// =====================================================

function createMocks() {
    const calls = [];

    const payment = {
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'FundsHeld'
    };

    const paymentUseCases = {
        getPaymentWithBiller: async (id) => {
            calls.push(['getPaymentWithBiller', id]);
            return { ...payment };
        },

        transitionPayment: async (id, action) => {
            calls.push(['transitionPayment', id, action]);

            const statusMap = {
                sendToBiller: 'SentToBiller',
                complete: 'Completed',
                fail: 'Failed',
                refund: 'Refunded',
                markUnknown: 'Unknown'
            };

            if (statusMap[action]) {
                payment.status = statusMap[action];
            }

            return { ...payment };
        }
    };

    const createAdapter = (name) => ({
        inquireBill: async (...args) => {
            calls.push([`${name}.inquireBill`, ...args]);
            return { success: true, biller: name };
        },

        sendPayment: async (...args) => {
            calls.push([`${name}.sendPayment`, ...args]);
            return { status: 'SUCCESS', transactionId: 'TX-1' };
        },

        createBatchFile: async (...args) => {
            calls.push([`${name}.createBatchFile`, ...args]);
            return { success: true };
        },

        processBatchResult: async (...args) => {
            calls.push([`${name}.processBatchResult`, ...args]);
            return { success: true };
        }
    });

    // Keep the original mock names for existing tests.
    const adapters = {
        electroCoAdapter: createAdapter('ElectroCo'),
        aquaCoAdapter: createAdapter('AquaCo'),
        topUpNetAdapter: createAdapter('TopUpNet'),
        netCoAdapter: createAdapter('NetCo')
    };

    // Pass adapters using the new dynamic Registry structure.
    const useCases = new BillerIntegrationUseCases({
        adapters: {
            ElectroCo: adapters.electroCoAdapter,
            AquaCo: adapters.aquaCoAdapter,
            TopUpNet: adapters.topUpNetAdapter,
            NetCo: adapters.netCoAdapter
        },
        paymentUseCases
    });

    return {
        useCases,
        paymentUseCases,
        adapters,
        calls,
        payment
    };
}

// =====================================================
// 1. USE CASES TESTS
// =====================================================

// Constructor

test('UseCases - constructor rejects missing paymentUseCases', () => {
    assert.throws(
        () => new BillerIntegrationUseCases({
            adapters: {
                ElectroCo: {},
                AquaCo: {},
                TopUpNet: {},
                NetCo: {}
            }
        }),
        /Payment Use Cases are required/
    );
});

test('UseCases - constructor rejects missing adapter', () => {
    assert.throws(
        () => new BillerIntegrationUseCases({
            paymentUseCases: {},
            adapters: {
                ElectroCo: {},
                AquaCo: {},
                TopUpNet: {},
                NetCo: null
            }
        }),
        /NetCo Adapter is required/
    );
});

test('UseCases - constructor succeeds with all dependencies', () => {
    const { useCases } = createMocks();

    assert.ok(useCases instanceof BillerIntegrationUseCases);
});

// getAdapterByBillerName

test('UseCases - returns correct adapter for each biller', () => {
    const { useCases, adapters } = createMocks();

    assert.equal(
        useCases.getAdapterByBillerName('AquaCo'),
        adapters.aquaCoAdapter
    );

    assert.equal(
        useCases.getAdapterByBillerName('ElectroCo'),
        adapters.electroCoAdapter
    );

    assert.equal(
        useCases.getAdapterByBillerName('TopUpNet'),
        adapters.topUpNetAdapter
    );

    assert.equal(
        useCases.getAdapterByBillerName('NetCo'),
        adapters.netCoAdapter
    );
});

test('UseCases - rejects unsupported biller', () => {
    const { useCases } = createMocks();

    assert.throws(
        () => useCases.getAdapterByBillerName('Unknown'),
        /No adapter found/
    );
});

// getPaymentBiller

test('UseCases - getPaymentBiller returns payment', async () => {
    const { useCases } = createMocks();

    const result = await useCases.getPaymentBiller(101);

    assert.equal(result.paymentId, 101);
    assert.equal(result.type, 'BILL_PAYMENT');
});

test('UseCases - getPaymentBiller rejects missing payment ID', async () => {
    const { useCases } = createMocks();

    await assert.rejects(
        () => useCases.getPaymentBiller(null),
        /Payment ID is required/
    );
});

test('UseCases - getPaymentBiller rejects nonexistent payment', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => null;

    await assert.rejects(
        () => useCases.getPaymentBiller(999),
        /Payment not found/
    );
});

test('UseCases - getPaymentBiller rejects non bill payment', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'TOP_UP',
        billerName: 'AquaCo'
    });

    await assert.rejects(
        () => useCases.getPaymentBiller(101),
        /Only bill payments are supported/
    );
});

test('UseCases - getPaymentBiller rejects missing biller name', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: null
    });

    await assert.rejects(
        () => useCases.getPaymentBiller(101),
        /Biller name not found/
    );
});

// inquireBill

test('UseCases - inquireBill calls selected adapter', async () => {
    const { useCases, calls } = createMocks();

    const inquiryData = {
        accountNumber: '12345'
    };

    const result = await useCases.inquireBill(
        'AquaCo',
        inquiryData
    );

    assert.deepEqual(result, {
        success: true,
        biller: 'AquaCo'
    });

    assert.ok(
        calls.some(call =>
            call[0] === 'AquaCo.inquireBill' &&
            call[1] === inquiryData
        )
    );
});

test('UseCases - inquireBill rejects unsupported biller', async () => {
    const { useCases } = createMocks();

    await assert.rejects(
        () => useCases.inquireBill('Unknown', {}),
        /No adapter found/
    );
});

// sendPayment

test('UseCases - sendPayment rejects payment not found', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => null;

    await assert.rejects(
        () => useCases.sendPayment(101, {}),
        /Payment not found/
    );
});

test('UseCases - sendPayment rejects payment not FundsHeld', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Initiated'
    });

    await assert.rejects(
        () => useCases.sendPayment(101, {}),
        /Payment must be FundsHeld/
    );
});

test('UseCases - sendPayment handles SUCCESS', async () => {
    const { useCases, calls } = createMocks();

    const result = await useCases.sendPayment(101, {
        amount: 100
    });

    assert.equal(result.status, 'SUCCESS');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'sendToBiller'
        )
    );

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'complete'
        )
    );
});

test('UseCases - sendPayment passes paymentId to adapter', async () => {
    const { useCases, calls } = createMocks();

    await useCases.sendPayment(101, {
        amount: 100
    });

    const adapterCall = calls.find(
        call => call[0] === 'AquaCo.sendPayment'
    );

    assert.equal(adapterCall[1].paymentId, 101);
});

test('UseCases - sendPayment handles adapter communication error', async () => {
    const { useCases, adapters, calls } = createMocks();

    adapters.aquaCoAdapter.sendPayment = async () => {
        throw new Error('Network error');
    };

    const result = await useCases.sendPayment(101, {});

    assert.equal(result.status, 'UNKNOWN');
    assert.equal(result.errorCode, 'COMMUNICATION_ERROR');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'markUnknown'
        )
    );
});

test('UseCases - sendPayment handles FAILED and refunds payment', async () => {
    const { useCases, adapters, calls } = createMocks();

    adapters.aquaCoAdapter.sendPayment = async () => ({
        status: 'FAILED'
    });

    const result = await useCases.sendPayment(101, {});

    assert.equal(result.status, 'FAILED');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'fail'
        )
    );

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'refund'
        )
    );
});

test('UseCases - sendPayment handles UNKNOWN response', async () => {
    const { useCases, adapters, calls } = createMocks();

    adapters.aquaCoAdapter.sendPayment = async () => ({
        status: 'UNKNOWN'
    });

    const result = await useCases.sendPayment(101, {});

    assert.equal(result.status, 'UNKNOWN');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'markUnknown'
        )
    );
});

test('UseCases - sendPayment handles unexpected adapter status', async () => {
    const { useCases, adapters, calls } = createMocks();

    adapters.aquaCoAdapter.sendPayment = async () => ({
        status: 'PENDING'
    });

    const result = await useCases.sendPayment(101, {});

    assert.equal(result.status, 'UNKNOWN');
    assert.equal(
        result.errorCode,
        'UNEXPECTED_BILLER_RESPONSE'
    );

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'markUnknown'
        )
    );
});

// retryPayment

test('UseCases - retryPayment rejects payment not found', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => null;

    await assert.rejects(
        () => useCases.retryPayment(101, {}),
        /Payment not found/
    );
});

test('UseCases - retryPayment rejects payment not Unknown', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'FundsHeld'
    });

    await assert.rejects(
        () => useCases.retryPayment(101, {}),
        /Only Unknown payments/
    );
});

test('UseCases - retryPayment handles SUCCESS', async () => {
    const { useCases, paymentUseCases, calls } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    const result = await useCases.retryPayment(101, {});

    assert.equal(result.status, 'SUCCESS');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'complete'
        )
    );
});

test('UseCases - retryPayment handles FAILED and refunds', async () => {
    const { useCases, paymentUseCases, adapters, calls } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    adapters.aquaCoAdapter.sendPayment = async () => ({
        status: 'FAILED'
    });

    const result = await useCases.retryPayment(101, {});

    assert.equal(result.status, 'FAILED');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'fail'
        )
    );

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'refund'
        )
    );
});

test('UseCases - retryPayment returns other statuses without transition', async () => {
    const { useCases, paymentUseCases, adapters, calls } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    adapters.aquaCoAdapter.sendPayment = async () => ({
        status: 'PENDING'
    });

    const result = await useCases.retryPayment(101, {});

    assert.equal(result.status, 'PENDING');

    assert.equal(
        calls.some(call =>
            call[0] === 'transitionPayment'
        ),
        false
    );
});

// handleCallback

test('UseCases - handleCallback rejects payment not found', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => null;

    await assert.rejects(
        () => useCases.handleCallback(101, {}),
        /Payment not found/
    );
});

test('UseCases - handleCallback rejects payment not Unknown', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'FundsHeld'
    });

    await assert.rejects(
        () => useCases.handleCallback(101, {
            status: 'SUCCESS'
        }),
        /Callback cannot be processed for payment status: FundsHeld/
    );
});

test('UseCases - handleCallback handles SUCCESS', async () => {
    const { useCases, paymentUseCases, calls } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    const result = await useCases.handleCallback(101, {
        status: 'SUCCESS'
    });

    assert.deepEqual(result, {
        success: true,
        ignored: false,
        paymentId: 101,
        status: 'SUCCESS'
    });

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'complete'
        )
    );
});

test('UseCases - handleCallback handles FAILED and refunds', async () => {
    const { useCases, paymentUseCases, calls } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    const result = await useCases.handleCallback(101, {
        status: 'FAILED'
    });

    assert.equal(result.status, 'FAILED');

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'fail'
        )
    );

    assert.ok(
        calls.some(call =>
            call[0] === 'transitionPayment' &&
            call[2] === 'refund'
        )
    );
});

test('UseCases - handleCallback rejects invalid status', async () => {
    const { useCases, paymentUseCases } = createMocks();

    paymentUseCases.getPaymentWithBiller = async () => ({
        paymentId: 101,
        type: 'BILL_PAYMENT',
        billerName: 'AquaCo',
        status: 'Unknown'
    });

    await assert.rejects(
        () => useCases.handleCallback(101, {
            status: 'PENDING'
        }),
        /Invalid callback status/
    );
});

// Batch methods

test('UseCases - createBatchFile rejects unsupported adapter', async () => {
    const { useCases, adapters } = createMocks();

    delete adapters.netCoAdapter.createBatchFile;

    await assert.rejects(
        () => useCases.createBatchFile('NetCo', []),
        /Batch file creation is not supported/
    );
});

test('UseCases - createBatchFile calls adapter', async () => {
    const { useCases, calls } = createMocks();

    const payments = [{ paymentId: 1, amount: 100 }];

    const result = await useCases.createBatchFile(
        'NetCo',
        payments
    );

    assert.deepEqual(result, { success: true });

    assert.ok(
        calls.some(call =>
            call[0] === 'NetCo.createBatchFile' &&
            call[1] === payments
        )
    );
});

test('UseCases - processBatchResult rejects unsupported adapter', async () => {
    const { useCases, adapters } = createMocks();

    delete adapters.netCoAdapter.processBatchResult;

    await assert.rejects(
        () => useCases.processBatchResult('NetCo', 'result'),
        /Batch result processing is not supported/
    );
});

test('UseCases - processBatchResult calls adapter', async () => {
    const { useCases, calls } = createMocks();

    const batchResult = 'PaymentReference,Status\n1,SUCCESS';

    const result = await useCases.processBatchResult(
        'NetCo',
        batchResult
    );

    assert.deepEqual(result, { success: true });

    assert.ok(
        calls.some(call =>
            call[0] === 'NetCo.processBatchResult' &&
            call[1] === batchResult
        )
    );
});

// =====================================================
// 2. CONTROLLER TESTS
// =====================================================

function createMockResponse() {
    return {
        statusCode: null,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };
}

function createController(t, overrides = {}) {
    const methods = [
        'inquireBill',
        'sendPayment',
        'retryPayment',
        'handleCallback',
        'createBatchFile',
        'processBatchResult'
    ];

    for (const method of methods) {
        t.mock.method(
            BillerIntegrationUseCases.prototype,
            method,
            overrides[method] || (async () => ({ success: true }))
        );
    }

    return createBillerIntegrationController({
        getPaymentWithBiller: async () => null,
        transitionPayment: async () => null
    });
}

test('Controller - rejects missing paymentUseCases', () => {
    assert.throws(
        () => createBillerIntegrationController(null),
        /Payment Use Cases are required/
    );
});

test('Controller - inquireBill returns 200 and result', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        inquireBill: async (...args) => {
            receivedArgs = args;
            return { success: true, amount: 100 };
        }
    });

    const req = {
        params: { billerName: 'AquaCo' },
        body: { accountNumber: '12345' }
    };

    const res = createMockResponse();

    await controller.inquireBill(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
        success: true,
        amount: 100
    });

    assert.equal(receivedArgs[0], 'AquaCo');
    assert.deepEqual(receivedArgs[1], req.body);
});

test('Controller - inquireBill handles errors with 400', async (t) => {
    const controller = createController(t, {
        inquireBill: async () => {
            throw new Error('Inquiry failed');
        }
    });

    const res = createMockResponse();

    await controller.inquireBill(
        {
            params: { billerName: 'AquaCo' },
            body: {}
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, {
        success: false,
        message: 'Inquiry failed'
    });
});

test('Controller - sendPayment converts paymentId to Number', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        sendPayment: async (...args) => {
            receivedArgs = args;
            return { status: 'SUCCESS' };
        }
    });

    const req = {
        params: { paymentId: '101' },
        body: { amount: 100 }
    };

    const res = createMockResponse();

    await controller.sendPayment(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(receivedArgs[0], 101);
    assert.deepEqual(receivedArgs[1], req.body);
});

test('Controller - sendPayment handles errors', async (t) => {
    const controller = createController(t, {
        sendPayment: async () => {
            throw new Error('Payment failed');
        }
    });

    const res = createMockResponse();

    await controller.sendPayment(
        {
            params: { paymentId: '101' },
            body: {}
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Payment failed');
});

test('Controller - retryPayment passes paymentId, body and attemptNumber', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        retryPayment: async (...args) => {
            receivedArgs = args;
            return { status: 'SUCCESS' };
        }
    });

    const req = {
        params: { paymentId: '101' },
        body: {
            amount: 100,
            attemptNumber: '2'
        }
    };

    const res = createMockResponse();

    await controller.retryPayment(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(receivedArgs[0], 101);
    assert.deepEqual(receivedArgs[1], req.body);
    assert.equal(receivedArgs[2], 2);
});

test('Controller - retryPayment handles errors', async (t) => {
    const controller = createController(t, {
        retryPayment: async () => {
            throw new Error('Retry failed');
        }
    });

    const res = createMockResponse();

    await controller.retryPayment(
        {
            params: { paymentId: '101' },
            body: { attemptNumber: 1 }
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Retry failed');
});

test('Controller - handleCallback passes billerName and body', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        handleCallback: async (...args) => {
            receivedArgs = args;
            return { success: true };
        }
    });

    const req = {
        params: { billerName: 'AquaCo' },
        body: { status: 'SUCCESS' }
    };

    const res = createMockResponse();

    await controller.handleCallback(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(receivedArgs[0], 'AquaCo');
    assert.deepEqual(receivedArgs[1], req.body);
});

test('Controller - handleCallback handles errors', async (t) => {
    const controller = createController(t, {
        handleCallback: async () => {
            throw new Error('Callback failed');
        }
    });

    const res = createMockResponse();

    await controller.handleCallback(
        {
            params: { billerName: 'AquaCo' },
            body: {}
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Callback failed');
});

test('Controller - createBatchFile passes payments to use case', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        createBatchFile: async (...args) => {
            receivedArgs = args;
            return { success: true };
        }
    });

    const payments = [{ paymentId: 1, amount: 100 }];
    const res = createMockResponse();

    await controller.createBatchFile(
        { body: { payments } },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(receivedArgs[0], payments);
});

test('Controller - createBatchFile handles errors', async (t) => {
    const controller = createController(t, {
        createBatchFile: async () => {
            throw new Error('Batch creation failed');
        }
    });

    const res = createMockResponse();

    await controller.createBatchFile(
        { body: { payments: [] } },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Batch creation failed');
});

test('Controller - processBatchResult wraps result in response', async (t) => {
    let receivedArgs;

    const controller = createController(t, {
        processBatchResult: async (...args) => {
            receivedArgs = args;
            return [{ paymentId: 1, success: true }];
        }
    });

    const resultData = 'PaymentReference,Status\n1,SUCCESS';
    const res = createMockResponse();

    await controller.processBatchResult(
        { body: { resultData } },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, {
        success: true,
        results: [{ paymentId: 1, success: true }]
    });

    assert.equal(receivedArgs[0], resultData);
});

test('Controller - processBatchResult handles errors', async (t) => {
    const controller = createController(t, {
        processBatchResult: async () => {
            throw new Error('Batch result failed');
        }
    });

    const res = createMockResponse();

    await controller.processBatchResult(
        { body: { resultData: 'invalid' } },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Batch result failed');
});

// =====================================================
// 3. ROUTES TESTS
// =====================================================

function createFakeController() {
    return {
        inquireBill: () => {},
        sendPayment: () => {},
        retryPayment: () => {},
        handleCallback: () => {},
        createBatchFile: () => {},
        processBatchResult: () => {}
    };
}

test('Routes - returns an Express router', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    assert.ok(router);
    assert.ok(Array.isArray(router.stack));
});

test('Routes - registers all six POST routes', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const routes = router.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: layer.route.methods
        }));

    assert.equal(routes.length, 6);

    for (const route of routes) {
        assert.equal(route.methods.post, true);
    }
});

test('Routes - registers inquire route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/inquire/:billerName'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.inquireBill
    );
});

test('Routes - registers send payment route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/payments/:paymentId/send'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.sendPayment
    );
});

test('Routes - registers retry payment route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/payments/:paymentId/retry'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.retryPayment
    );
});

test('Routes - registers callback route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/callbacks/:billerName'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.handleCallback
    );
});

test('Routes - registers NetCo batch route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/netco/batch'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.createBatchFile
    );
});

test('Routes - registers NetCo batch results route with correct handler', () => {
    const controller = createFakeController();
    const router = createBillerIntegrationRoutes(controller);

    const route = router.stack.find(
        layer => layer.route?.path === '/netco/batch/results'
    );

    assert.ok(route);
    assert.equal(
        route.route.stack[0].handle,
        controller.processBatchResult
    );
});
