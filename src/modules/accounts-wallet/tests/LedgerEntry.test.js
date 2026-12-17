
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const LedgerEntry = require('../business/classes/LedgerEntry');
const ledgerUseCases = require('../business/use-cases/ledgerUseCases');
const ledgerDB = require('../database/LedgerEntryDB');
const ledgerController = require('../presentation/controllers/LedgerEntryController');
const ledgerRoutes = require('../presentation/routes/LedgerEntryRoutes');
const { pool } = require('../../../config/database');

// Valid test data
const validEntry = {
    entryId: 50,
    walletId: 10,
    paymentId: 100,
    amount: 250.50,
    type: 'CREDIT',
    date: new Date('2026-12-16T10:00:00.000Z')
};

// Mock SQL request
const createMockRequest = (recordset = []) => {
    const request = {
        inputs: {},
        queryText: null,

        input(name, type, value) {
            this.inputs[name] = { type, value };
            return this;
        },

        async query(query) {
            this.queryText = query;
            return {
                recordset
            };
        }
    };

    return request;
};

// Mock Express response
const createResponse = () => {
    const res = {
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

    return res;
};

// ==========================================
// LedgerEntry Class Tests
// ==========================================

describe('LedgerEntry Class', () => {
    it('should create a valid ledger entry', () => {
        const entry = new LedgerEntry({
            walletId: 10,
            paymentId: 100,
            amount: 250,
            type: 'CREDIT'
        });

        assert.equal(entry.walletId, 10);
        assert.equal(entry.paymentId, 100);
        assert.equal(entry.amount, 250);
        assert.equal(entry.type, 'CREDIT');
    });

    it('should use null as default paymentId', () => {
        const entry = new LedgerEntry({
            walletId: 10,
            amount: 250,
            type: 'CREDIT'
        });

        assert.equal(entry.paymentId, null);
    });

    it('should use null as default entryId', () => {
        const entry = new LedgerEntry({
            walletId: 10,
            amount: 250,
            type: 'CREDIT'
        });

        assert.equal(entry.entryId, null);
    });

    it('should throw if walletId is missing', () => {
        assert.throws(
            () => new LedgerEntry({
                amount: 250,
                type: 'CREDIT'
            }),
            /Valid walletId is required/
        );
    });

    it('should throw if walletId is invalid', () => {
        assert.throws(
            () => new LedgerEntry({
                walletId: 0,
                amount: 250,
                type: 'CREDIT'
            }),
            /Valid walletId is required/
        );
    });

    it('should throw if amount is zero', () => {
        assert.throws(
            () => new LedgerEntry({
                walletId: 10,
                amount: 0,
                type: 'CREDIT'
            }),
            /Amount must be greater than zero/
        );
    });

    it('should throw if amount is not a number', () => {
        assert.throws(
            () => new LedgerEntry({
                walletId: 10,
                amount: '250',
                type: 'CREDIT'
            }),
            /Amount must be greater than zero/
        );
    });

    it('should throw if type is missing', () => {
        assert.throws(
            () => new LedgerEntry({
                walletId: 10,
                amount: 250
            }),
            /Entry type is required/
        );
    });
});

// ==========================================
// Ledger Use Cases Tests
// ==========================================

describe('Ledger Use Cases', () => {
    it('should create a ledger entry', async () => {
        const expectedEntry = {
            ...validEntry
        };

        const fakeDB = {
            create: async (entry) => ({
                ...entry,
                entryId: 50
            })
        };

        const result = await ledgerUseCases.createLedgerEntry({
            walletId: 10,
            paymentId: 100,
            amount: 250.50,
            type: 'CREDIT',
            date: validEntry.date
        }, fakeDB);

        assert.equal(result.entryId, expectedEntry.entryId);
        assert.equal(result.walletId, expectedEntry.walletId);
        assert.equal(result.amount, expectedEntry.amount);
        assert.equal(result.type, expectedEntry.type);
    });

    it('should convert amount to number', async () => {
        let receivedEntry;

        const fakeDB = {
            create: async (entry) => {
                receivedEntry = entry;
                return entry;
            }
        };

        await ledgerUseCases.createLedgerEntry({
            walletId: 10,
            amount: '250',
            type: 'CREDIT'
        }, fakeDB);

        assert.equal(receivedEntry.amount, 250);
        assert.equal(typeof receivedEntry.amount, 'number');
    });

    it('should use null paymentId when it is not provided', async () => {
        let receivedEntry;

        const fakeDB = {
            create: async (entry) => {
                receivedEntry = entry;
                return entry;
            }
        };

        await ledgerUseCases.createLedgerEntry({
            walletId: 10,
            amount: 250,
            type: 'CREDIT'
        }, fakeDB);

        assert.equal(receivedEntry.paymentId, null);
    });

    it('should throw if entry data is invalid', async () => {
        const fakeDB = {
            create: async () => {
                throw new Error('Should not reach database');
            }
        };

        await assert.rejects(
            ledgerUseCases.createLedgerEntry({
                walletId: 0,
                amount: 250,
                type: 'CREDIT'
            }, fakeDB),
            /Valid walletId is required/
        );
    });

    it('should get ledger entry by id', async () => {
        const fakeDB = {
            getById: async () => validEntry
        };

        const result = await ledgerUseCases.getLedgerEntry(50, fakeDB);

        assert.deepEqual(result, validEntry);
    });

    it('should throw if ledger entry is not found', async () => {
        const fakeDB = {
            getById: async () => null
        };

        await assert.rejects(
            ledgerUseCases.getLedgerEntry(999, fakeDB),
            /Ledger entry not found/
        );
    });

    it('should get wallet ledger entries', async () => {
        const entries = [validEntry];

        const fakeDB = {
            getByWalletId: async () => entries
        };

        const result = await ledgerUseCases.getWalletLedgerEntries(10, fakeDB);

        assert.deepEqual(result, entries);
    });
});

// ==========================================
// Ledger Database Tests
// ==========================================

describe('LedgerEntry Database', () => {
    it('should create ledger entry and return inserted record', async () => {
        const request = createMockRequest([validEntry]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await ledgerDB.create(validEntry);

            assert.deepEqual(result, validEntry);

            assert.equal(request.inputs.walletId.value, validEntry.walletId);
            assert.equal(request.inputs.paymentId.value, validEntry.paymentId);
            assert.equal(request.inputs.amount.value, validEntry.amount);
            assert.equal(request.inputs.type.value, validEntry.type);

            assert.match(
                request.queryText,
                /OUTPUT\s+INSERTED\.\*/i
            );
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if insert returns no record', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await ledgerDB.create(validEntry);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    it('should get ledger entry by id', async () => {
        const request = createMockRequest([validEntry]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await ledgerDB.getById(50);

            assert.deepEqual(result, validEntry);
            assert.equal(request.inputs.entryId.value, 50);
            assert.match(request.queryText, /SELECT\s+\*/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if ledger entry is not found', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await ledgerDB.getById(999);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    it('should get ledger entries by wallet id', async () => {
        const request = createMockRequest([validEntry]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await ledgerDB.getByWalletId(10);

            assert.deepEqual(result, [validEntry]);
            assert.equal(request.inputs.walletId.value, 10);
            assert.match(request.queryText, /ORDER BY date DESC/i);
        } finally {
            mock.restoreAll();
        }
    });
});

// ==========================================
// Ledger Controller Tests
// ==========================================

describe('LedgerEntry Controller', () => {
    it('should create ledger entry and return 201 with data', async () => {
        const req = {
            body: {
                walletId: 10,
                paymentId: 100,
                amount: 250.50,
                type: 'CREDIT'
            }
        };

        const res = createResponse();

        const original = ledgerUseCases.createLedgerEntry;

        ledgerUseCases.createLedgerEntry = async () => validEntry;

        try {
            await ledgerController.createLedgerEntry(req, res);

            assert.equal(res.statusCode, 201);
            assert.equal(
                res.body.message,
                'Ledger entry created successfully'
            );
            assert.deepEqual(res.body.data, validEntry);
        } finally {
            ledgerUseCases.createLedgerEntry = original;
        }
    });

    it('should return 400 if create fails', async () => {
        const req = { body: {} };
        const res = createResponse();

        const original = ledgerUseCases.createLedgerEntry;

        ledgerUseCases.createLedgerEntry = async () => {
            throw new Error('Invalid ledger entry');
        };

        try {
            await ledgerController.createLedgerEntry(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Invalid ledger entry');
        } finally {
            ledgerUseCases.createLedgerEntry = original;
        }
    });

    it('should get ledger entry and return 200', async () => {
        const req = {
            params: { entryId: '50' }
        };

        const res = createResponse();

        const original = ledgerUseCases.getLedgerEntry;

        ledgerUseCases.getLedgerEntry = async () => validEntry;

        try {
            await ledgerController.getLedgerEntry(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, validEntry);
        } finally {
            ledgerUseCases.getLedgerEntry = original;
        }
    });

    it('should return 404 if ledger entry is not found', async () => {
        const req = {
            params: { entryId: '999' }
        };

        const res = createResponse();

        const original = ledgerUseCases.getLedgerEntry;

        ledgerUseCases.getLedgerEntry = async () => {
            throw new Error('Ledger entry not found');
        };

        try {
            await ledgerController.getLedgerEntry(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Ledger entry not found');
        } finally {
            ledgerUseCases.getLedgerEntry = original;
        }
    });

    it('should get wallet ledger entries and return 200', async () => {
        const req = {
            params: { walletId: '10' }
        };

        const res = createResponse();

        const original = ledgerUseCases.getWalletLedgerEntries;

        ledgerUseCases.getWalletLedgerEntries = async () => [validEntry];

        try {
            await ledgerController.getWalletLedgerEntries(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, [validEntry]);
        } finally {
            ledgerUseCases.getWalletLedgerEntries = original;
        }
    });

    it('should return 400 if getting wallet entries fails', async () => {
        const req = {
            params: { walletId: '10' }
        };

        const res = createResponse();

        const original = ledgerUseCases.getWalletLedgerEntries;

        ledgerUseCases.getWalletLedgerEntries = async () => {
            throw new Error('Database error');
        };

        try {
            await ledgerController.getWalletLedgerEntries(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Database error');
        } finally {
            ledgerUseCases.getWalletLedgerEntries = original;
        }
    });
});

// ==========================================
// Ledger Routes Tests
// ==========================================

describe('LedgerEntry Routes', () => {
    it('should register all expected routes', () => {
        const routes = ledgerRoutes.stack
            .filter(layer => layer.route)
            .map(layer => ({
                path: layer.route.path,
                methods: layer.route.methods
            }));

        assert.ok(
            routes.some(route =>
                route.path === '/' && route.methods.post
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/:entryId' && route.methods.get
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/wallet/:walletId' && route.methods.get
            )
        );
    });
});
