
const test = require('node:test');
const assert = require('node:assert/strict');

// Real project components
const BillerAdapter = require(
    '../modules/biller-integration/business/classes/BillerAdapter'
);

const BillerAdapterFactory = require(
    '../modules/biller-integration/business/classes/BillerAdapterFactory'
);

const BillerRegistry = require(
    '../modules/biller-integration/business/classes/BillerRegistry'
);

const BillerIntegrationUseCases = require(
    '../modules/biller-integration/business/use-cases/BillerIntegrationUseCases'
);


// =====================================================
// NEW BILLER MOCK
// =====================================================

class GasCoAdapter extends BillerAdapter {

    constructor(baseURL, apiKey) {
        super();

        this.baseURL = baseURL;
        this.apiKey = apiKey;
    }

    async inquireBill(inputData) {
        return {
            success: true,
            biller: 'GasCo',
            customerId: inputData.customerId,
            amount: 250
        };
    }

    async sendPayment(paymentData) {
        return {
            success: true,
            biller: 'GasCo',
            paymentId: paymentData.paymentId
        };
    }
}


// =====================================================
// HARD CASE TEST
// =====================================================

test(
    'Hard Case - New Biller can be added using only Adapter and Configuration',
    async () => {

        // Save original configuration
        const originalRegistry = { ...BillerRegistry };

        const originalBaseURL = process.env.GASCO_BASE_URL;
        const originalApiKey = process.env.GASCO_API_KEY;

        try {

            // -----------------------------------------
            // 1. New Biller Configuration
            // -----------------------------------------

            process.env.GASCO_BASE_URL = 'https://gasco.test';
            process.env.GASCO_API_KEY = 'gasco-test-key';

            // Register new Biller
            BillerRegistry.GasCo = {
                adapter: GasCoAdapter,
                envPrefix: 'GASCO'
            };


            // -----------------------------------------
            // 2. Factory Creates New Biller Automatically
            // -----------------------------------------

            const adapters = BillerAdapterFactory.createAll();

            assert.ok(adapters.GasCo);

            assert.ok(
                adapters.GasCo instanceof GasCoAdapter
            );

            assert.equal(
                adapters.GasCo.baseURL,
                'https://gasco.test'
            );

            assert.equal(
                adapters.GasCo.apiKey,
                'gasco-test-key'
            );


            // -----------------------------------------
            // 3. Existing Billers Are Still Registered
            // -----------------------------------------

            assert.ok(adapters.ElectroCo);
            assert.ok(adapters.AquaCo);
            assert.ok(adapters.TopUpNet);
            assert.ok(adapters.NetCo);


            // -----------------------------------------
            // 4. Use Real Biller Integration UseCases
            // -----------------------------------------

            const paymentUseCases = {};

            const billerIntegrationUseCases =
                new BillerIntegrationUseCases({
                    adapters,
                    paymentUseCases
                });


            // -----------------------------------------
            // 5. UseCase Can Access New Biller
            // -----------------------------------------

            const result =
                await billerIntegrationUseCases.inquireBill(
                    'GasCo',
                    {
                        customerId: '12345'
                    }
                );

            assert.deepEqual(result, {
                success: true,
                biller: 'GasCo',
                customerId: '12345',
                amount: 250
            });


            // -----------------------------------------
            // 6. Verify Adapter Contract
            // -----------------------------------------

            assert.equal(
                typeof adapters.GasCo.inquireBill,
                'function'
            );

            assert.equal(
                typeof adapters.GasCo.sendPayment,
                'function'
            );

        } finally {

            // -----------------------------------------
            // Restore Original Registry
            // -----------------------------------------

            for (const key of Object.keys(BillerRegistry)) {
                delete BillerRegistry[key];
            }

            Object.assign(
                BillerRegistry,
                originalRegistry
            );


            // Restore Environment Variables
            if (originalBaseURL === undefined) {
                delete process.env.GASCO_BASE_URL;
            } else {
                process.env.GASCO_BASE_URL = originalBaseURL;
            }

            if (originalApiKey === undefined) {
                delete process.env.GASCO_API_KEY;
            } else {
                process.env.GASCO_API_KEY = originalApiKey;
            }
        }
    }
);
