
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');


// Fake SQL Transaction
class FakeTransaction {

    async begin() {}

    async commit() {}

    async rollback() {}
}


// Mock External Dependencies
const originalLoad = Module._load;

Module._load = function (request, parent, isMain) {

    const filename = parent?.filename || '';

    if (
        filename.toLowerCase().includes('reconciliationusecases.js') &&
        request === 'mssql'
    ) {
        return {
            Transaction: FakeTransaction
        };
    }

    if (
        filename.toLowerCase().includes('reconciliationusecases.js') &&
        request === '../../../../config/database'
    ) {
        return {
            pool: Promise.resolve({})
        };
    }

    return originalLoad.call(this, request, parent, isMain);
};


// Load Actual Use Cases
const reconciliationUseCases = require(
    '../modules/biller-integration/business/use-cases/ReconciliationUseCases'
);

Module._load = originalLoad;


// Create In-Memory Test Environment
const createTestEnvironment = (payments) => {

    let reconciliationId = 1;

    const reconciliations = [];
    const reconciliationItems = [];

    const reconciliationDB = {

        create: async (reconciliation) => {

            const record = {
                ...reconciliation,
                reconciliationId: reconciliationId++
            };

            reconciliations.push(record);

            return record.reconciliationId;
        },

        updateStatus: async (id, status) => {

            const reconciliation = reconciliations.find(
                item => item.reconciliationId === id
            );

            reconciliation.status = status;
        },

        getById: async (id) => {

            return reconciliations.find(
                item => item.reconciliationId === id
            );
        },

        getAll: async () => reconciliations,

        getByBillerId: async (billerId) => {

            return reconciliations.filter(
                item => item.billerId === billerId
            );
        }
    };


    const reconciliationItemDB = {

        create: async (item) => {

            reconciliationItems.push(item);
        },

        getByReconciliationId: async (id) => {

            return reconciliationItems.filter(
                item => item.reconciliationId === id
            );
        }
    };


    const paymentUseCases = {

        getPaymentsByBillerAndDate: async () => payments
    };


    const useCases = reconciliationUseCases(
        reconciliationDB,
        reconciliationItemDB,
        paymentUseCases
    );


    return {
        useCases,
        reconciliationItems,
        reconciliations
    };
};


// Create Payment
const createPayment = (status, amount = 100) => ({

    paymentId: 1,
    billerReference: 'BILL-1001',
    amount,
    status
});


// Create Settlement Transaction
const createSettlement = (status, amount = 100) => ({

    billerReference: 'BILL-1001',
    amount,
    status
});


// Run Reconciliation
const runReconciliation = async (payment, settlement) => {

    const env = createTestEnvironment([payment]);

    const report = await env.useCases.createReconciliation(
        5,
        '2026-12-17',
        [settlement]
    );

    return report;
};


// TEST 1
// Failed + Failed = MATCHED
test(
    'Reconciliation - Failed at both sides is MATCHED',
    async () => {

        const report = await runReconciliation(
            createPayment('Failed'),
            createSettlement('FAILED')
        );

        assert.equal(report.summary.matchedCount, 1);
        assert.equal(report.summary.discrepancyCount, 0);

        assert.equal(report.items[0].status, 'MATCHED');
    }
);


// TEST 2
// PayLink Failed + Biller Success = DISCREPANCY
test(
    'Reconciliation - PayLink Failed and Biller Success is DISCREPANCY',
    async () => {

        const report = await runReconciliation(
            createPayment('Failed'),
            createSettlement('SUCCESS')
        );

        assert.equal(report.summary.matchedCount, 0);
        assert.equal(report.summary.discrepancyCount, 1);

        assert.equal(report.items[0].status, 'DISCREPANCY');
    }
);


// TEST 3
// PayLink Completed + Biller Failed = DISCREPANCY
test(
    'Reconciliation - PayLink Completed and Biller Failed is DISCREPANCY',
    async () => {

        const report = await runReconciliation(
            createPayment('Completed'),
            createSettlement('FAILED')
        );

        assert.equal(report.summary.matchedCount, 0);
        assert.equal(report.summary.discrepancyCount, 1);

        assert.equal(report.items[0].status, 'DISCREPANCY');
    }
);


// TEST 4
// Completed + Success = MATCHED
test(
    'Reconciliation - Completed at both sides is MATCHED',
    async () => {

        const report = await runReconciliation(
            createPayment('Completed'),
            createSettlement('SUCCESS')
        );

        assert.equal(report.summary.matchedCount, 1);
        assert.equal(report.summary.discrepancyCount, 0);

        assert.equal(report.items[0].status, 'MATCHED');
    }
);


// TEST 5
// Same Status + Different Amount = DISCREPANCY
test(
    'Reconciliation - Different amounts are DISCREPANCY',
    async () => {

        const report = await runReconciliation(
            createPayment('Completed', 100),
            createSettlement('SUCCESS', 150)
        );

        assert.equal(report.summary.matchedCount, 0);
        assert.equal(report.summary.discrepancyCount, 1);

        assert.equal(report.items[0].status, 'DISCREPANCY');
    }
);
