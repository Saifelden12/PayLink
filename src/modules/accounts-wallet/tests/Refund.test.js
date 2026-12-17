
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const Refund = require('../business/classes/Refund');
const refundUseCases = require('../business/use-cases/refundUseCases');
const refundDB = require('../database/RefundDB');
const refundController = require('../presentation/controllers/RefundController');
const refundRoutes = require('../presentation/routes/RefundRoutes');

const { pool } = require('../../../config/database');

// ==========================================
// Valid Test Data
// ==========================================

const validRefund = {
    refundId: 1,
    paymentId: 100,
    customerId: 10,
    employeeId: null,
    amount: 250,
    reason: 'Duplicate payment',
    status: 'PENDING'
};

const validPayment = {
    paymentId: 100,
    customerId: 10,
    walletId: 20,
    amount: 250
};

const validWallet = {
    walletId: 20,
    customerId: 10
};

const completedRefund = {
    ...validRefund,
    status: 'COMPLETED'
};

const failedRefund = {
    ...validRefund,
    status: 'FAILED'
};

const assignedRefund = {
    ...validRefund,
    employeeId: 5
};


// ==========================================
// Mock SQL Request
// ==========================================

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


// ==========================================
// Mock Express Response
// ==========================================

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
// Refund Class Tests
// ==========================================

describe('Refund Class', () => {

    it('should create a valid refund', () => {
        const refund = new Refund({
            paymentId: 100,
            customerId: 10,
            amount: 250,
            reason: 'Duplicate payment',
            status: 'PENDING'
        });

        assert.equal(refund.paymentId, 100);
        assert.equal(refund.customerId, 10);
        assert.equal(refund.amount, 250);
        assert.equal(refund.reason, 'Duplicate payment');
        assert.equal(refund.status, 'PENDING');
    });

    it('should use null as default refundId', () => {
        const refund = new Refund({
            paymentId: 100,
            customerId: 10,
            amount: 250,
            reason: 'Duplicate payment',
            status: 'PENDING'
        });

        assert.equal(refund.refundId, null);
    });

    it('should use null as default employeeId', () => {
        const refund = new Refund({
            paymentId: 100,
            customerId: 10,
            amount: 250,
            reason: 'Duplicate payment',
            status: 'PENDING'
        });

        assert.equal(refund.employeeId, null);
    });

    it('should throw if paymentId is missing', () => {
        assert.throws(
            () => new Refund({
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Valid paymentId is required/
        );
    });

    it('should throw if paymentId is invalid', () => {
        assert.throws(
            () => new Refund({
                paymentId: 0,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Valid paymentId is required/
        );
    });

    it('should throw if customerId is missing', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                amount: 250,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Valid customerId is required/
        );
    });

    it('should throw if customerId is invalid', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 0,
                amount: 250,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Valid customerId is required/
        );
    });

    it('should throw if amount is missing', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Refund amount must be greater than zero/
        );
    });

    it('should throw if amount is zero', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: 0,
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Refund amount must be greater than zero/
        );
    });

    it('should throw if amount is not a number', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: '250',
                reason: 'Duplicate payment',
                status: 'PENDING'
            }),
            /Refund amount must be greater than zero/
        );
    });

    it('should throw if reason is missing', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                status: 'PENDING'
            }),
            /Refund reason is required/
        );
    });

    it('should throw if reason is empty', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: '   ',
                status: 'PENDING'
            }),
            /Refund reason is required/
        );
    });

    it('should throw if status is missing', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment'
            }),
            /Refund status is required/
        );
    });

    it('should throw if status is empty', () => {
        assert.throws(
            () => new Refund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment',
                status: '   '
            }),
            /Refund status is required/
        );
    });

});


// ==========================================
// Refund Use Cases Tests
// ==========================================

describe('Refund Use Cases', () => {

    // --------------------------------------
    // Create Refund
    // --------------------------------------

    it('should create refund successfully', async () => {
        const fakeDB = {
            create: async (refund) => ({
                ...refund,
                refundId: 1
            })
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        const result = await refundUseCases.createRefund({
            paymentId: 100,
            customerId: 10,
            amount: 250,
            reason: 'Duplicate payment'
        }, fakeDB, fakePaymentService);

        assert.equal(result.refundId, 1);
        assert.equal(result.paymentId, 100);
        assert.equal(result.customerId, 10);
        assert.equal(result.amount, 250);
        assert.equal(result.status, 'PENDING');
    });

    it('should create refund with null employeeId if not provided', async () => {
        let receivedRefund;

        const fakeDB = {
            create: async (refund) => {
                receivedRefund = refund;
                return refund;
            }
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await refundUseCases.createRefund({
            paymentId: 100,
            customerId: 10,
            amount: 250,
            reason: 'Duplicate payment'
        }, fakeDB, fakePaymentService);

        assert.equal(receivedRefund.employeeId, null);
    });

    it('should create refund with employeeId if provided', async () => {
        let receivedRefund;

        const fakeDB = {
            create: async (refund) => {
                receivedRefund = refund;
                return refund;
            }
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await refundUseCases.createRefund({
            paymentId: 100,
            customerId: 10,
            employeeId: 5,
            amount: 250,
            reason: 'Duplicate payment'
        }, fakeDB, fakePaymentService);

        assert.equal(receivedRefund.employeeId, 5);
    });

    it('should throw if payment service is missing', async () => {
        await assert.rejects(
            refundUseCases.createRefund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment'
            }, {}, null),
            /Payment service is required/
        );
    });

    it('should throw if payment does not exist', async () => {
        const fakeDB = {
            create: async () => {
                throw new Error('Should not reach database');
            }
        };

        const fakePaymentService = {
            getPayment: async () => null
        };

        await assert.rejects(
            refundUseCases.createRefund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment'
            }, fakeDB, fakePaymentService),
            /Payment not found/
        );
    });

    it('should throw if customer does not own payment', async () => {
        const fakeDB = {
            create: async () => {
                throw new Error('Should not reach database');
            }
        };

        const fakePaymentService = {
            getPayment: async () => ({
                ...validPayment,
                customerId: 99
            })
        };

        await assert.rejects(
            refundUseCases.createRefund({
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment'
            }, fakeDB, fakePaymentService),
            /Customer does not own this payment/
        );
    });

    it('should throw if payment amount is invalid', async () => {
        const fakeDB = {
            create: async () => {
                throw new Error('Should not reach database');
            }
        };

        const fakePaymentService = {
            getPayment: async () => ({
                ...validPayment,
                amount: 0
            })
        };

        await assert.rejects(
            refundUseCases.createRefund({
                paymentId: 100,
                customerId: 10,
                amount: 0,
                reason: 'Duplicate payment'
            }, fakeDB, fakePaymentService),
            /Invalid payment amount/
        );
    });

    it('should throw if refund amount does not equal payment amount', async () => {
        const fakeDB = {
            create: async () => {
                throw new Error('Should not reach database');
            }
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await assert.rejects(
            refundUseCases.createRefund({
                paymentId: 100,
                customerId: 10,
                amount: 100,
                reason: 'Duplicate payment'
            }, fakeDB, fakePaymentService),
            /Refund amount must equal payment amount/
        );
    });


    // --------------------------------------
    // Complete Refund
    // --------------------------------------

    it('should complete refund successfully', async () => {
        let createdLedgerEntry;
        let updatedStatus;

        const fakeRefundDB = {
            getById: async () => validRefund,

            updateStatus: async (refundId, status) => {
                updatedStatus = status;

                return {
                    ...validRefund,
                    refundId,
                    status
                };
            }
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        const fakeWalletDB = {
            getById: async () => validWallet
        };

        const fakeLedgerDB = {
            create: async (entry) => {
                createdLedgerEntry = entry;
                return entry;
            }
        };

        const result = await refundUseCases.refundComplete(
            1,
            fakeRefundDB,
            fakePaymentService,
            fakeWalletDB,
            fakeLedgerDB
        );

        assert.equal(updatedStatus, 'COMPLETED');
        assert.equal(result.status, 'COMPLETED');

        assert.equal(createdLedgerEntry.walletId, 20);
        assert.equal(createdLedgerEntry.paymentId, 100);
        assert.equal(createdLedgerEntry.amount, 250);
        assert.equal(createdLedgerEntry.type, 'CREDIT');
        assert.ok(createdLedgerEntry.date instanceof Date);
    });

    it('should throw if payment service is missing', async () => {
        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                {},
                null,
                {},
                {}
            ),
            /Payment service is required/
        );
    });

    it('should throw if refund does not exist', async () => {
        const fakeRefundDB = {
            getById: async () => null
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                fakeRefundDB,
                fakePaymentService,
                {},
                {}
            ),
            /Refund not found/
        );
    });

    it('should throw if refund is not pending', async () => {
        const fakeRefundDB = {
            getById: async () => completedRefund
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                fakeRefundDB,
                fakePaymentService,
                {},
                {}
            ),
            /Refund is not pending/
        );
    });

    it('should throw if payment does not exist', async () => {
        const fakeRefundDB = {
            getById: async () => validRefund
        };

        const fakePaymentService = {
            getPayment: async () => null
        };

        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                fakeRefundDB,
                fakePaymentService,
                {},
                {}
            ),
            /Payment not found/
        );
    });

    it('should throw if refund amount does not equal payment amount', async () => {
        const fakeRefundDB = {
            getById: async () => ({
                ...validRefund,
                amount: 100
            })
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                fakeRefundDB,
                fakePaymentService,
                {},
                {}
            ),
            /Refund amount must equal payment amount/
        );
    });

    it('should throw if wallet does not exist', async () => {
        const fakeRefundDB = {
            getById: async () => validRefund
        };

        const fakePaymentService = {
            getPayment: async () => validPayment
        };

        const fakeWalletDB = {
            getById: async () => null
        };

        await assert.rejects(
            refundUseCases.refundComplete(
                1,
                fakeRefundDB,
                fakePaymentService,
                fakeWalletDB,
                {}
            ),
            /Wallet not found/
        );
    });


    // --------------------------------------
    // Fail Refund
    // --------------------------------------

    it('should fail refund successfully', async () => {
        const fakeDB = {
            getById: async () => validRefund,

            updateStatus: async (refundId, status) => ({
                ...validRefund,
                refundId,
                status
            })
        };

        const result = await refundUseCases.refundFail(1, fakeDB);

        assert.equal(result.status, 'FAILED');
    });

    it('should throw if refund does not exist when failing', async () => {
        const fakeDB = {
            getById: async () => null
        };

        await assert.rejects(
            refundUseCases.refundFail(1, fakeDB),
            /Refund not found/
        );
    });

    it('should throw if refund is not pending when failing', async () => {
        const fakeDB = {
            getById: async () => completedRefund
        };

        await assert.rejects(
            refundUseCases.refundFail(1, fakeDB),
            /Refund is not pending/
        );
    });


    // --------------------------------------
    // Get Refund
    // --------------------------------------

    it('should get refund by id', async () => {
        const fakeDB = {
            getById: async () => validRefund
        };

        const result = await refundUseCases.getRefund(1, fakeDB);

        assert.deepEqual(result, validRefund);
    });

    it('should throw if refund is not found', async () => {
        const fakeDB = {
            getById: async () => null
        };

        await assert.rejects(
            refundUseCases.getRefund(999, fakeDB),
            /Refund not found/
        );
    });


    // --------------------------------------
    // Get Refunds By Payment
    // --------------------------------------

    it('should get refunds by payment id', async () => {
        const refunds = [validRefund];

        const fakeDB = {
            getByPaymentId: async () => refunds
        };

        const result = await refundUseCases.getRefundsByPayment(100, fakeDB);

        assert.deepEqual(result, refunds);
    });

    it('should return empty array if payment has no refunds', async () => {
        const fakeDB = {
            getByPaymentId: async () => []
        };

        const result = await refundUseCases.getRefundsByPayment(100, fakeDB);

        assert.deepEqual(result, []);
    });


    // --------------------------------------
    // Update Refund Employee
    // --------------------------------------

    it('should update refund employee successfully', async () => {
        const fakeDB = {
            getById: async () => validRefund,

            updateEmployeeId: async (refundId, employeeId) => ({
                ...validRefund,
                refundId,
                employeeId
            })
        };

        const result = await refundUseCases.updateRefundEmployee(
            1,
            5,
            fakeDB
        );

        assert.equal(result.employeeId, 5);
    });

    it('should throw if refund does not exist when updating employee', async () => {
        const fakeDB = {
            getById: async () => null
        };

        await assert.rejects(
            refundUseCases.updateRefundEmployee(1, 5, fakeDB),
            /Refund not found/
        );
    });

    it('should throw if employeeId is invalid', async () => {
        const fakeDB = {
            getById: async () => validRefund
        };

        await assert.rejects(
            refundUseCases.updateRefundEmployee(1, 0, fakeDB),
            /Invalid employeeId/
        );
    });

    it('should convert employeeId to number', async () => {
        let receivedEmployeeId;

        const fakeDB = {
            getById: async () => validRefund,

            updateEmployeeId: async (refundId, employeeId) => {
                receivedEmployeeId = employeeId;
                return assignedRefund;
            }
        };

        await refundUseCases.updateRefundEmployee(
            1,
            '5',
            fakeDB
        );

        assert.equal(receivedEmployeeId, 5);
        assert.equal(typeof receivedEmployeeId, 'number');
    });

});


// ==========================================
// Refund Database Tests
// ==========================================

describe('Refund Database', () => {

    it('should create refund and return inserted record', async () => {
        const request = createMockRequest([validRefund]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.create(validRefund);

            assert.deepEqual(result, validRefund);

            assert.equal(request.inputs.paymentId.value, 100);
            assert.equal(request.inputs.customerId.value, 10);
            assert.equal(request.inputs.employeeId.value, null);
            assert.equal(request.inputs.amount.value, 250);
            assert.equal(request.inputs.reason.value, 'Duplicate payment');
            assert.equal(request.inputs.status.value, 'PENDING');

            assert.match(request.queryText, /OUTPUT\s+INSERTED\.\*/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if create returns no record', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.create(validRefund);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    it('should get refund by id', async () => {
        const request = createMockRequest([validRefund]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.getById(1);

            assert.deepEqual(result, validRefund);
            assert.equal(request.inputs.refundId.value, 1);
            assert.match(request.queryText, /SELECT\s+\*/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if refund is not found', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.getById(999);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    it('should get refunds by payment id', async () => {
        const request = createMockRequest([validRefund]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.getByPaymentId(100);

            assert.deepEqual(result, [validRefund]);
            assert.equal(request.inputs.paymentId.value, 100);
            assert.match(request.queryText, /WHERE paymentId = @paymentId/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return empty array if payment has no refunds', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.getByPaymentId(100);

            assert.deepEqual(result, []);
        } finally {
            mock.restoreAll();
        }
    });

    it('should update refund status and return updated record', async () => {
        const request = createMockRequest([completedRefund]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.updateStatus(1, 'COMPLETED');

            assert.deepEqual(result, completedRefund);
            assert.equal(request.inputs.refundId.value, 1);
            assert.equal(request.inputs.status.value, 'COMPLETED');
            assert.match(request.queryText, /UPDATE Refund/i);
            assert.match(request.queryText, /OUTPUT\s+INSERTED\.\*/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if status update affects no record', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.updateStatus(999, 'COMPLETED');

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    it('should update refund employee and return updated record', async () => {
        const request = createMockRequest([assignedRefund]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.updateEmployeeId(1, 5);

            assert.deepEqual(result, assignedRefund);
            assert.equal(request.inputs.refundId.value, 1);
            assert.equal(request.inputs.employeeId.value, 5);
            assert.match(request.queryText, /UPDATE Refund/i);
            assert.match(request.queryText, /OUTPUT\s+INSERTED\.\*/i);
        } finally {
            mock.restoreAll();
        }
    });

    it('should return null if employee update affects no record', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await refundDB.updateEmployeeId(999, 5);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

});


// ==========================================
// Refund Controller Tests
// ==========================================

describe('Refund Controller', () => {

    it('should create refund and return 201 with data', async () => {
        const req = {
            body: {
                paymentId: 100,
                customerId: 10,
                amount: 250,
                reason: 'Duplicate payment'
            }
        };

        const res = createResponse();
        const original = refundUseCases.createRefund;

        refundUseCases.createRefund = async () => validRefund;

        try {
            await refundController.createRefund(req, res);

            assert.equal(res.statusCode, 201);
            assert.equal(res.body.message, 'Refund created successfully');
            assert.deepEqual(res.body.data, validRefund);
        } finally {
            refundUseCases.createRefund = original;
        }
    });

    it('should return 400 if create refund fails', async () => {
        const req = { body: {} };
        const res = createResponse();

        const original = refundUseCases.createRefund;

        refundUseCases.createRefund = async () => {
            throw new Error('Payment not found');
        };

        try {
            await refundController.createRefund(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Payment not found');
        } finally {
            refundUseCases.createRefund = original;
        }
    });

    it('should complete refund and return 200 with data', async () => {
        const req = {
            params: { refundId: '1' }
        };

        const res = createResponse();
        const original = refundUseCases.refundComplete;

        refundUseCases.refundComplete = async () => completedRefund;

        try {
            await refundController.refundComplete(req, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.message, 'Refund completed successfully');
            assert.deepEqual(res.body.data, completedRefund);
        } finally {
            refundUseCases.refundComplete = original;
        }
    });

    it('should return 400 if completing refund fails', async () => {
        const req = {
            params: { refundId: '1' }
        };

        const res = createResponse();
        const original = refundUseCases.refundComplete;

        refundUseCases.refundComplete = async () => {
            throw new Error('Refund is not pending');
        };

        try {
            await refundController.refundComplete(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Refund is not pending');
        } finally {
            refundUseCases.refundComplete = original;
        }
    });

    it('should fail refund and return 200 with data', async () => {
        const req = {
            params: { refundId: '1' }
        };

        const res = createResponse();
        const original = refundUseCases.refundFail;

        refundUseCases.refundFail = async () => failedRefund;

        try {
            await refundController.refundFail(req, res);

            assert.equal(res.statusCode, 200);
            assert.equal(
                res.body.message,
                'Refund marked as failed successfully'
            );
            assert.deepEqual(res.body.data, failedRefund);
        } finally {
            refundUseCases.refundFail = original;
        }
    });

    it('should return 400 if failing refund fails', async () => {
        const req = {
            params: { refundId: '1' }
        };

        const res = createResponse();
        const original = refundUseCases.refundFail;

        refundUseCases.refundFail = async () => {
            throw new Error('Refund is not pending');
        };

        try {
            await refundController.refundFail(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Refund is not pending');
        } finally {
            refundUseCases.refundFail = original;
        }
    });

    it('should get refund and return 200', async () => {
        const req = {
            params: { refundId: '1' }
        };

        const res = createResponse();
        const original = refundUseCases.getRefund;

        refundUseCases.getRefund = async () => validRefund;

        try {
            await refundController.getRefund(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, validRefund);
        } finally {
            refundUseCases.getRefund = original;
        }
    });

    it('should return 404 if refund is not found', async () => {
        const req = {
            params: { refundId: '999' }
        };

        const res = createResponse();
        const original = refundUseCases.getRefund;

        refundUseCases.getRefund = async () => {
            throw new Error('Refund not found');
        };

        try {
            await refundController.getRefund(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Refund not found');
        } finally {
            refundUseCases.getRefund = original;
        }
    });

    it('should get refunds by payment and return 200', async () => {
        const req = {
            params: { paymentId: '100' }
        };

        const res = createResponse();
        const original = refundUseCases.getRefundsByPayment;

        refundUseCases.getRefundsByPayment = async () => [validRefund];

        try {
            await refundController.getRefundsByPayment(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, [validRefund]);
        } finally {
            refundUseCases.getRefundsByPayment = original;
        }
    });

    it('should return 400 if getting refunds by payment fails', async () => {
        const req = {
            params: { paymentId: '100' }
        };

        const res = createResponse();
        const original = refundUseCases.getRefundsByPayment;

        refundUseCases.getRefundsByPayment = async () => {
            throw new Error('Database error');
        };

        try {
            await refundController.getRefundsByPayment(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Database error');
        } finally {
            refundUseCases.getRefundsByPayment = original;
        }
    });

    it('should update refund employee and return 200 with data', async () => {
        const req = {
            params: { refundId: '1' },
            body: { employeeId: 5 }
        };

        const res = createResponse();
        const original = refundUseCases.updateRefundEmployee;

        refundUseCases.updateRefundEmployee = async () => assignedRefund;

        try {
            await refundController.updateRefundEmployee(req, res);

            assert.equal(res.statusCode, 200);
            assert.equal(
                res.body.message,
                'Refund employee updated successfully'
            );
            assert.deepEqual(res.body.data, assignedRefund);
        } finally {
            refundUseCases.updateRefundEmployee = original;
        }
    });

    it('should return 400 if updating refund employee fails', async () => {
        const req = {
            params: { refundId: '1' },
            body: { employeeId: 0 }
        };

        const res = createResponse();
        const original = refundUseCases.updateRefundEmployee;

        refundUseCases.updateRefundEmployee = async () => {
            throw new Error('Invalid employeeId');
        };

        try {
            await refundController.updateRefundEmployee(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Invalid employeeId');
        } finally {
            refundUseCases.updateRefundEmployee = original;
        }
    });

});


// ==========================================
// Refund Routes Tests
// ==========================================

describe('Refund Routes', () => {

    it('should register all expected routes', () => {
        const routes = refundRoutes.stack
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
                route.path === '/payment/:paymentId' && route.methods.get
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/:refundId' && route.methods.get
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/:refundId/complete' && route.methods.patch
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/:refundId/fail' && route.methods.patch
            )
        );

        assert.ok(
            routes.some(route =>
                route.path === '/:refundId/employee' && route.methods.patch
            )
        );
    });

});
