
const test = require('node:test');
const assert = require('node:assert/strict');

// =====================================================
// MOCK DATABASES
// =====================================================

const feeDBCalls = [];
const commissionDBCalls = [];

const feeDBMock = {
    calculateFee: async (...args) => {
        feeDBCalls.push(args);
        return { fee: 15, totalAmount: 115 };
    }
};

const commissionDBMock = {
    getByPaymentId: async (...args) => {
        commissionDBCalls.push({
            method: 'getByPaymentId',
            args
        });
        return undefined;
    },

    create: async (...args) => {
        commissionDBCalls.push({
            method: 'create',
            args
        });
    },

    getById: async (...args) => {
        commissionDBCalls.push({
            method: 'getById',
            args
        });
        return { commissionId: args[0], amount: 20 };
    },

    getByAgentId: async (...args) => {
        commissionDBCalls.push({
            method: 'getByAgentId',
            args
        });
        return [];
    }
};

// =====================================================
// MOCK MODULES
// =====================================================

const feeUseCasesPath = require.resolve(
    '../business/use-cases/feeUseCases'
);

const commissionUseCasesPath = require.resolve(
    '../business/use-cases/commissionUseCases'
);

const feeDBPath = require.resolve('../database/FeeConfigurationDB');
const commissionDBPath = require.resolve('../database/CommissionDB');

const originalModules = new Map();

function mockModule(modulePath, exports) {
    originalModules.set(modulePath, require.cache[modulePath]);

    require.cache[modulePath] = {
        id: modulePath,
        filename: modulePath,
        loaded: true,
        exports
    };
}

const feeUseCasesMock = {
    calculateFee: async (...args) => {
        feeDBCalls.push(args);
        return { fee: 15, totalAmount: 115 };
    }
};

const commissionUseCasesMock = {
    calculateCommission: (amount, percentage) => {
        return Number((amount * percentage / 100).toFixed(2));
    },

    createCommission: async (...args) => {
        commissionDBCalls.push({
            method: 'createCommission',
            args
        });
        return 'created';
    },

    getCommissionByPayment: async (...args) => {
        commissionDBCalls.push({
            method: 'getCommissionByPayment',
            args
        });
        return { paymentId: args[0], amount: 20 };
    }
};

// =====================================================
// LOAD INDEX WITH MOCKS
// =====================================================

mockModule(feeUseCasesPath, feeUseCasesMock);
mockModule(commissionUseCasesPath, commissionUseCasesMock);
mockModule(feeDBPath, feeDBMock);
mockModule(commissionDBPath, commissionDBMock);

const index = require('../index');

// =====================================================
// RESET CALLS
// =====================================================

function resetCalls() {
    feeDBCalls.length = 0;
    commissionDBCalls.length = 0;
}

// =====================================================
// INDEX EXPORTS
// =====================================================

test('Index - exports fee and commission modules', () => {
    assert.ok(index.fee);
    assert.ok(index.commission);

    assert.equal(typeof index.fee.calculateFee, 'function');
    assert.equal(typeof index.commission.calculateCommission, 'function');
    assert.equal(typeof index.commission.createCommission, 'function');
    assert.equal(typeof index.commission.getCommissionByPayment, 'function');
});

// =====================================================
// FEE TESTS
// =====================================================

test('Index - calculateFee calls fee use case with correct arguments', async () => {
    resetCalls();

    const result = await index.fee.calculateFee(5, 100);

    assert.deepEqual(result, {
        fee: 15,
        totalAmount: 115
    });

    assert.equal(feeDBCalls.length, 1);

    assert.equal(feeDBCalls[0][0], 5);
    assert.equal(feeDBCalls[0][1], 100);
    assert.equal(feeDBCalls[0][2], feeDBMock);
});

// =====================================================
// COMMISSION TESTS
// =====================================================

test('Index - calculateCommission returns calculated commission', () => {
    const result = index.commission.calculateCommission(200, 10);

    assert.equal(result, 20);
});

test('Index - createCommission calls use case with commission data and database', async () => {
    resetCalls();

    const commissionData = {
        paymentId: 10,
        agentId: 5,
        amount: 20
    };

    const result = await index.commission.createCommission(commissionData);

    assert.equal(result, 'created');
    assert.equal(commissionDBCalls.length, 1);

    assert.equal(commissionDBCalls[0].method, 'createCommission');
    assert.equal(commissionDBCalls[0].args[0], commissionData);
    assert.equal(commissionDBCalls[0].args[1], commissionDBMock);
});

test('Index - getCommissionByPayment calls use case with payment ID and database', async () => {
    resetCalls();

    const result = await index.commission.getCommissionByPayment(10);

    assert.deepEqual(result, {
        paymentId: 10,
        amount: 20
    });

    assert.equal(commissionDBCalls.length, 1);
    assert.equal(commissionDBCalls[0].method, 'getCommissionByPayment');

    assert.deepEqual(commissionDBCalls[0].args, [
        10,
        commissionDBMock
    ]);
});

// =====================================================
// RESTORE MODULES
// =====================================================

test('Index - restores original modules after tests', () => {
    for (const [modulePath, originalModule] of originalModules) {
        if (originalModule) {
            require.cache[modulePath] = originalModule;
        } else {
            delete require.cache[modulePath];
        }
    }

    assert.ok(true);
});
