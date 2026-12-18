
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// =====================================================
// SQL MOCK SETUP
// =====================================================

const sql = {
    Int: 'Int',
    Date: 'Date',
    VarChar: length => ({ type: 'VarChar', length }),
    Decimal: (precision, scale) => ({
        type: 'Decimal',
        precision,
        scale
    })
};

let activeRecordset = [];

const transactionState = {
    begin: 0,
    commit: 0,
    rollback: 0
};

function createRequest(result = { recordset: [] }) {
    return {
        inputs: [],

        input(name, type, value) {
            this.inputs.push({ name, type, value });
            return this;
        },

        async query(query) {
            this.lastQuery = query;
            return result;
        }
    };
}

const sharedDatabase = {
    request() {
        return createRequest({
            recordset: activeRecordset
        });
    }
};

class MockTransaction {
    constructor(db) {
        this.db = db;

        this.request = () => createRequest({
            recordset: activeRecordset
        });
    }

    async begin() {
        transactionState.begin++;
    }

    async commit() {
        transactionState.commit++;
    }

    async rollback() {
        transactionState.rollback++;
    }
}

const mssqlMock = {
    ...sql,
    Transaction: MockTransaction
};

const databaseMock = {
    pool: Promise.resolve(sharedDatabase),
    sql
};

// Mock mssql
const mssqlPath = require.resolve('mssql');

require.cache[mssqlPath] = {
    id: mssqlPath,
    filename: mssqlPath,
    loaded: true,
    exports: mssqlMock
};

// Mock database configuration
const configPath = path.resolve(
    __dirname,
    '../../../config/database.js'
);

require.cache[configPath] = {
    id: configPath,
    filename: configPath,
    loaded: true,
    exports: databaseMock
};

// =====================================================
// IMPORT PROJECT FILES
// =====================================================

const Reconciliation = require('../business/classes/Reconciliation');

const ReconciliationItem = require(
    '../business/classes/ReconciliationItem'
);

const reconciliationUseCases = require(
    '../business/use-cases/ReconciliationUseCases'
);

const reconciliationDB = require(
    '../database/ReconciliationDB'
);

const reconciliationItemDB = require(
    '../database/ReconciliationItemDB'
);

const createReconciliationController = require(
    '../presentation/controllers/ReconciliationController'
);

const createReconciliationRoutes = require(
    '../presentation/routes/ReconciliationRoutes'
);

// =====================================================
// HELPERS
// =====================================================

function createMocks() {
    const calls = [];

    const payments = [
        {
            paymentId: 1,
            amount: 100,
            billerReference: 'REF-001',
            status: 'Completed'
        },
        {
            paymentId: 2,
            amount: 200,
            billerReference: 'REF-002',
            status: 'Completed'
        }
    ];

    const reconciliation = {
        reconciliationId: 10,
        billerId: 1,
        date: '2026-12-16',
        status: 'COMPLETED'
    };

    const items = [];

    const reconciliationDBMock = {
        async create(data) {
            calls.push({
                method: 'createReconciliation',
                data
            });

            return 10;
        },

        async getById(id) {
            calls.push({
                method: 'getById',
                id
            });

            return id === 10 ? reconciliation : null;
        },

        async getAll() {
            calls.push({ method: 'getAll' });
            return [reconciliation];
        },

        async getByBillerId(id) {
            calls.push({
                method: 'getByBillerId',
                id
            });

            return [reconciliation];
        },

        async updateStatus(id, status, transaction) {
            calls.push({
                method: 'updateStatus',
                id,
                status,
                transaction
            });

            return {
                ...reconciliation,
                status
            };
        }
    };

    const reconciliationItemDBMock = {
        async create(item, transaction) {
            calls.push({
                method: 'createItem',
                item,
                transaction
            });

            items.push(item);

            return items.length;
        },

        async getByReconciliationId(id) {
            calls.push({
                method: 'getByReconciliationId',
                id
            });

            return items;
        }
    };

    const paymentUseCasesMock = {
        async getPaymentsByBillerAndDate(billerId, date) {
            calls.push({
                method: 'getPaymentsByBillerAndDate',
                billerId,
                date
            });

            return payments;
        }
    };

    return {
        calls,
        payments,
        items,
        reconciliation,
        reconciliationDBMock,
        reconciliationItemDBMock,
        paymentUseCasesMock,

        useCases: reconciliationUseCases(
            reconciliationDBMock,
            reconciliationItemDBMock,
            paymentUseCasesMock
        )
    };
}

function createResponse() {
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

function setupDatabaseResult(recordset) {
    activeRecordset = recordset;
    return [];
}

// =====================================================
// RECONCILIATION CLASS TESTS
// =====================================================

test('Reconciliation - creates object successfully', () => {
    const reconciliation = new Reconciliation({
        billerId: 1,
        date: '2026-12-16',
        status: 'PROCESSING'
    });

    assert.equal(reconciliation.billerId, 1);
    assert.equal(reconciliation.date, '2026-12-16');
    assert.equal(reconciliation.status, 'PROCESSING');
    assert.equal(reconciliation.reconciliationId, null);
});

test('Reconciliation - accepts reconciliationId', () => {
    const reconciliation = new Reconciliation({
        reconciliationId: 5,
        billerId: 1,
        date: '2026-12-16',
        status: 'COMPLETED'
    });

    assert.equal(reconciliation.reconciliationId, 5);
});

test('Reconciliation - rejects missing billerId', () => {
    assert.throws(
        () => new Reconciliation({
            date: '2026-12-16',
            status: 'PROCESSING'
        }),
        /Valid billerId is required/
    );
});

test('Reconciliation - rejects zero billerId', () => {
    assert.throws(
        () => new Reconciliation({
            billerId: 0,
            date: '2026-12-16',
            status: 'PROCESSING'
        }),
        /Valid billerId is required/
    );
});

test('Reconciliation - rejects negative billerId', () => {
    assert.throws(
        () => new Reconciliation({
            billerId: -1,
            date: '2026-12-16',
            status: 'PROCESSING'
        }),
        /Valid billerId is required/
    );
});

test('Reconciliation - rejects missing date', () => {
    assert.throws(
        () => new Reconciliation({
            billerId: 1,
            status: 'PROCESSING'
        }),
        /Reconciliation date is required/
    );
});

test('Reconciliation - rejects missing status', () => {
    assert.throws(
        () => new Reconciliation({
            billerId: 1,
            date: '2026-12-16'
        }),
        /Valid reconciliation status is required/
    );
});

test('Reconciliation - rejects invalid status', () => {
    assert.throws(
        () => new Reconciliation({
            billerId: 1,
            date: '2026-12-16',
            status: 'UNKNOWN'
        }),
        /Valid reconciliation status is required/
    );
});

test('Reconciliation - accepts all valid statuses', () => {
    for (const status of [
        'PROCESSING',
        'COMPLETED',
        'FAILED'
    ]) {
        const result = new Reconciliation({
            billerId: 1,
            date: '2026-12-16',
            status
        });

        assert.equal(result.status, status);
    }
});

// =====================================================
// RECONCILIATION ITEM CLASS TESTS
// =====================================================

test('ReconciliationItem - creates object successfully', () => {
    const item = new ReconciliationItem({
        reconciliationId: 1,
        paymentId: 2,
        billerReference: 'REF-001',
        expectedAmount: 100,
        actualAmount: 100,
        status: 'MATCHED',
        difference: 0
    });

    assert.equal(item.reconciliationId, 1);
    assert.equal(item.paymentId, 2);
    assert.equal(item.status, 'MATCHED');
    assert.equal(item.difference, 0);
});

test('ReconciliationItem - uses default values', () => {
    const item = new ReconciliationItem({
        reconciliationId: 1,
        status: 'DISCREPANCY'
    });

    assert.equal(item.itemId, null);
    assert.equal(item.paymentId, null);
    assert.equal(item.billerReference, null);
    assert.equal(item.expectedAmount, null);
    assert.equal(item.actualAmount, null);
    assert.equal(item.difference, null);
});

test('ReconciliationItem - accepts itemId', () => {
    const item = new ReconciliationItem({
        itemId: 5,
        reconciliationId: 1,
        status: 'MATCHED'
    });

    assert.equal(item.itemId, 5);
});

test('ReconciliationItem - rejects missing reconciliationId', () => {
    assert.throws(
        () => new ReconciliationItem({
            status: 'MATCHED'
        }),
        /Valid reconciliationId is required/
    );
});

test('ReconciliationItem - rejects zero reconciliationId', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 0,
            status: 'MATCHED'
        }),
        /Valid reconciliationId is required/
    );
});

test('ReconciliationItem - rejects negative reconciliationId', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: -1,
            status: 'MATCHED'
        }),
        /Valid reconciliationId is required/
    );
});

test('ReconciliationItem - rejects invalid paymentId', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1,
            paymentId: 0,
            status: 'MATCHED'
        }),
        /Valid paymentId is required/
    );
});

test('ReconciliationItem - rejects negative paymentId', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1,
            paymentId: -1,
            status: 'MATCHED'
        }),
        /Valid paymentId is required/
    );
});

test('ReconciliationItem - accepts null paymentId', () => {
    const item = new ReconciliationItem({
        reconciliationId: 1,
        paymentId: null,
        status: 'DISCREPANCY'
    });

    assert.equal(item.paymentId, null);
});

test('ReconciliationItem - rejects missing status', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1
        }),
        /Valid reconciliation item status is required/
    );
});

test('ReconciliationItem - rejects invalid status', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1,
            status: 'PROCESSING'
        }),
        /Valid reconciliation item status is required/
    );
});

test('ReconciliationItem - accepts valid statuses', () => {
    for (const status of ['MATCHED', 'DISCREPANCY']) {
        const item = new ReconciliationItem({
            reconciliationId: 1,
            status
        });

        assert.equal(item.status, status);
    }
});

test('ReconciliationItem - rejects negative expectedAmount', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1,
            expectedAmount: -1,
            status: 'DISCREPANCY'
        }),
        /Expected amount cannot be negative/
    );
});

test('ReconciliationItem - rejects negative actualAmount', () => {
    assert.throws(
        () => new ReconciliationItem({
            reconciliationId: 1,
            actualAmount: -1,
            status: 'DISCREPANCY'
        }),
        /Actual amount cannot be negative/
    );
});

test('ReconciliationItem - accepts zero amounts', () => {
    const item = new ReconciliationItem({
        reconciliationId: 1,
        expectedAmount: 0,
        actualAmount: 0,
        status: 'MATCHED'
    });

    assert.equal(item.expectedAmount, 0);
    assert.equal(item.actualAmount, 0);
});

// =====================================================
// USE CASES TESTS
// =====================================================

test('UseCases - creates reconciliation successfully', async () => {
    const mock = createMocks();

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' },
            { billerReference: 'REF-002', amount: 200, status: 'SUCCESS' }
        ]
    );

    assert.equal(result.reconciliation.reconciliationId, 10);
    assert.equal(result.summary.totalItems, 2);
    assert.equal(result.summary.matchedCount, 2);
    assert.equal(result.summary.discrepancyCount, 0);
});

test('UseCases - rejects settlementData when it is not an array', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', {}),
        /Settlement data must be an array/
    );
});

test('UseCases - rejects duplicate settlement references', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' },
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
        ]),
        /Duplicate billerReference in Settlement File/
    );
});

test('UseCases - rejects missing settlement reference', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { amount: 100, status: 'SUCCESS' }
        ]),
        /Missing billerReference in Settlement File/
    );
});

test('UseCases - rejects empty settlement reference', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { billerReference: '   ', amount: 100, status: 'SUCCESS' }
        ]),
        /Missing billerReference in Settlement File/
    );
});

test('UseCases - rejects duplicate PayLink references', async () => {
    const mock = createMocks();

    mock.payments.push({
        paymentId: 3,
        amount: 50,
        billerReference: 'REF-001',
        status: 'Completed'
    });

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
        ]),
        /Duplicate billerReference in PayLink Payments/
    );
});

test('UseCases - rejects invalid settlement amount', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { billerReference: 'REF-001', amount: -10, status: 'SUCCESS' }
        ]),
        /Invalid settlement amount/
    );
});

test('UseCases - rejects non numeric settlement amount', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.createReconciliation(1, '2026-12-16', [
            { billerReference: 'REF-001', amount: 'invalid', status: 'SUCCESS' }
        ]),
        /Invalid settlement amount/
    );
});

test('UseCases - detects amount discrepancy', async () => {
    const mock = createMocks();

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 150, status: 'SUCCESS' },
            { billerReference: 'REF-002', amount: 200, status: 'SUCCESS' }
        ]
    );

    assert.equal(result.summary.matchedCount, 1);
    assert.equal(result.summary.discrepancyCount, 1);

    const discrepancy = result.items.find(
        item => item.billerReference === 'REF-001'
    );

    assert.equal(discrepancy.difference, 50);
    assert.equal(discrepancy.status, 'DISCREPANCY');
});

test('UseCases - detects settlement reference missing in PayLink', async () => {
    const mock = createMocks();

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' },
            { billerReference: 'REF-002', amount: 200, status: 'SUCCESS' },
            { billerReference: 'REF-003', amount: 300, status: 'SUCCESS' }
        ]
    );

    const discrepancy = result.items.find(
        item => item.billerReference === 'REF-003'
    );

    assert.ok(discrepancy);
    assert.equal(discrepancy.paymentId, null);
    assert.equal(discrepancy.status, 'DISCREPANCY');
    assert.equal(discrepancy.expectedAmount, null);
});

test('UseCases - detects PayLink payment missing from settlement', async () => {
    const mock = createMocks();

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
        ]
    );

    const missing = result.items.find(
        item => item.billerReference === 'REF-002'
    );

    assert.ok(missing);
    assert.equal(missing.actualAmount, null);
    assert.equal(missing.status, 'DISCREPANCY');
});

test('UseCases - detects PayLink payment without billerReference', async () => {
    const mock = createMocks();

    mock.payments.push({
        paymentId: 3,
        amount: 50,
        billerReference: null,
        status: 'Completed'
    });

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' },
            { billerReference: 'REF-002', amount: 200, status: 'SUCCESS' }
        ]
    );

    const missing = result.items.find(
        item => item.paymentId === 3
    );

    assert.ok(missing);
    assert.equal(missing.status, 'DISCREPANCY');
    assert.equal(missing.billerReference, null);
});

test('UseCases - compares decimal amounts using cents', async () => {
    const mock = createMocks();

    mock.payments[0].amount = 10.10;

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 10.1, status: 'SUCCESS' },
            { billerReference: 'REF-002', amount: 200, status: 'SUCCESS' }
        ]
    );

    const item = result.items.find(
        item => item.billerReference === 'REF-001'
    );

    assert.equal(item.status, 'MATCHED');
});

test('UseCases - saves items inside transaction', async () => {
    const mock = createMocks();

    transactionState.begin = 0;
    transactionState.commit = 0;

    await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
        ]
    );

    assert.equal(transactionState.begin, 1);
    assert.equal(transactionState.commit, 1);

    const itemCalls = mock.calls.filter(
        call => call.method === 'createItem'
    );

    assert.ok(itemCalls.length > 0);
    assert.ok(itemCalls.every(call => call.transaction));
});

test('UseCases - marks reconciliation as COMPLETED', async () => {
    const mock = createMocks();

    await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
        ]
    );

    assert.ok(
        mock.calls.some(
            call =>
                call.method === 'updateStatus' &&
                call.status === 'COMPLETED'
        )
    );
});

test('UseCases - rolls back when saving an item fails', async () => {
    const mock = createMocks();

    mock.reconciliationItemDBMock.create = async () => {
        throw new Error('Insert failed');
    };

    transactionState.rollback = 0;

    await assert.rejects(
        mock.useCases.createReconciliation(
            1,
            '2026-12-16',
            [
                { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
            ]
        ),
        /Insert failed/
    );

    assert.equal(transactionState.rollback, 1);
});

test('UseCases - marks reconciliation as FAILED when processing fails', async () => {
    const mock = createMocks();

    mock.reconciliationItemDBMock.create = async () => {
        throw new Error('Insert failed');
    };

    await assert.rejects(
        mock.useCases.createReconciliation(
            1,
            '2026-12-16',
            [
                { billerReference: 'REF-001', amount: 100, status: 'SUCCESS' }
            ]
        ),
        /Insert failed/
    );

    assert.ok(
        mock.calls.some(
            call =>
                call.method === 'updateStatus' &&
                call.status === 'FAILED'
        )
    );
});

test('UseCases - gets reconciliation report', async () => {
    const mock = createMocks();

    mock.items.push(
        { status: 'MATCHED' },
        { status: 'DISCREPANCY' },
        { status: 'MATCHED' }
    );

    const result = await mock.useCases.getReconciliationReport(10);

    assert.equal(result.summary.totalItems, 3);
    assert.equal(result.summary.matchedCount, 2);
    assert.equal(result.summary.discrepancyCount, 1);
});

test('UseCases - rejects report for missing reconciliation', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.getReconciliationReport(999),
        /Reconciliation not found/
    );
});

test('UseCases - gets reconciliation by ID', async () => {
    const mock = createMocks();

    const result = await mock.useCases.getReconciliation(10);

    assert.equal(result.reconciliationId, 10);
});

test('UseCases - rejects missing reconciliation by ID', async () => {
    const mock = createMocks();

    await assert.rejects(
        mock.useCases.getReconciliation(999),
        /Reconciliation not found/
    );
});

test('UseCases - gets all reconciliations', async () => {
    const mock = createMocks();

    const result = await mock.useCases.getAllReconciliations();

    assert.equal(result.length, 1);
});

test('UseCases - gets reconciliations by biller', async () => {
    const mock = createMocks();

    const result = await mock.useCases.getReconciliationsByBiller(1);

    assert.equal(result.length, 1);

    assert.ok(
        mock.calls.some(
            call =>
                call.method === 'getByBillerId' &&
                call.id === 1
        )
    );
});

// =====================================================
// RECONCILIATION STATUS COMPARISON TESTS
// =====================================================

async function runStatusComparisonTest(
    paymentStatus,
    settlementStatus,
    paymentAmount = 100,
    settlementAmount = 100
) {
    const mock = createMocks();

    mock.payments[0].amount = paymentAmount;
    mock.payments[0].status = paymentStatus;

    const result = await mock.useCases.createReconciliation(
        1,
        '2026-12-16',
        [
            {
                billerReference: 'REF-001',
                amount: settlementAmount,
                status: settlementStatus
            },
            {
                billerReference: 'REF-002',
                amount: 200,
                status: 'SUCCESS'
            }
        ]
    );

    return result.items.find(
        item => item.billerReference === 'REF-001'
    );
}

// Failed + Failed = MATCHED
test(
    'Reconciliation - Failed at both sides is MATCHED',
    async () => {
        const item = await runStatusComparisonTest(
            'Failed',
            'FAILED'
        );

        assert.equal(item.status, 'MATCHED');
    }
);

// Failed + Success = DISCREPANCY
test(
    'Reconciliation - PayLink Failed and Biller Success is DISCREPANCY',
    async () => {
        const item = await runStatusComparisonTest(
            'Failed',
            'SUCCESS'
        );

        assert.equal(item.status, 'DISCREPANCY');
    }
);

// Completed + Failed = DISCREPANCY
test(
    'Reconciliation - PayLink Completed and Biller Failed is DISCREPANCY',
    async () => {
        const item = await runStatusComparisonTest(
            'Completed',
            'FAILED'
        );

        assert.equal(item.status, 'DISCREPANCY');
    }
);

// Completed + Success = MATCHED
test(
    'Reconciliation - Completed at both sides is MATCHED',
    async () => {
        const item = await runStatusComparisonTest(
            'Completed',
            'SUCCESS'
        );

        assert.equal(item.status, 'MATCHED');
    }
);

// Same Status + Different Amount = DISCREPANCY
test(
    'Reconciliation - Same status with different amounts is DISCREPANCY',
    async () => {
        const item = await runStatusComparisonTest(
            'Completed',
            'SUCCESS',
            100,
            150
        );

        assert.equal(item.status, 'DISCREPANCY');
        assert.equal(item.difference, 50);
    }
);

// =====================================================
// RECONCILIATION DATABASE TESTS
// =====================================================

test('ReconciliationDB - creates reconciliation', async () => {
    setupDatabaseResult([
        { reconciliationId: 10 }
    ]);

    const result = await reconciliationDB.create({
        billerId: 1,
        date: '2026-12-16',
        status: 'PROCESSING'
    });

    assert.equal(result, 10);
});

test('ReconciliationDB - gets reconciliation by ID', async () => {
    setupDatabaseResult([
        { reconciliationId: 10 }
    ]);

    const result = await reconciliationDB.getById(10);

    assert.equal(result.reconciliationId, 10);
});

test('ReconciliationDB - returns null when ID is not found', async () => {
    setupDatabaseResult([]);

    const result = await reconciliationDB.getById(999);

    assert.equal(result, null);
});

test('ReconciliationDB - gets reconciliation by biller and date', async () => {
    setupDatabaseResult([
        { reconciliationId: 10 }
    ]);

    const result = await reconciliationDB.getByBillerAndDate(
        1,
        '2026-12-16'
    );

    assert.equal(result.reconciliationId, 10);
});

test('ReconciliationDB - gets all reconciliations', async () => {
    setupDatabaseResult([
        { reconciliationId: 1 },
        { reconciliationId: 2 }
    ]);

    const result = await reconciliationDB.getAll();

    assert.equal(result.length, 2);
});

test('ReconciliationDB - gets reconciliations by biller', async () => {
    setupDatabaseResult([
        { reconciliationId: 1, billerId: 5 }
    ]);

    const result = await reconciliationDB.getByBillerId(5);

    assert.equal(result.length, 1);
});

test('ReconciliationDB - updates status without transaction', async () => {
    setupDatabaseResult([
        { reconciliationId: 10, status: 'COMPLETED' }
    ]);

    const result = await reconciliationDB.updateStatus(
        10,
        'COMPLETED'
    );

    assert.equal(result.status, 'COMPLETED');
});

test('ReconciliationDB - updates status using transaction', async () => {
    const transaction = {
        request() {
            return createRequest({
                recordset: [
                    { reconciliationId: 10, status: 'FAILED' }
                ]
            });
        }
    };

    const result = await reconciliationDB.updateStatus(
        10,
        'FAILED',
        transaction
    );

    assert.equal(result.status, 'FAILED');
});

// =====================================================
// RECONCILIATION ITEM DATABASE TESTS
// =====================================================

test('ReconciliationItemDB - creates item without transaction', async () => {
    setupDatabaseResult([
        { itemId: 20 }
    ]);

    const result = await reconciliationItemDB.create({
        reconciliationId: 10,
        paymentId: 1,
        billerReference: 'REF-001',
        expectedAmount: 100,
        actualAmount: 100,
        status: 'MATCHED',
        difference: 0
    });

    assert.equal(result, 20);
});

test('ReconciliationItemDB - creates item using transaction', async () => {
    const transaction = {
        request() {
            return createRequest({
                recordset: [{ itemId: 21 }]
            });
        }
    };

    const result = await reconciliationItemDB.create({
        reconciliationId: 10,
        paymentId: null,
        billerReference: null,
        expectedAmount: 100,
        actualAmount: null,
        status: 'DISCREPANCY',
        difference: null
    }, transaction);

    assert.equal(result, 21);
});

test('ReconciliationItemDB - gets item by ID', async () => {
    setupDatabaseResult([
        { itemId: 20 }
    ]);

    const result = await reconciliationItemDB.getById(20);

    assert.equal(result.itemId, 20);
});

test('ReconciliationItemDB - returns null when item is missing', async () => {
    setupDatabaseResult([]);

    const result = await reconciliationItemDB.getById(999);

    assert.equal(result, null);
});

test('ReconciliationItemDB - gets items by reconciliation ID', async () => {
    setupDatabaseResult([
        { itemId: 1 },
        { itemId: 2 }
    ]);

    const result = await reconciliationItemDB.getByReconciliationId(10);

    assert.equal(result.length, 2);
});

test('ReconciliationItemDB - gets items by status', async () => {
    setupDatabaseResult([
        { itemId: 1, status: 'MATCHED' }
    ]);

    const result = await reconciliationItemDB.getByStatus(
        10,
        'MATCHED'
    );

    assert.equal(result.length, 1);
});

// =====================================================
// CONTROLLER TESTS
// =====================================================

test('Controller - creates controller successfully', () => {
    const controller = createReconciliationController({});

    assert.equal(typeof controller.createReconciliation, 'function');
    assert.equal(typeof controller.getReconciliationReport, 'function');
    assert.equal(typeof controller.getReconciliation, 'function');
    assert.equal(typeof controller.getAllReconciliations, 'function');
    assert.equal(typeof controller.getReconciliationsByBiller, 'function');
});

test('Controller - creates reconciliation successfully', async () => {
    const calls = [];

    const controller = createReconciliationController({
        async createReconciliation(...args) {
            calls.push(args);
            return { reconciliationId: 10 };
        }
    });

    const res = createResponse();

    await controller.createReconciliation({
        body: {
            billerId: 1,
            date: '2026-12-16',
            settlementData: []
        }
    }, res, () => {});

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.reconciliationId, 10);

    assert.deepEqual(calls[0], [
        1,
        '2026-12-16',
        []
    ]);
});

test('Controller - rejects missing billerId', async () => {
    const controller = createReconciliationController({});

    const res = createResponse();

    await controller.createReconciliation({
        body: {
            date: '2026-12-16',
            settlementData: []
        }
    }, res, () => {});

    assert.equal(res.statusCode, 400);
});

test('Controller - rejects missing date', async () => {
    const controller = createReconciliationController({});

    const res = createResponse();

    await controller.createReconciliation({
        body: {
            billerId: 1,
            settlementData: []
        }
    }, res, () => {});

    assert.equal(res.statusCode, 400);
});

test('Controller - rejects non-array settlementData', async () => {
    const controller = createReconciliationController({});

    const res = createResponse();

    await controller.createReconciliation({
        body: {
            billerId: 1,
            date: '2026-12-16',
            settlementData: {}
        }
    }, res, () => {});

    assert.equal(res.statusCode, 400);
});

test('Controller - forwards create errors to next', async () => {
    const error = new Error('Create failed');

    const controller = createReconciliationController({
        async createReconciliation() {
            throw error;
        }
    });

    let forwardedError;

    await controller.createReconciliation({
        body: {
            billerId: 1,
            date: '2026-12-16',
            settlementData: []
        }
    }, createResponse(), err => {
        forwardedError = err;
    });

    assert.equal(forwardedError, error);
});

test('Controller - gets reconciliation report', async () => {
    const calls = [];

    const controller = createReconciliationController({
        async getReconciliationReport(id) {
            calls.push(id);
            return { summary: {} };
        }
    });

    const res = createResponse();

    await controller.getReconciliationReport({
        params: { reconciliationId: '10' }
    }, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.deepEqual(calls, [10]);
});

test('Controller - gets reconciliation by ID', async () => {
    const controller = createReconciliationController({
        async getReconciliation(id) {
            return { reconciliationId: id };
        }
    });

    const res = createResponse();

    await controller.getReconciliation({
        params: { reconciliationId: '10' }
    }, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.reconciliationId, 10);
});

test('Controller - gets all reconciliations', async () => {
    const controller = createReconciliationController({
        async getAllReconciliations() {
            return [{ reconciliationId: 1 }];
        }
    });

    const res = createResponse();

    await controller.getAllReconciliations({}, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 1);
});

test('Controller - gets reconciliations by biller', async () => {
    const calls = [];

    const controller = createReconciliationController({
        async getReconciliationsByBiller(id) {
            calls.push(id);
            return [];
        }
    });

    const res = createResponse();

    await controller.getReconciliationsByBiller({
        params: { billerId: '5' }
    }, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.deepEqual(calls, [5]);
});

test('Controller - forwards report errors to next', async () => {
    const error = new Error('Report failed');

    const controller = createReconciliationController({
        async getReconciliationReport() {
            throw error;
        }
    });

    let forwardedError;

    await controller.getReconciliationReport({
        params: { reconciliationId: '10' }
    }, createResponse(), err => {
        forwardedError = err;
    });

    assert.equal(forwardedError, error);
});

// =====================================================
// ROUTES TESTS
// =====================================================

test('Routes - creates router successfully', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    assert.ok(router);
    assert.ok(Array.isArray(router.stack));
});

test('Routes - registers POST /', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    const route = router.stack.find(
        layer =>
            layer.route?.path === '/' &&
            layer.route.methods.post
    );

    assert.ok(route);
});

test('Routes - registers GET /', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    const route = router.stack.find(
        layer =>
            layer.route?.path === '/' &&
            layer.route.methods.get
    );

    assert.ok(route);
});

test('Routes - registers GET /biller/:billerId', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    const route = router.stack.find(
        layer => layer.route?.path === '/biller/:billerId'
    );

    assert.ok(route);
    assert.equal(route.route.methods.get, true);
});

test('Routes - registers GET /:reconciliationId/report', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    const route = router.stack.find(
        layer => layer.route?.path === '/:reconciliationId/report'
    );

    assert.ok(route);
    assert.equal(route.route.methods.get, true);
});

test('Routes - registers GET /:reconciliationId', () => {
    const router = createReconciliationRoutes({
        createReconciliation() {},
        getAllReconciliations() {},
        getReconciliationsByBiller() {},
        getReconciliationReport() {},
        getReconciliation() {}
    });

    const route = router.stack.find(
        layer => layer.route?.path === '/:reconciliationId'
    );

    assert.ok(route);
    assert.equal(route.route.methods.get, true);
});
