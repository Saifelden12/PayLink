
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

// Class
const BillerService = require('../business/classes/BillerService');

// Use Cases
const useCases = require('../business/use-cases/BillerServiceUseCases');

// Database
const serviceDB = require('../database/BillerServiceDB');
const { pool } = require('../../../config/database');

// Controller
const controller = require('../presentation/controllers/BillerServiceController');

// Routes
const routes = require('../presentation/routes/BillerServiceRoutes');


// =====================================================
// Helpers
// =====================================================

const createServiceData = () => ({
    serviceId: 1,
    billerId: 10,
    adminId: 20,
    name: 'Electricity',
    minAmount: 10,
    maxAmount: 1000,
    status: 'ACTIVE'
});

const createBillerData = () => ({
    billerId: 10,
    adminId: 20,
    name: 'Electricity Company',
    status: 'ACTIVE'
});

const createMockResponse = () => ({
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
});


// =====================================================
// 1. BillerService Class Tests
// =====================================================

describe('BillerService Class', () => {

    it('should create Service successfully', () => {
        const service = new BillerService(createServiceData());

        assert.equal(service.serviceId, 1);
        assert.equal(service.billerId, 10);
        assert.equal(service.adminId, 20);
        assert.equal(service.name, 'Electricity');
        assert.equal(service.minAmount, 10);
        assert.equal(service.maxAmount, 1000);
        assert.equal(service.status, 'ACTIVE');
    });

    it('should use null as default serviceId', () => {
        const service = new BillerService({
            billerId: 10,
            adminId: 20,
            name: 'Electricity',
            minAmount: 10,
            maxAmount: 1000
        });

        assert.equal(service.serviceId, null);
    });

    it('should use ACTIVE as default status', () => {
        const service = new BillerService({
            billerId: 10,
            adminId: 20,
            name: 'Electricity',
            minAmount: 10,
            maxAmount: 1000
        });

        assert.equal(service.status, 'ACTIVE');
    });

    it('should allow DISABLED status', () => {
        const service = new BillerService({
            ...createServiceData(),
            status: 'DISABLED'
        });

        assert.equal(service.status, 'DISABLED');
    });

    it('should throw when billerId is missing', () => {
        assert.throws(
            () => new BillerService({
                adminId: 20,
                name: 'Electricity',
                minAmount: 10,
                maxAmount: 1000
            }),
            { message: 'Biller ID is required' }
        );
    });

    it('should throw when billerId is zero', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                billerId: 0
            }),
            { message: 'Biller ID is required' }
        );
    });

    it('should throw when adminId is missing', () => {
        assert.throws(
            () => new BillerService({
                billerId: 10,
                name: 'Electricity',
                minAmount: 10,
                maxAmount: 1000
            }),
            { message: 'Admin ID is required' }
        );
    });

    it('should throw when adminId is zero', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                adminId: 0
            }),
            { message: 'Admin ID is required' }
        );
    });

    it('should throw when name is missing', () => {
        assert.throws(
            () => new BillerService({
                billerId: 10,
                adminId: 20,
                minAmount: 10,
                maxAmount: 1000
            }),
            { message: 'Service name is required' }
        );
    });

    it('should throw when name is not a string', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                name: 123
            }),
            { message: 'Service name is required' }
        );
    });

    it('should throw when name is empty', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                name: '   '
            }),
            { message: 'Service name is required' }
        );
    });

    it('should throw when minAmount is negative', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                minAmount: -1
            }),
            { message: 'Invalid minimum amount' }
        );
    });

    it('should throw when minAmount is not a number', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                minAmount: '10'
            }),
            { message: 'Invalid minimum amount' }
        );
    });

    it('should throw when minAmount is NaN', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                minAmount: NaN
            }),
            { message: 'Invalid minimum amount' }
        );
    });

    it('should throw when minAmount is Infinity', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                minAmount: Infinity
            }),
            { message: 'Invalid minimum amount' }
        );
    });

    it('should allow minAmount equal to zero', () => {
        const service = new BillerService({
            ...createServiceData(),
            minAmount: 0
        });

        assert.equal(service.minAmount, 0);
    });

    it('should throw when maxAmount is zero', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                maxAmount: 0
            }),
            { message: 'Invalid maximum amount' }
        );
    });

    it('should throw when maxAmount is negative', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                maxAmount: -100
            }),
            { message: 'Invalid maximum amount' }
        );
    });

    it('should throw when maxAmount is not a number', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                maxAmount: '1000'
            }),
            { message: 'Invalid maximum amount' }
        );
    });

    it('should throw when maxAmount is NaN', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                maxAmount: NaN
            }),
            { message: 'Invalid maximum amount' }
        );
    });

    it('should throw when maxAmount is Infinity', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                maxAmount: Infinity
            }),
            { message: 'Invalid maximum amount' }
        );
    });

    it('should throw when minAmount exceeds maxAmount', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                minAmount: 1000,
                maxAmount: 100
            }),
            { message: 'Minimum amount cannot exceed maximum amount' }
        );
    });

    it('should allow minAmount equal to maxAmount', () => {
        const service = new BillerService({
            ...createServiceData(),
            minAmount: 100,
            maxAmount: 100
        });

        assert.equal(service.minAmount, service.maxAmount);
    });

    it('should throw when status is invalid', () => {
        assert.throws(
            () => new BillerService({
                ...createServiceData(),
                status: 'PENDING'
            }),
            { message: 'Invalid service status' }
        );
    });

});


// =====================================================
// 2. BillerService Use Cases Tests
// =====================================================

describe('BillerService Use Cases', () => {

    it('should create Service and return created data', async () => {
        const expected = createServiceData();

        const serviceDB = {
            create: async (service) => {
                assert.ok(service instanceof BillerService);
                assert.equal(service.billerId, 10);
                return expected;
            }
        };

        const billerDB = {
            getById: async (id) => {
                assert.equal(id, 10);
                return createBillerData();
            }
        };

        const result = await useCases.createService(
            createServiceData(),
            serviceDB,
            billerDB
        );

        assert.deepEqual(result, expected);
    });

    it('should throw when creating Service for missing Biller', async () => {
        let createCalled = false;

        const serviceDB = {
            create: async () => {
                createCalled = true;
            }
        };

        const billerDB = {
            getById: async () => null
        };

        await assert.rejects(
            useCases.createService(
                createServiceData(),
                serviceDB,
                billerDB
            ),
            { message: 'Biller not found' }
        );

        assert.equal(createCalled, false);
    });

    it('should reject invalid amount limits during creation', async () => {
        let createCalled = false;

        const serviceDB = {
            create: async () => {
                createCalled = true;
            }
        };

        const billerDB = {
            getById: async () => createBillerData()
        };

        await assert.rejects(
            useCases.createService(
                {
                    ...createServiceData(),
                    minAmount: 1000,
                    maxAmount: 100
                },
                serviceDB,
                billerDB
            ),
            { message: 'Minimum amount cannot exceed maximum amount' }
        );

        assert.equal(createCalled, false);
    });

    it('should reject null amount limits during creation', async () => {
        const billerDB = {
            getById: async () => createBillerData()
        };

        const serviceDB = {
            create: async () => {
                assert.fail('Create should not be called');
            }
        };

        await assert.rejects(
            useCases.createService(
                {
                    ...createServiceData(),
                    minAmount: null
                },
                serviceDB,
                billerDB
            ),
            { message: 'Invalid amount limits' }
        );
    });

    it('should reject non-numeric amount limits during creation', async () => {
        const billerDB = {
            getById: async () => createBillerData()
        };

        const serviceDB = {
            create: async () => {
                assert.fail('Create should not be called');
            }
        };

        await assert.rejects(
            useCases.createService(
                {
                    ...createServiceData(),
                    minAmount: 'invalid'
                },
                serviceDB,
                billerDB
            ),
            { message: 'Invalid amount limits' }
        );
    });

    it('should reject negative minimum amount during creation', async () => {
        const billerDB = {
            getById: async () => createBillerData()
        };

        const serviceDB = {
            create: async () => {
                assert.fail('Create should not be called');
            }
        };

        await assert.rejects(
            useCases.createService(
                {
                    ...createServiceData(),
                    minAmount: -1
                },
                serviceDB,
                billerDB
            ),
            { message: 'Invalid amount limits' }
        );
    });

    it('should reject zero maximum amount during creation', async () => {
        const billerDB = {
            getById: async () => createBillerData()
        };

        const serviceDB = {
            create: async () => {
                assert.fail('Create should not be called');
            }
        };

        await assert.rejects(
            useCases.createService(
                {
                    ...createServiceData(),
                    maxAmount: 0
                },
                serviceDB,
                billerDB
            ),
            { message: 'Invalid amount limits' }
        );
    });

    it('should get Service by ID', async () => {
        const expected = createServiceData();

        const db = {
            getById: async (id) => {
                assert.equal(id, 1);
                return expected;
            }
        };

        const result = await useCases.getService(1, db);

        assert.deepEqual(result, expected);
    });

    it('should throw when Service does not exist', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            useCases.getService(999, db),
            { message: 'Service not found' }
        );
    });

    it('should get all Services', async () => {
        const expected = [createServiceData()];

        const db = {
            getAll: async () => expected
        };

        const result = await useCases.getAllServices(db);

        assert.deepEqual(result, expected);
    });

    it('should return empty array when no Services exist', async () => {
        const db = {
            getAll: async () => []
        };

        const result = await useCases.getAllServices(db);

        assert.deepEqual(result, []);
    });

    it('should get Services by Biller ID', async () => {
        const expected = [createServiceData()];

        const serviceDB = {
            getByBillerId: async (id) => {
                assert.equal(id, 10);
                return expected;
            }
        };

        const billerDB = {
            getById: async (id) => {
                assert.equal(id, 10);
                return createBillerData();
            }
        };

        const result = await useCases.getServicesByBiller(
            10,
            serviceDB,
            billerDB
        );

        assert.deepEqual(result, expected);
    });

    it('should throw when Biller does not exist while getting Services', async () => {
        let getServicesCalled = false;

        const serviceDB = {
            getByBillerId: async () => {
                getServicesCalled = true;
                return [];
            }
        };

        const billerDB = {
            getById: async () => null
        };

        await assert.rejects(
            useCases.getServicesByBiller(
                999,
                serviceDB,
                billerDB
            ),
            { message: 'Biller not found' }
        );

        assert.equal(getServicesCalled, false);
    });

    it('should update Service and return updated data', async () => {
        const updated = {
            ...createServiceData(),
            name: 'Updated Electricity'
        };

        const db = {
            getById: async () => createServiceData(),

            update: async (id, data) => {
                assert.equal(id, 1);
                assert.equal(data.name, 'Updated Electricity');
                return updated;
            }
        };

        const result = await useCases.updateService(
            1,
            {
                adminId: 20,
                name: 'Updated Electricity',
                minAmount: 20,
                maxAmount: 2000
            },
            db
        );

        assert.deepEqual(result, updated);
    });

    it('should not update Service when it does not exist', async () => {
        let updateCalled = false;

        const db = {
            getById: async () => null,

            update: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            useCases.updateService(
                999,
                {
                    minAmount: 10,
                    maxAmount: 100
                },
                db
            ),
            { message: 'Service not found' }
        );

        assert.equal(updateCalled, false);
    });

    it('should reject invalid amount limits during update', async () => {
        let updateCalled = false;

        const db = {
            getById: async () => createServiceData(),

            update: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            useCases.updateService(
                1,
                {
                    minAmount: 500,
                    maxAmount: 100
                },
                db
            ),
            { message: 'Minimum amount cannot exceed maximum amount' }
        );

        assert.equal(updateCalled, false);
    });

    it('should update Service status to DISABLED', async () => {
        const updated = {
            ...createServiceData(),
            status: 'DISABLED'
        };

        const db = {
            getById: async () => createServiceData(),

            updateStatus: async (id, status) => {
                assert.equal(id, 1);
                assert.equal(status, 'DISABLED');
                return updated;
            }
        };

        const result = await useCases.updateServiceStatus(
            1,
            'DISABLED',
            db
        );

        assert.deepEqual(result, updated);
    });

    it('should update Service status to ACTIVE', async () => {
        const updated = createServiceData();

        const db = {
            getById: async () => ({
                ...updated,
                status: 'DISABLED'
            }),

            updateStatus: async (id, status) => {
                assert.equal(status, 'ACTIVE');
                return updated;
            }
        };

        const result = await useCases.updateServiceStatus(
            1,
            'ACTIVE',
            db
        );

        assert.deepEqual(result, updated);
    });

    it('should reject invalid Service status', async () => {
        let updateCalled = false;

        const db = {
            getById: async () => createServiceData(),

            updateStatus: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            useCases.updateServiceStatus(1, 'PENDING', db),
            { message: 'Invalid service status' }
        );

        assert.equal(updateCalled, false);
    });

    it('should not update status when Service does not exist', async () => {
        let updateCalled = false;

        const db = {
            getById: async () => null,

            updateStatus: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            useCases.updateServiceStatus(999, 'ACTIVE', db),
            { message: 'Service not found' }
        );

        assert.equal(updateCalled, false);
    });

});


// =====================================================
// 3. BillerService Database Tests
// =====================================================

describe('BillerService Database', () => {

    const runDBTest = async (expectedResult, callback) => {
        const calls = {
            inputs: [],
            query: null
        };

        const request = {
            input(name, type, value) {
                calls.inputs.push({ name, type, value });
                return this;
            },

            async query(query) {
                calls.query = query;
                return expectedResult;
            }
        };

        const requestMock = mock.method(
            pool,
            'request',
            () => request
        );

        try {
            await callback(calls);
        } finally {
            requestMock.mock.restore();
        }
    };

    it('should create Service and return inserted row', async () => {
        const expected = createServiceData();

        await runDBTest({ recordset: [expected] }, async (calls) => {
            const result = await serviceDB.create(expected);

            assert.deepEqual(result, expected);

            assert.deepEqual(
                calls.inputs.map(item => item.value),
                [10, 20, 'Electricity', 10, 1000, 'ACTIVE']
            );

            assert.match(calls.query, /INSERT INTO BillerService/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when create returns no row', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.create(createServiceData());

            assert.equal(result, null);
        });
    });

    it('should get Service by ID', async () => {
        const expected = createServiceData();

        await runDBTest({ recordset: [expected] }, async (calls) => {
            const result = await serviceDB.getById(1);

            assert.deepEqual(result, expected);
            assert.equal(calls.inputs[0].value, 1);
            assert.match(calls.query, /WHERE serviceId = @serviceId/i);
        });
    });

    it('should return null when Service is not found', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.getById(999);

            assert.equal(result, null);
        });
    });

    it('should get all Services', async () => {
        const expected = [createServiceData()];

        await runDBTest({ recordset: expected }, async (calls) => {
            const result = await serviceDB.getAll();

            assert.deepEqual(result, expected);
            assert.match(calls.query, /FROM BillerService/i);
        });
    });

    it('should return empty array when no Services exist', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.getAll();

            assert.deepEqual(result, []);
        });
    });

    it('should get Services by Biller ID', async () => {
        const expected = [createServiceData()];

        await runDBTest({ recordset: expected }, async (calls) => {
            const result = await serviceDB.getByBillerId(10);

            assert.deepEqual(result, expected);
            assert.equal(calls.inputs[0].value, 10);
            assert.match(calls.query, /WHERE billerId = @billerId/i);
        });
    });

    it('should return empty array when Biller has no Services', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.getByBillerId(10);

            assert.deepEqual(result, []);
        });
    });

    it('should update Service and return updated row', async () => {
        const updated = {
            ...createServiceData(),
            name: 'Updated Electricity'
        };

        await runDBTest({ recordset: [updated] }, async (calls) => {
            const result = await serviceDB.update(1, {
                adminId: 20,
                name: 'Updated Electricity',
                minAmount: 20,
                maxAmount: 2000
            });

            assert.deepEqual(result, updated);

            assert.deepEqual(
                calls.inputs.map(item => item.value),
                [1, 20, 'Updated Electricity', 20, 2000]
            );

            assert.match(calls.query, /UPDATE BillerService/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when update affects no rows', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.update(999, {
                adminId: 20,
                name: 'Updated',
                minAmount: 10,
                maxAmount: 100
            });

            assert.equal(result, null);
        });
    });

    it('should update Service status and return updated row', async () => {
        const updated = {
            ...createServiceData(),
            status: 'DISABLED'
        };

        await runDBTest({ recordset: [updated] }, async (calls) => {
            const result = await serviceDB.updateStatus(1, 'DISABLED');

            assert.deepEqual(result, updated);

            assert.deepEqual(
                calls.inputs.map(item => item.value),
                [1, 'DISABLED']
            );

            assert.match(calls.query, /UPDATE BillerService/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when status update affects no rows', async () => {
        await runDBTest({ recordset: [] }, async () => {
            const result = await serviceDB.updateStatus(999, 'ACTIVE');

            assert.equal(result, null);
        });
    });

});


// =====================================================
// 4. BillerService Controller Tests
// =====================================================

describe('BillerService Controller', () => {

    it('should create Service and return 201 with data', async () => {
        const expected = createServiceData();

        const useCaseMock = mock.method(
            useCases,
            'createService',
            async (data, db, biller) => {
                assert.deepEqual(data, expected);
                assert.equal(db, serviceDB);
                assert.ok(biller);
                return expected;
            }
        );

        try {
            const res = createMockResponse();

            await controller.createService({
                body: expected
            }, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body, {
                message: 'Service created successfully',
                data: expected
            });

            assert.equal(useCaseMock.mock.callCount(), 1);
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when creating Service fails', async () => {
        const useCaseMock = mock.method(
            useCases,
            'createService',
            async () => {
                throw new Error('Biller not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.createService({ body: {} }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Biller not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should get Service and return 200', async () => {
        const expected = createServiceData();

        const useCaseMock = mock.method(
            useCases,
            'getService',
            async (id, db) => {
                assert.equal(id, '1');
                assert.equal(db, serviceDB);
                return expected;
            }
        );

        try {
            const res = createMockResponse();

            await controller.getService({
                params: { serviceId: '1' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, { data: expected });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 404 when Service is not found', async () => {
        const useCaseMock = mock.method(
            useCases,
            'getService',
            async () => {
                throw new Error('Service not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.getService({
                params: { serviceId: '999' }
            }, res);

            assert.equal(res.statusCode, 404);
            assert.deepEqual(res.body, {
                message: 'Service not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should get all Services', async () => {
        const expected = [createServiceData()];

        const useCaseMock = mock.method(
            useCases,
            'getAllServices',
            async (db) => {
                assert.equal(db, serviceDB);
                return expected;
            }
        );

        try {
            const res = createMockResponse();

            await controller.getAllServices({}, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, { data: expected });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when getting all Services fails', async () => {
        const useCaseMock = mock.method(
            useCases,
            'getAllServices',
            async () => {
                throw new Error('Database error');
            }
        );

        try {
            const res = createMockResponse();

            await controller.getAllServices({}, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Database error'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should get Services by Biller', async () => {
        const expected = [createServiceData()];

        const useCaseMock = mock.method(
            useCases,
            'getServicesByBiller',
            async (id, db, biller) => {
                assert.equal(id, '10');
                assert.equal(db, serviceDB);
                assert.ok(biller);
                return expected;
            }
        );

        try {
            const res = createMockResponse();

            await controller.getServicesByBiller({
                params: { billerId: '10' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, { data: expected });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when Biller is not found in getServicesByBiller', async () => {
        const useCaseMock = mock.method(
            useCases,
            'getServicesByBiller',
            async () => {
                throw new Error('Biller not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.getServicesByBiller({
                params: { billerId: '999' }
            }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Biller not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should update Service and return 200 with data', async () => {
        const updated = {
            ...createServiceData(),
            name: 'Updated Electricity'
        };

        const useCaseMock = mock.method(
            useCases,
            'updateService',
            async (id, data, db) => {
                assert.equal(id, '1');
                assert.equal(data.name, 'Updated Electricity');
                assert.equal(db, serviceDB);
                return updated;
            }
        );

        try {
            const res = createMockResponse();

            await controller.updateService({
                params: { serviceId: '1' },
                body: { name: 'Updated Electricity' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                message: 'Service updated successfully',
                data: updated
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when updating Service fails', async () => {
        const useCaseMock = mock.method(
            useCases,
            'updateService',
            async () => {
                throw new Error('Service not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.updateService({
                params: { serviceId: '999' },
                body: {}
            }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Service not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should update Service status and return 200 with data', async () => {
        const updated = {
            ...createServiceData(),
            status: 'DISABLED'
        };

        const useCaseMock = mock.method(
            useCases,
            'updateServiceStatus',
            async (id, status, db) => {
                assert.equal(id, '1');
                assert.equal(status, 'DISABLED');
                assert.equal(db, serviceDB);
                return updated;
            }
        );

        try {
            const res = createMockResponse();

            await controller.updateServiceStatus({
                params: { serviceId: '1' },
                body: { status: 'DISABLED' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                message: 'Service status updated successfully',
                data: updated
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when updating Service status fails', async () => {
        const useCaseMock = mock.method(
            useCases,
            'updateServiceStatus',
            async () => {
                throw new Error('Invalid service status');
            }
        );

        try {
            const res = createMockResponse();

            await controller.updateServiceStatus({
                params: { serviceId: '1' },
                body: { status: 'PENDING' }
            }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Invalid service status'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

});


// =====================================================
// 5. BillerService Routes Tests
// =====================================================

describe('BillerService Routes', () => {

    it('should register all expected routes', () => {
        const registeredRoutes = routes.stack
            .filter(layer => layer.route)
            .map(layer => ({
                path: layer.route.path,
                methods: Object.keys(layer.route.methods)
            }));

        assert.deepEqual(registeredRoutes, [
            { path: '/', methods: ['post'] },
            { path: '/', methods: ['get'] },
            { path: '/biller/:billerId', methods: ['get'] },
            { path: '/:serviceId', methods: ['get'] },
            { path: '/:serviceId', methods: ['put'] },
            { path: '/:serviceId/status', methods: ['patch'] }
        ]);
    });

    it('should connect routes to the correct controller functions', () => {
        const registeredRoutes = routes.stack
            .filter(layer => layer.route);

        assert.equal(
            registeredRoutes[0].route.stack[0].handle,
            controller.createService
        );

        assert.equal(
            registeredRoutes[1].route.stack[0].handle,
            controller.getAllServices
        );

        assert.equal(
            registeredRoutes[2].route.stack[0].handle,
            controller.getServicesByBiller
        );

        assert.equal(
            registeredRoutes[3].route.stack[0].handle,
            controller.getService
        );

        assert.equal(
            registeredRoutes[4].route.stack[0].handle,
            controller.updateService
        );

        assert.equal(
            registeredRoutes[5].route.stack[0].handle,
            controller.updateServiceStatus
        );
    });

});
