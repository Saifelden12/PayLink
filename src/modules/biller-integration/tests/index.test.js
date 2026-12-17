
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// =====================================================
// MOCK DEPENDENCIES
// =====================================================

const calls = [];

let integrationInstance;
let reconciliationInstance;

const adapterInstances = {
    ElectroCo: { name: 'ElectroCoAdapter' },
    AquaCo: { name: 'AquaCoAdapter' },
    TopUpNet: { name: 'TopUpNetAdapter' },
    NetCo: { name: 'NetCoAdapter' }
};

const adapterFactoryMock = {
    create(name) {
        calls.push({
            method: 'createAdapter',
            name
        });

        return adapterInstances[name];
    }
};

// =====================================================
// BILLER INTEGRATION USE CASE MOCK
// =====================================================

class BillerIntegrationUseCasesMock {
    constructor(dependencies) {
        calls.push({
            method: 'BillerIntegrationUseCases',
            dependencies
        });

        this.dependencies = dependencies;
        integrationInstance = this;
    }

    async inquireBill(...args) {
        calls.push({ method: 'inquireBill', args });
        return 'inquireBill-result';
    }

    async sendPayment(...args) {
        calls.push({ method: 'sendPayment', args });
        return 'sendPayment-result';
    }

    async retryPayment(...args) {
        calls.push({ method: 'retryPayment', args });
        return 'retryPayment-result';
    }

    async handleCallback(...args) {
        calls.push({ method: 'handleCallback', args });
        return 'handleCallback-result';
    }

    async createBatchFile(...args) {
        calls.push({ method: 'createBatchFile', args });
        return 'createBatchFile-result';
    }

    async processBatchResult(...args) {
        calls.push({ method: 'processBatchResult', args });
        return 'processBatchResult-result';
    }
}

// =====================================================
// RECONCILIATION USE CASE MOCK
// =====================================================

const reconciliationUseCasesMock = (
    reconciliationDB,
    reconciliationItemDB,
    paymentUseCases
) => {
    calls.push({
        method: 'ReconciliationUseCases',
        reconciliationDB,
        reconciliationItemDB,
        paymentUseCases
    });

    reconciliationInstance = {
        async createReconciliation(...args) {
            calls.push({
                method: 'createReconciliation',
                args
            });

            return 'createReconciliation-result';
        },

        async getReconciliationReport(...args) {
            calls.push({
                method: 'getReconciliationReport',
                args
            });

            return 'getReconciliationReport-result';
        },

        async getReconciliation(...args) {
            calls.push({
                method: 'getReconciliation',
                args
            });

            return 'getReconciliation-result';
        },

        async getAllReconciliations(...args) {
            calls.push({
                method: 'getAllReconciliations',
                args
            });

            return 'getAllReconciliations-result';
        },

        async getReconciliationsByBiller(...args) {
            calls.push({
                method: 'getReconciliationsByBiller',
                args
            });

            return 'getReconciliationsByBiller-result';
        }
    };

    return reconciliationInstance;
};

// =====================================================
// DATABASE MOCKS
// =====================================================

const reconciliationDBMock = {
    name: 'reconciliationDB'
};

const reconciliationItemDBMock = {
    name: 'reconciliationItemDB'
};

// =====================================================
// REGISTER MODULE MOCKS
// =====================================================

function mockModule(relativePath, exports) {
    const fullPath = require.resolve(
        path.resolve(__dirname, relativePath)
    );

    require.cache[fullPath] = {
        id: fullPath,
        filename: fullPath,
        loaded: true,
        exports
    };

    return fullPath;
}

mockModule(
    '../business/classes/BillerAdapterFactory.js',
    adapterFactoryMock
);

mockModule(
    '../business/use-cases/BillerIntegrationUseCases.js',
    BillerIntegrationUseCasesMock
);

// IMPORTANT:
// Match the exact filename casing used by index.js.
mockModule(
    '../business/use-cases/ReconciliationUseCases.js',
    reconciliationUseCasesMock
);

mockModule(
    '../database/ReconciliationDB.js',
    reconciliationDBMock
);

mockModule(
    '../database/ReconciliationItemDB.js',
    reconciliationItemDBMock
);

// =====================================================
// IMPORT INDEX
// =====================================================

const indexPath = require.resolve('../index.js');

delete require.cache[indexPath];

const billerIntegration = require('../index.js');

// =====================================================
// HELPERS
// =====================================================

function resetCalls() {
    calls.length = 0;
}

function createPaymentUseCases() {
    return {
        initialized: null,

        initializeBillerIntegration(service) {
            calls.push({
                method: 'initializeBillerIntegration',
                service
            });

            this.initialized = service;
        }
    };
}

function initializeModule() {
    const paymentUseCases = createPaymentUseCases();

    billerIntegration.initialize(paymentUseCases);

    return paymentUseCases;
}

function loadFreshIndex() {
    delete require.cache[indexPath];

    return require('../index.js');
}

// =====================================================
// INITIALIZATION TESTS
// =====================================================

test('Index - creates all adapters when module is loaded', () => {
    const adapterCalls = calls.filter(
        call => call.method === 'createAdapter'
    );

    assert.deepEqual(
        adapterCalls.map(call => call.name),
        ['ElectroCo', 'AquaCo', 'TopUpNet', 'NetCo']
    );
});

test('Index - initialize rejects missing paymentUseCases', () => {
    assert.throws(
        () => billerIntegration.initialize(),
        /Payment Use Cases are required/
    );
});

test('Index - initialize rejects null paymentUseCases', () => {
    assert.throws(
        () => billerIntegration.initialize(null),
        /Payment Use Cases are required/
    );
});

test('Index - initializes Biller Integration Use Cases', () => {
    resetCalls();

    const paymentUseCases = initializeModule();

    assert.ok(integrationInstance);

    const initializationCall = calls.find(
        call => call.method === 'BillerIntegrationUseCases'
    );

    assert.ok(initializationCall);

    assert.equal(
        initializationCall.dependencies.electroCoAdapter,
        adapterInstances.ElectroCo
    );

    assert.equal(
        initializationCall.dependencies.aquaCoAdapter,
        adapterInstances.AquaCo
    );

    assert.equal(
        initializationCall.dependencies.topUpNetAdapter,
        adapterInstances.TopUpNet
    );

    assert.equal(
        initializationCall.dependencies.netCoAdapter,
        adapterInstances.NetCo
    );

    assert.equal(
        initializationCall.dependencies.paymentUseCases,
        paymentUseCases
    );
});

test('Index - initializes Payment Use Cases with sendPayment service', () => {
    resetCalls();

    const paymentUseCases = initializeModule();

    assert.ok(paymentUseCases.initialized);

    assert.equal(
        typeof paymentUseCases.initialized.sendPayment,
        'function'
    );
});

test('Index - sendPayment service forwards arguments', async () => {
    resetCalls();

    const paymentUseCases = initializeModule();

    const paymentData = {
        amount: 100,
        billerName: 'ElectroCo'
    };

    const result = await paymentUseCases.initialized.sendPayment(
        10,
        paymentData
    );

    assert.equal(result, 'sendPayment-result');

    const call = calls.find(
        item => item.method === 'sendPayment'
    );

    assert.deepEqual(call.args, [10, paymentData]);
});

test('Index - initializes Reconciliation Use Cases', () => {
    resetCalls();

    const paymentUseCases = initializeModule();

    const reconciliationCall = calls.find(
        call => call.method === 'ReconciliationUseCases'
    );

    assert.ok(reconciliationCall);

    assert.equal(
        reconciliationCall.reconciliationDB,
        reconciliationDBMock
    );

    assert.equal(
        reconciliationCall.reconciliationItemDB,
        reconciliationItemDBMock
    );

    assert.equal(
        reconciliationCall.paymentUseCases,
        paymentUseCases
    );

    assert.ok(reconciliationInstance);
});

// =====================================================
// BILLER INTEGRATION INITIALIZATION GUARD
// =====================================================

test('Index - inquireBill rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.inquireBill('ElectroCo', {}),
        /Biller Integration is not initialized/
    );
});

test('Index - sendPayment rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.sendPayment(1, {}),
        /Biller Integration is not initialized/
    );
});

test('Index - retryPayment rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.retryPayment(1, {}, 1),
        /Biller Integration is not initialized/
    );
});

test('Index - handleCallback rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.handleCallback('ElectroCo', {}),
        /Biller Integration is not initialized/
    );
});

test('Index - createBatchFile rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.createBatchFile([]),
        /Biller Integration is not initialized/
    );
});

test('Index - processBatchResult rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.processBatchResult({}),
        /Biller Integration is not initialized/
    );
});

// =====================================================
// RECONCILIATION INITIALIZATION GUARD
// =====================================================

test('Index - createReconciliation rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.createReconciliation(
            1,
            '2026-12-16',
            []
        ),
        /Reconciliation is not initialized/
    );
});

test('Index - getReconciliationReport rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.getReconciliationReport(1),
        /Reconciliation is not initialized/
    );
});

test('Index - getReconciliation rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.getReconciliation(1),
        /Reconciliation is not initialized/
    );
});

test('Index - getAllReconciliations rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.getAllReconciliations(),
        /Reconciliation is not initialized/
    );
});

test('Index - getReconciliationsByBiller rejects before initialization', () => {
    const freshIndex = loadFreshIndex();

    assert.throws(
        () => freshIndex.getReconciliationsByBiller(1),
        /Reconciliation is not initialized/
    );
});

// =====================================================
// BILLER INTEGRATION FORWARDING TESTS
// =====================================================

test('Index - inquireBill forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const inputData = {
        accountNumber: '12345'
    };

    const result = await billerIntegration.inquireBill(
        'ElectroCo',
        inputData
    );

    assert.equal(result, 'inquireBill-result');

    const call = calls.find(
        item => item.method === 'inquireBill'
    );

    assert.deepEqual(
        call.args,
        ['ElectroCo', inputData]
    );
});

test('Index - sendPayment forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const paymentData = {
        amount: 100
    };

    const result = await billerIntegration.sendPayment(
        10,
        paymentData
    );

    assert.equal(result, 'sendPayment-result');

    const call = calls.find(
        item => item.method === 'sendPayment'
    );

    assert.deepEqual(call.args, [10, paymentData]);
});

test('Index - retryPayment forwards all arguments and result', async () => {
    initializeModule();
    resetCalls();

    const paymentData = {
        amount: 100
    };

    const result = await billerIntegration.retryPayment(
        10,
        paymentData,
        3
    );

    assert.equal(result, 'retryPayment-result');

    const call = calls.find(
        item => item.method === 'retryPayment'
    );

    assert.deepEqual(call.args, [10, paymentData, 3]);
});

test('Index - handleCallback forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const callbackData = {
        status: 'SUCCESS'
    };

    const result = await billerIntegration.handleCallback(
        'ElectroCo',
        callbackData
    );

    assert.equal(result, 'handleCallback-result');

    const call = calls.find(
        item => item.method === 'handleCallback'
    );

    assert.deepEqual(
        call.args,
        ['ElectroCo', callbackData]
    );
});

test('Index - createBatchFile forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const payments = [
        { paymentId: 1 }
    ];

    const result = await billerIntegration.createBatchFile(payments);

    assert.equal(result, 'createBatchFile-result');

    const call = calls.find(
        item => item.method === 'createBatchFile'
    );

    assert.deepEqual(call.args, [payments]);
});

test('Index - processBatchResult forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const resultData = {
        batchId: 1
    };

    const result = await billerIntegration.processBatchResult(resultData);

    assert.equal(result, 'processBatchResult-result');

    const call = calls.find(
        item => item.method === 'processBatchResult'
    );

    assert.deepEqual(call.args, [resultData]);
});

// =====================================================
// RECONCILIATION FORWARDING TESTS
// =====================================================

test('Index - createReconciliation forwards arguments and result', async () => {
    initializeModule();
    resetCalls();

    const settlementData = [
        {
            billerReference: 'REF-001',
            amount: 100
        }
    ];

    const result = await billerIntegration.createReconciliation(
        1,
        '2026-12-16',
        settlementData
    );

    assert.equal(result, 'createReconciliation-result');

    const call = calls.find(
        item => item.method === 'createReconciliation'
    );

    assert.deepEqual(
        call.args,
        [1, '2026-12-16', settlementData]
    );
});

test('Index - getReconciliationReport forwards argument and result', async () => {
    initializeModule();
    resetCalls();

    const result = await billerIntegration.getReconciliationReport(10);

    assert.equal(result, 'getReconciliationReport-result');

    const call = calls.find(
        item => item.method === 'getReconciliationReport'
    );

    assert.deepEqual(call.args, [10]);
});

test('Index - getReconciliation forwards argument and result', async () => {
    initializeModule();
    resetCalls();

    const result = await billerIntegration.getReconciliation(10);

    assert.equal(result, 'getReconciliation-result');

    const call = calls.find(
        item => item.method === 'getReconciliation'
    );

    assert.deepEqual(call.args, [10]);
});

test('Index - getAllReconciliations forwards result', async () => {
    initializeModule();
    resetCalls();

    const result = await billerIntegration.getAllReconciliations();

    assert.equal(result, 'getAllReconciliations-result');

    assert.ok(
        calls.some(
            call => call.method === 'getAllReconciliations'
        )
    );
});

test('Index - getReconciliationsByBiller forwards argument and result', async () => {
    initializeModule();
    resetCalls();

    const result = await billerIntegration.getReconciliationsByBiller(5);

    assert.equal(result, 'getReconciliationsByBiller-result');

    const call = calls.find(
        item => item.method === 'getReconciliationsByBiller'
    );

    assert.deepEqual(call.args, [5]);
});
