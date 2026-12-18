
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const Wallet = require('../business/classes/Wallet');
const walletUseCases = require('../business/use-cases/walletUseCases');
const walletDB = require('../database/WalletDB');
const walletController = require('../presentation/controllers/WalletController');
const walletRoutes = require('../presentation/routes/WalletRoutes');

const { pool } = require('../../../config/database');
const paymentProcessing = require('../../payment-processing');


// ======================================================
// Helpers
// ======================================================

const createMockRequest = (recordset = []) => {
    const inputs = {};
    let queryText = '';

    const request = {
        input(name, type, value) {
            inputs[name] = { type, value };
            return this;
        },

        async query(query) {
            queryText = query;
            return { recordset };
        }
    };

    return {
        request,
        inputs,
        getQuery: () => queryText
    };
};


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


const walletData = {
    walletId: 1,
    userId: 10,
    currency: 'EGP'
};


const ledgerEntries = [
    { amount: 500, type: 'CREDIT' },
    { amount: 100, type: 'DEBIT' },
    { amount: 200, type: 'CREDIT' }
];


const walletHolds = [
    { amount: 100, status: 'ACTIVE' },
    { amount: 50, status: 'PENDING' },
    { amount: 30, status: 'RELEASED' }
];


const paymentData = {
    paymentId: 100,
    walletId: 1,
    amount: 200,
    type: 'TOP_UP'
};


const holdData = {
    holdId: 1,
    walletId: 1,
    paymentId: 100,
    amount: 100,
    status: 'ACTIVE'
};


// ======================================================
// 1. Wallet Class Tests
// ======================================================

describe('Wallet Class', () => {

    it('should create wallet successfully', () => {
        const wallet = new Wallet({
            userId: 10
        });

        assert.equal(wallet.userId, 10);
        assert.equal(wallet.currency, 'EGP');
        assert.equal(wallet.walletId, null);
    });


    it('should accept provided walletId', () => {
        const wallet = new Wallet({
            walletId: 5,
            userId: 10
        });

        assert.equal(wallet.walletId, 5);
    });


    it('should accept custom currency', () => {
        const wallet = new Wallet({
            userId: 10,
            currency: 'USD'
        });

        assert.equal(wallet.currency, 'USD');
    });


    it('should reject missing userId', () => {
        assert.throws(
            () => new Wallet({}),
            /Valid userId is required/
        );
    });


    it('should reject zero userId', () => {
        assert.throws(
            () => new Wallet({ userId: 0 }),
            /Valid userId is required/
        );
    });


    it('should reject negative userId', () => {
        assert.throws(
            () => new Wallet({ userId: -1 }),
            /Valid userId is required/
        );
    });


    it('should reject missing currency', () => {
        assert.throws(
            () => new Wallet({
                userId: 10,
                currency: ''
            }),
            /Currency is required/
        );
    });


    it('should reject whitespace-only currency', () => {
        assert.throws(
            () => new Wallet({
                userId: 10,
                currency: '   '
            }),
            /Currency is required/
        );
    });

});


// ======================================================
// 2. Wallet Use Cases Tests
// ======================================================

describe('Wallet Use Cases', () => {

    // Create Wallet

    it('should create wallet successfully', async () => {
        const db = {
            getByUserId: async () => null,

            create: async (wallet) => {
                assert.ok(wallet instanceof Wallet);
                assert.equal(wallet.userId, 10);
                assert.equal(wallet.currency, 'EGP');

                return walletData;
            }
        };

        const result = await walletUseCases.createWallet(
            { userId: 10 },
            db
        );

        assert.deepEqual(result, walletData);
    });


    it('should create wallet with custom currency', async () => {
        const db = {
            getByUserId: async () => null,

            create: async (wallet) => wallet
        };

        const result = await walletUseCases.createWallet(
            {
                userId: 10,
                currency: 'USD'
            },
            db
        );

        assert.equal(result.currency, 'USD');
    });


    it('should reject creating wallet when user already has one', async () => {
        const db = {
            getByUserId: async () => walletData,

            create: async () => {
                throw new Error('Should not be called');
            }
        };

        await assert.rejects(
            walletUseCases.createWallet(
                { userId: 10 },
                db
            ),
            /User already has a wallet/
        );
    });


    it('should reject invalid userId', async () => {
        const db = {
            getByUserId: async () => null,
            create: async () => null
        };

        await assert.rejects(
            walletUseCases.createWallet(
                { userId: 0 },
                db
            ),
            /Valid userId is required/
        );
    });


    // Get Wallet

    it('should get wallet successfully', async () => {
        const db = {
            getById: async (id) => {
                assert.equal(id, 1);
                return walletData;
            }
        };

        const result = await walletUseCases.getWallet(1, db);

        assert.deepEqual(result, walletData);
    });


    it('should throw error when wallet does not exist', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            walletUseCases.getWallet(99, db),
            /Wallet not found/
        );
    });


    // Get Wallet By User ID

    it('should get wallet by userId successfully', async () => {
        const db = {
            getByUserId: async (id) => {
                assert.equal(id, 10);
                return walletData;
            }
        };

        const result = await walletUseCases.getWalletByUserId(10, db);

        assert.deepEqual(result, walletData);
    });


    it('should throw error when wallet by userId does not exist', async () => {
        const db = {
            getByUserId: async () => null
        };

        await assert.rejects(
            walletUseCases.getWalletByUserId(99, db),
            /Wallet not found/
        );
    });


    // Get Wallet Balance

    it('should calculate wallet balance correctly', async () => {
        const db = {
            getById: async () => walletData,
            getLedgerEntries: async () => ledgerEntries,
            getActiveHolds: async () => walletHolds
        };

        const result = await walletUseCases.getWalletBalance(1, db);

        assert.deepEqual(result, {
            walletId: 1,
            currency: 'EGP',
            totalBalance: 600,
            heldBalance: 150,
            availableBalance: 450
        });
    });


    it('should return zero balance when there are no ledger entries or holds', async () => {
        const db = {
            getById: async () => walletData,
            getLedgerEntries: async () => [],
            getActiveHolds: async () => []
        };

        const result = await walletUseCases.getWalletBalance(1, db);

        assert.equal(result.totalBalance, 0);
        assert.equal(result.heldBalance, 0);
        assert.equal(result.availableBalance, 0);
    });


    it('should throw error when calculating balance for nonexistent wallet', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            walletUseCases.getWalletBalance(99, db),
            /Wallet not found/
        );
    });


    // Top-Up Wallet

    it('should create top-up payment successfully', async () => {
        let paymentPayload;

        const db = {
            getById: async () => walletData
        };

        const paymentService = {
            createPayment: async (data) => {
                paymentPayload = data;
                return paymentData;
            }
        };

        const result = await walletUseCases.topUpWallet(
            {
                walletId: 1,
                customerId: 10,
                amount: 200,
                idempotencyKey: 'TOPUP-001'
            },
            db,
            paymentService
        );

        assert.deepEqual(result, paymentData);

        assert.deepEqual(paymentPayload, {
            customerId: 10,
            walletId: 1,
            amount: 200,
            type: 'TOP_UP',
            idempotencyKey: 'TOPUP-001'
        });
    });


    it('should reject top-up for nonexistent wallet', async () => {
        const db = {
            getById: async () => null
        };

        const paymentService = {
            createPayment: async () => paymentData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 99, amount: 100 },
                db,
                paymentService
            ),
            /Wallet not found/
        );
    });


    it('should reject zero top-up amount', async () => {
        const db = {
            getById: async () => walletData
        };

        const paymentService = {
            createPayment: async () => paymentData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 1, amount: 0 },
                db,
                paymentService
            ),
            /Top-up amount must be greater than zero/
        );
    });


    it('should reject negative top-up amount', async () => {
        const db = {
            getById: async () => walletData
        };

        const paymentService = {
            createPayment: async () => paymentData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 1, amount: -100 },
                db,
                paymentService
            ),
            /Top-up amount must be greater than zero/
        );
    });


    it('should reject non-numeric top-up amount', async () => {
        const db = {
            getById: async () => walletData
        };

        const paymentService = {
            createPayment: async () => paymentData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 1, amount: 'abc' },
                db,
                paymentService
            ),
            /Top-up amount must be greater than zero/
        );
    });


    it('should reject missing payment service', async () => {
        const db = {
            getById: async () => walletData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 1, amount: 100 },
                db,
                null
            ),
            /Payment service is required/
        );
    });


    it('should reject invalid payment service', async () => {
        const db = {
            getById: async () => walletData
        };

        await assert.rejects(
            walletUseCases.topUpWallet(
                { walletId: 1, amount: 100 },
                db,
                {}
            ),
            /Payment service is required/
        );
    });


    // Create Hold

    it('should create wallet hold successfully', async () => {
        let createdHold;

        const db = {
            getById: async () => walletData,
            getLedgerEntries: async () => [
                { amount: 500, type: 'CREDIT' }
            ],
            getActiveHolds: async () => [],
            createHold: async (hold) => {
                createdHold = hold;
                return holdData;
            }
        };

        const result = await walletUseCases.createHold(
            {
                walletId: 1,
                paymentId: 100,
                amount: 100
            },
            db
        );

        assert.deepEqual(result, holdData);
        assert.equal(createdHold.walletId, 1);
        assert.equal(createdHold.paymentId, 100);
        assert.equal(createdHold.amount, 100);
        assert.equal(createdHold.status, 'ACTIVE');
        assert.ok(createdHold.createdAt instanceof Date);
        assert.equal(createdHold.releasedAt, null);
    });


    it('should reject hold for nonexistent wallet', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            walletUseCases.createHold(
                { walletId: 99, amount: 100 },
                db
            ),
            /Wallet not found/
        );
    });


    it('should reject zero hold amount', async () => {
        const db = {
            getById: async () => walletData
        };

        await assert.rejects(
            walletUseCases.createHold(
                { walletId: 1, amount: 0 },
                db
            ),
            /Hold amount must be greater than zero/
        );
    });


    it('should reject negative hold amount', async () => {
        const db = {
            getById: async () => walletData
        };

        await assert.rejects(
            walletUseCases.createHold(
                { walletId: 1, amount: -10 },
                db
            ),
            /Hold amount must be greater than zero/
        );
    });


    it('should reject non-numeric hold amount', async () => {
        const db = {
            getById: async () => walletData
        };

        await assert.rejects(
            walletUseCases.createHold(
                { walletId: 1, amount: 'abc' },
                db
            ),
            /Hold amount must be greater than zero/
        );
    });


    it('should reject hold when available balance is insufficient', async () => {
        const db = {
            getById: async () => walletData,

            getLedgerEntries: async () => [
                { amount: 100, type: 'CREDIT' }
            ],

            getActiveHolds: async () => [],

            createHold: async () => {
                throw new Error('Should not be called');
            }
        };

        await assert.rejects(
            walletUseCases.createHold(
                {
                    walletId: 1,
                    amount: 200
                },
                db
            ),
            /Insufficient available balance/
        );
    });


    // Get Hold

    it('should get wallet hold successfully', async () => {
        const db = {
            getHoldById: async (id) => {
                assert.equal(id, 1);
                return holdData;
            }
        };

        const result = await walletUseCases.getHold(1, db);

        assert.deepEqual(result, holdData);
    });


    it('should throw error when hold does not exist', async () => {
        const db = {
            getHoldById: async () => null
        };

        await assert.rejects(
            walletUseCases.getHold(99, db),
            /Wallet hold not found/
        );
    });


    // Get Hold By Payment ID

    it('should get hold by payment ID successfully', async () => {
        const db = {
            getHoldByPaymentId: async (id) => {
                assert.equal(id, 100);
                return holdData;
            }
        };

        const result = await walletUseCases.getHoldByPaymentId(100, db);

        assert.deepEqual(result, holdData);
    });


    it('should throw error when hold by payment ID does not exist', async () => {
        const db = {
            getHoldByPaymentId: async () => null
        };

        await assert.rejects(
            walletUseCases.getHoldByPaymentId(999, db),
            /Wallet hold not found/
        );
    });


    // Release Hold

    it('should release wallet hold successfully', async () => {
        const releasedHold = {
            ...holdData,
            status: 'RELEASED'
        };

        const db = {
            getHoldById: async () => holdData,

            updateHoldStatus: async (id, status) => {
                assert.equal(id, 1);
                assert.equal(status, 'RELEASED');
                return releasedHold;
            }
        };

        const result = await walletUseCases.releaseHold(1, db);

        assert.deepEqual(result, releasedHold);
    });


    it('should reject releasing nonexistent hold', async () => {
        const db = {
            getHoldById: async () => null
        };

        await assert.rejects(
            walletUseCases.releaseHold(99, db),
            /Wallet hold not found/
        );
    });


    // Update Hold Status

    it('should update wallet hold status successfully', async () => {
        const updatedHold = {
            ...holdData,
            status: 'PENDING'
        };

        const db = {
            getHoldById: async () => holdData,

            updateHoldStatus: async (id, status) => {
                assert.equal(id, 1);
                assert.equal(status, 'PENDING');
                return updatedHold;
            }
        };

        const result = await walletUseCases.updateHoldStatus(
            1,
            'PENDING',
            db
        );

        assert.deepEqual(result, updatedHold);
    });


    it('should reject updating nonexistent hold status', async () => {
        const db = {
            getHoldById: async () => null
        };

        await assert.rejects(
            walletUseCases.updateHoldStatus(
                99,
                'PENDING',
                db
            ),
            /Wallet hold not found/
        );
    });


    it('should reject empty hold status', async () => {
        const db = {
            getHoldById: async () => holdData
        };

        await assert.rejects(
            walletUseCases.updateHoldStatus(
                1,
                '',
                db
            ),
            /Hold status is required/
        );
    });


    it('should reject whitespace-only hold status', async () => {
        const db = {
            getHoldById: async () => holdData
        };

        await assert.rejects(
            walletUseCases.updateHoldStatus(
                1,
                '   ',
                db
            ),
            /Hold status is required/
        );
    });

});


// ======================================================
// 3. Wallet Database Tests
// ======================================================

describe('Wallet Database', () => {

    it('should create wallet and return inserted record', async () => {
        const mockRequest = createMockRequest([walletData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.create(walletData);

            assert.deepEqual(result, walletData);
            assert.equal(mockRequest.inputs.userId.value, 10);
            assert.equal(mockRequest.inputs.currency.value, 'EGP');
            assert.match(mockRequest.getQuery(), /INSERT INTO Wallet/i);
            assert.match(mockRequest.getQuery(), /OUTPUT INSERTED\.\*/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when wallet creation returns empty recordset', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.create(walletData);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get wallet by ID', async () => {
        const mockRequest = createMockRequest([walletData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getById(1);

            assert.deepEqual(result, walletData);
            assert.equal(mockRequest.inputs.walletId.value, 1);
            assert.match(mockRequest.getQuery(), /SELECT \*/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when wallet ID does not exist', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getById(99);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get wallet by user ID', async () => {
        const mockRequest = createMockRequest([walletData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getByUserId(10);

            assert.deepEqual(result, walletData);
            assert.equal(mockRequest.inputs.userId.value, 10);
            assert.match(mockRequest.getQuery(), /WHERE userId = @userId/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when user has no wallet', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getByUserId(99);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get wallet ledger entries', async () => {
        const mockRequest = createMockRequest(ledgerEntries);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getLedgerEntries(1);

            assert.deepEqual(result, ledgerEntries);
            assert.equal(mockRequest.inputs.walletId.value, 1);
            assert.match(mockRequest.getQuery(), /FROM LedgerEntry/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return empty array when no ledger entries exist', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getLedgerEntries(1);

            assert.deepEqual(result, []);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get active wallet holds', async () => {
        const mockRequest = createMockRequest([
            { holdId: 1, status: 'ACTIVE' }
        ]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getActiveHolds(1);

            assert.equal(result.length, 1);
            assert.match(mockRequest.getQuery(), /FROM WalletHold/i);
            assert.match(mockRequest.getQuery(), /status <> 'RELEASED'/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return empty array when no active holds exist', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getActiveHolds(1);

            assert.deepEqual(result, []);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should create wallet hold and return inserted record', async () => {
        const mockRequest = createMockRequest([holdData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        const hold = {
            ...holdData,
            createdAt: new Date(),
            releasedAt: null
        };

        try {
            const result = await walletDB.createHold(hold);

            assert.deepEqual(result, holdData);
            assert.equal(mockRequest.inputs.walletId.value, 1);
            assert.equal(mockRequest.inputs.paymentId.value, 100);
            assert.equal(mockRequest.inputs.amount.value, 100);
            assert.equal(mockRequest.inputs.status.value, 'ACTIVE');
            assert.match(mockRequest.getQuery(), /OUTPUT INSERTED\.\*/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when hold creation returns empty recordset', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.createHold({
                ...holdData,
                createdAt: new Date(),
                releasedAt: null
            });

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get wallet hold by ID', async () => {
        const mockRequest = createMockRequest([holdData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getHoldById(1);

            assert.deepEqual(result, holdData);
            assert.equal(mockRequest.inputs.holdId.value, 1);
            assert.match(mockRequest.getQuery(), /FROM WalletHold/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when hold ID does not exist', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getHoldById(99);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should update wallet hold status and return updated record', async () => {
        const releasedHold = {
            ...holdData,
            status: 'RELEASED'
        };

        const mockRequest = createMockRequest([releasedHold]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.updateHoldStatus(1, 'RELEASED');

            assert.deepEqual(result, releasedHold);
            assert.equal(mockRequest.inputs.holdId.value, 1);
            assert.equal(mockRequest.inputs.status.value, 'RELEASED');
            assert.match(mockRequest.getQuery(), /UPDATE WalletHold/i);
            assert.match(mockRequest.getQuery(), /OUTPUT INSERTED\.\*/i);
            assert.match(mockRequest.getQuery(), /GETDATE\(\)/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when updating nonexistent hold', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.updateHoldStatus(99, 'RELEASED');

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get wallet hold by payment ID', async () => {
        const mockRequest = createMockRequest([holdData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getHoldByPaymentId(100);

            assert.deepEqual(result, holdData);
            assert.equal(mockRequest.inputs.paymentId.value, 100);
            assert.match(mockRequest.getQuery(), /SELECT TOP 1/i);
            assert.match(mockRequest.getQuery(), /ORDER BY holdId DESC/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when no hold exists for payment ID', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await walletDB.getHoldByPaymentId(999);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });

});


// ======================================================
// 4. Wallet Controller Tests
// ======================================================

describe('Wallet Controller', () => {

    // Create Wallet

    it('should create wallet and return 201', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'createWallet',
            async () => walletData
        );

        const req = {
            body: { userId: 10 }
        };

        const res = createResponse();

        try {
            await walletController.createWallet(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body.data, walletData);
            assert.equal(res.body.message, 'Wallet created successfully');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when wallet creation fails', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'createWallet',
            async () => {
                throw new Error('User already has a wallet');
            }
        );

        const req = { body: { userId: 10 } };
        const res = createResponse();

        try {
            await walletController.createWallet(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'User already has a wallet');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Top-Up

    it('should create top-up payment and return 201', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'topUpWallet',
            async (data, db, paymentService) => {
                assert.equal(db, walletDB);
                assert.equal(paymentService, paymentProcessing.payment);
                return paymentData;
            }
        );

        const req = {
            body: {
                walletId: 1,
                amount: 200
            }
        };

        const res = createResponse();

        try {
            await walletController.topUpWallet(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body.data, paymentData);
            assert.equal(
                res.body.message,
                'Top-up payment created successfully'
            );
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when top-up fails', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'topUpWallet',
            async () => {
                throw new Error('Wallet not found');
            }
        );

        const req = { body: {} };
        const res = createResponse();

        try {
            await walletController.topUpWallet(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Wallet not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Get Wallet

    it('should get wallet and return 200', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'getWallet',
            async (id) => {
                assert.equal(id, 1);
                return walletData;
            }
        );

        const req = {
            params: { walletId: '1' }
        };

        const res = createResponse();

        try {
            await walletController.getWallet(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, walletData);
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 404 when wallet is not found', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'getWallet',
            async () => {
                throw new Error('Wallet not found');
            }
        );

        const req = {
            params: { walletId: '99' }
        };

        const res = createResponse();

        try {
            await walletController.getWallet(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Wallet not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Get Balance

    it('should get wallet balance and return 200', async () => {
        const balance = {
            walletId: 1,
            currency: 'EGP',
            totalBalance: 600,
            heldBalance: 150,
            availableBalance: 450
        };

        const useCaseMock = mock.method(
            walletUseCases,
            'getWalletBalance',
            async () => balance
        );

        const req = {
            params: { walletId: '1' }
        };

        const res = createResponse();

        try {
            await walletController.getWalletBalance(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, balance);
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 404 when balance wallet is not found', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'getWalletBalance',
            async () => {
                throw new Error('Wallet not found');
            }
        );

        const req = {
            params: { walletId: '99' }
        };

        const res = createResponse();

        try {
            await walletController.getWalletBalance(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Wallet not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Create Hold

    it('should create wallet hold and return 201', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'createHold',
            async () => holdData
        );

        const req = {
            body: {
                walletId: 1,
                amount: 100
            }
        };

        const res = createResponse();

        try {
            await walletController.createHold(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body.data, holdData);
            assert.equal(res.body.message, 'Wallet hold created successfully');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when creating hold fails', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'createHold',
            async () => {
                throw new Error('Insufficient available balance');
            }
        );

        const req = { body: {} };
        const res = createResponse();

        try {
            await walletController.createHold(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Insufficient available balance');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Get Hold

    it('should get wallet hold and return 200', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'getHold',
            async () => holdData
        );

        const req = {
            params: { holdId: '1' }
        };

        const res = createResponse();

        try {
            await walletController.getHold(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, holdData);
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 404 when hold is not found', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'getHold',
            async () => {
                throw new Error('Wallet hold not found');
            }
        );

        const req = {
            params: { holdId: '99' }
        };

        const res = createResponse();

        try {
            await walletController.getHold(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Wallet hold not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Release Hold

    it('should release wallet hold and return 200', async () => {
        const releasedHold = {
            ...holdData,
            status: 'RELEASED'
        };

        const useCaseMock = mock.method(
            walletUseCases,
            'releaseHold',
            async () => releasedHold
        );

        const req = {
            params: { holdId: '1' }
        };

        const res = createResponse();

        try {
            await walletController.releaseHold(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, releasedHold);
            assert.equal(res.body.message, 'Wallet hold released successfully');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when releasing hold fails', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'releaseHold',
            async () => {
                throw new Error('Wallet hold not found');
            }
        );

        const req = {
            params: { holdId: '99' }
        };

        const res = createResponse();

        try {
            await walletController.releaseHold(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Wallet hold not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Update Hold Status

    it('should update wallet hold status and return 200', async () => {
        const updatedHold = {
            ...holdData,
            status: 'PENDING'
        };

        const useCaseMock = mock.method(
            walletUseCases,
            'updateHoldStatus',
            async () => updatedHold
        );

        const req = {
            params: { holdId: '1' },
            body: { status: 'PENDING' }
        };

        const res = createResponse();

        try {
            await walletController.updateHoldStatus(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, updatedHold);
            assert.equal(
                res.body.message,
                'Wallet hold status updated successfully'
            );
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when updating hold status fails', async () => {
        const useCaseMock = mock.method(
            walletUseCases,
            'updateHoldStatus',
            async () => {
                throw new Error('Hold status is required');
            }
        );

        const req = {
            params: { holdId: '1' },
            body: { status: '' }
        };

        const res = createResponse();

        try {
            await walletController.updateHoldStatus(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Hold status is required');
        } finally {
            useCaseMock.mock.restore();
        }
    });

});


// ======================================================
// 5. Wallet Routes Tests
// ======================================================

describe('Wallet Routes', () => {

    it('should define all wallet routes correctly', () => {
        const routes = walletRoutes.stack
            .filter(layer => layer.route)
            .map(layer => ({
                path: layer.route.path,
                methods: Object.keys(layer.route.methods)
            }));

        assert.deepEqual(routes, [
            { path: '/', methods: ['post'] },
            { path: '/top-up', methods: ['post'] },
            { path: '/holds', methods: ['post'] },
            { path: '/holds/:holdId', methods: ['get'] },
            { path: '/holds/:holdId/release', methods: ['patch'] },
            { path: '/holds/:holdId/status', methods: ['patch'] },
            { path: '/:walletId/balance', methods: ['get'] },
            { path: '/:walletId', methods: ['get'] }
        ]);
    });

});
