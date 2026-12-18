
const test = require('node:test');
const assert = require('node:assert/strict');

// Real classes
const TopUpNetAdapter = require(
    '../modules/biller-integration/business/classes/TopUpNetAdapter'
);

const BillerIntegrationUseCases = require(
    '../modules/biller-integration/business/use-cases/BillerIntegrationUseCases'
);

// Create a deferred promise for concurrency testing
const createDeferred = () => {
    let resolve;

    const promise = new Promise((res) => {
        resolve = res;
    });

    return { promise, resolve };
};

// Create test environment
const createTestEnvironment = ({ pauseCompletion = false } = {}) => {

    const payment = {
        paymentId: 'payment-123',
        type: 'BILL_PAYMENT',
        billerName: 'TopUpNet',
        status: 'SentToBiller'
    };

    let completeCalls = 0;

    const completionStarted = createDeferred();
    const completionGate = createDeferred();

    // Fake Payment Use Cases
    const paymentUseCases = {

        getPaymentWithBiller: async (paymentId) => {
            if (paymentId !== payment.paymentId) {
                throw new Error('Payment not found');
            }

            return payment;
        },

        transitionPayment: async (paymentId, action) => {

            assert.equal(paymentId, payment.paymentId);

            if (action === 'complete') {

                completeCalls++;

                completionStarted.resolve();

                if (pauseCompletion) {
                    await completionGate.promise;
                }

                if (
                    payment.status !== 'SentToBiller' &&
                    payment.status !== 'Unknown'
                ) {
                    throw new Error(
                        'Payment cannot be completed in its current state'
                    );
                }

                payment.status = 'Completed';

                return payment;
            }

            throw new Error(`Unexpected action: ${action}`);
        }
    };

    // Real TopUpNet Adapter
    const topUpNetAdapter = new TopUpNetAdapter(
        'https://topupnet.test',
        'test-api-key',
        'https://paylink.test/callback'
    );

    // Real Biller Integration Use Cases
const billerIntegration = new BillerIntegrationUseCases({
    adapters: {
        ElectroCo: {},
        AquaCo: {},
        TopUpNet: topUpNetAdapter,
        NetCo: {}
    },
    paymentUseCases
});

    // Simulate receiving a real TopUpNet callback
    const sendSuccessCallback = async () => {

        const adapterResult = await topUpNetAdapter.handleCallback({
            reference: payment.paymentId,
            status: 'success',
            transactionId: 'topup-transaction-123'
        });

        return billerIntegration.handleCallback(
            payment.paymentId,
            adapterResult
        );
    };

    return {
        payment,
        billerIntegration,
        sendSuccessCallback,
        completionStarted,
        completionGate,
        getCompleteCalls: () => completeCalls
    };
};


// Test 1:
// Two sequential success callbacks
test(
    'TopUpNet - Duplicate sequential SUCCESS callbacks are ignored',
    async () => {

        const env = createTestEnvironment();

        // First callback
        const firstResult = await env.sendSuccessCallback();

        assert.equal(firstResult.success, true);
        assert.equal(firstResult.ignored, false);

        assert.equal(
            env.payment.status,
            'Completed'
        );

        // Second callback
        const secondResult = await env.sendSuccessCallback();

        assert.equal(secondResult.success, true);
        assert.equal(secondResult.ignored, true);

        // Payment must complete only once
        assert.equal(env.getCompleteCalls(), 1);

        assert.equal(
            env.payment.status,
            'Completed'
        );
    }
);


// Test 2:
// Second callback arrives while the first is still processing
test(
    'TopUpNet - Concurrent duplicate SUCCESS callback is ignored',
    async () => {

        const env = createTestEnvironment({
            pauseCompletion: true
        });

        // Start first callback without waiting for completion
        const firstCallback = env.sendSuccessCallback();

        // Wait until the first callback enters complete
        await env.completionStarted.promise;

        // Send second callback while first is still processing
        const secondResult = await env.sendSuccessCallback();

        assert.equal(secondResult.success, true);
        assert.equal(secondResult.ignored, true);

        // Only the first callback should enter complete
        assert.equal(env.getCompleteCalls(), 1);

        // Allow first callback to finish
        env.completionGate.resolve();

        const firstResult = await firstCallback;

        assert.equal(firstResult.success, true);
        assert.equal(firstResult.ignored, false);

        assert.equal(
            env.payment.status,
            'Completed'
        );

        // Completion must happen exactly once
        assert.equal(env.getCompleteCalls(), 1);
    }
);
