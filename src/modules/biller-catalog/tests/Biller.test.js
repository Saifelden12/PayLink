
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

// Class
const Biller = require('../business/classes/Biller');

// Use Cases
const billerUseCases = require('../business/use-cases/BillerUseCases');

// Database
const billerDB = require('../database/BillerDB');
const { pool } = require('../../../config/database');

// Controller
const billerController = require('../presentation/controllers/BillerController');

// Routes
const billerRoutes = require('../presentation/routes/BillerRoutes');


// =====================================================
// Helpers
// =====================================================

const createBillerData = () => ({
    billerId: 1,
    adminId: 10,
    name: 'Electricity',
    status: 'ACTIVE'
});

const createMockResponse = () => {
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


// =====================================================
// 1. Biller Class Tests
// =====================================================

describe('Biller Class', () => {

    it('should create a Biller successfully', () => {
        const biller = new Biller(createBillerData());

        assert.equal(biller.billerId, 1);
        assert.equal(biller.adminId, 10);
        assert.equal(biller.name, 'Electricity');
        assert.equal(biller.status, 'ACTIVE');
    });

    it('should use null as default billerId', () => {
        const biller = new Biller({
            adminId: 10,
            name: 'Electricity'
        });

        assert.equal(biller.billerId, null);
    });

    it('should use ACTIVE as default status', () => {
        const biller = new Biller({
            adminId: 10,
            name: 'Electricity'
        });

        assert.equal(biller.status, 'ACTIVE');
    });

    it('should allow DISABLED status', () => {
        const biller = new Biller({
            adminId: 10,
            name: 'Electricity',
            status: 'DISABLED'
        });

        assert.equal(biller.status, 'DISABLED');
    });

    it('should throw error when adminId is missing', () => {
        assert.throws(
            () => new Biller({
                name: 'Electricity'
            }),
            { message: 'Admin ID is required' }
        );
    });

    it('should throw error when adminId is zero', () => {
        assert.throws(
            () => new Biller({
                adminId: 0,
                name: 'Electricity'
            }),
            { message: 'Admin ID is required' }
        );
    });

    it('should throw error when name is missing', () => {
        assert.throws(
            () => new Biller({
                adminId: 10
            }),
            { message: 'Biller name is required' }
        );
    });

    it('should throw error when name is not a string', () => {
        assert.throws(
            () => new Biller({
                adminId: 10,
                name: 123
            }),
            { message: 'Biller name is required' }
        );
    });

    it('should throw error when name is empty', () => {
        assert.throws(
            () => new Biller({
                adminId: 10,
                name: '   '
            }),
            { message: 'Biller name is required' }
        );
    });

    it('should throw error when status is invalid', () => {
        assert.throws(
            () => new Biller({
                adminId: 10,
                name: 'Electricity',
                status: 'PENDING'
            }),
            { message: 'Invalid biller status' }
        );
    });

});


// =====================================================
// 2. Biller Use Cases Tests
// =====================================================

describe('Biller Use Cases', () => {

    it('should create a Biller successfully and return it', async () => {
        const data = createBillerData();
        const createdBiller = { ...data };

        const db = {
            create: async (biller) => {
                assert.ok(biller instanceof Biller);
                assert.equal(biller.adminId, data.adminId);
                assert.equal(biller.name, data.name);

                return createdBiller;
            }
        };

        const result = await billerUseCases.createBiller(data, db);

        assert.deepEqual(result, createdBiller);
    });

    it('should throw error when creating Biller with invalid data', async () => {
        const db = {
            create: async () => {
                throw new Error('Should not be called');
            }
        };

        await assert.rejects(
            billerUseCases.createBiller({
                adminId: 10,
                name: ''
            }, db),
            { message: 'Biller name is required' }
        );
    });

    it('should get a Biller by ID', async () => {
        const expectedBiller = createBillerData();

        const db = {
            getById: async (id) => {
                assert.equal(id, 1);
                return expectedBiller;
            }
        };

        const result = await billerUseCases.getBiller(1, db);

        assert.deepEqual(result, expectedBiller);
    });

    it('should throw error when Biller does not exist', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            billerUseCases.getBiller(999, db),
            { message: 'Biller not found' }
        );
    });

    it('should get all Billers', async () => {
        const expectedBillers = [
            createBillerData(),
            {
                billerId: 2,
                adminId: 11,
                name: 'Water',
                status: 'ACTIVE'
            }
        ];

        const db = {
            getAll: async () => expectedBillers
        };

        const result = await billerUseCases.getAllBillers(db);

        assert.deepEqual(result, expectedBillers);
    });

    it('should return empty array when no Billers exist', async () => {
        const db = {
            getAll: async () => []
        };

        const result = await billerUseCases.getAllBillers(db);

        assert.deepEqual(result, []);
    });

    it('should update a Biller successfully and return updated data', async () => {
        const updatedBiller = {
            ...createBillerData(),
            name: 'Updated Electricity'
        };

        const db = {
            getById: async () => createBillerData(),

            update: async (id, data) => {
                assert.equal(id, 1);
                assert.equal(data.name, 'Updated Electricity');

                return updatedBiller;
            }
        };

        const result = await billerUseCases.updateBiller(
            1,
            { adminId: 10, name: 'Updated Electricity' },
            db
        );

        assert.deepEqual(result, updatedBiller);
    });

    it('should not update a Biller that does not exist', async () => {
        let updateCalled = false;

        const db = {
            getById: async () => null,

            update: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            billerUseCases.updateBiller(
                999,
                { adminId: 10, name: 'Updated' },
                db
            ),
            { message: 'Biller not found' }
        );

        assert.equal(updateCalled, false);
    });

    it('should update Biller status to DISABLED', async () => {
        const updatedBiller = {
            ...createBillerData(),
            status: 'DISABLED'
        };

        const db = {
            getById: async () => createBillerData(),

            updateStatus: async (id, status) => {
                assert.equal(id, 1);
                assert.equal(status, 'DISABLED');

                return updatedBiller;
            }
        };

        const result = await billerUseCases.updateBillerStatus(
            1,
            'DISABLED',
            db
        );

        assert.deepEqual(result, updatedBiller);
    });

    it('should update Biller status to ACTIVE', async () => {
        const updatedBiller = createBillerData();

        const db = {
            getById: async () => ({
                ...updatedBiller,
                status: 'DISABLED'
            }),

            updateStatus: async (id, status) => {
                assert.equal(status, 'ACTIVE');
                return updatedBiller;
            }
        };

        const result = await billerUseCases.updateBillerStatus(
            1,
            'ACTIVE',
            db
        );

        assert.deepEqual(result, updatedBiller);
    });

    it('should throw error when updating with invalid status', async () => {
        let updateStatusCalled = false;

        const db = {
            getById: async () => createBillerData(),

            updateStatus: async () => {
                updateStatusCalled = true;
            }
        };

        await assert.rejects(
            billerUseCases.updateBillerStatus(1, 'PENDING', db),
            { message: 'Invalid biller status' }
        );

        assert.equal(updateStatusCalled, false);
    });

    it('should not update status when Biller does not exist', async () => {
        let updateStatusCalled = false;

        const db = {
            getById: async () => null,

            updateStatus: async () => {
                updateStatusCalled = true;
            }
        };

        await assert.rejects(
            billerUseCases.updateBillerStatus(999, 'ACTIVE', db),
            { message: 'Biller not found' }
        );

        assert.equal(updateStatusCalled, false);
    });

});


// =====================================================
// 3. Biller Database Tests
// =====================================================

describe('Biller Database', () => {

    const runDBTest = async (t, expectedResult, callback) => {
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

    it('should create a Biller and return inserted row', async (t) => {
        const expectedBiller = createBillerData();

        await runDBTest(t, {
            recordset: [expectedBiller]
        }, async (calls) => {
            const result = await billerDB.create(createBillerData());

            assert.deepEqual(result, expectedBiller);

            assert.deepEqual(
                calls.inputs.map(input => input.value),
                [10, 'Electricity', 'ACTIVE']
            );

            assert.match(calls.query, /INSERT INTO Biller/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when create has no returned row', async (t) => {
        await runDBTest(t, {
            recordset: []
        }, async () => {
            const result = await billerDB.create(createBillerData());

            assert.equal(result, null);
        });
    });

    it('should get Biller by ID', async (t) => {
        const expectedBiller = createBillerData();

        await runDBTest(t, {
            recordset: [expectedBiller]
        }, async (calls) => {
            const result = await billerDB.getById(1);

            assert.deepEqual(result, expectedBiller);
            assert.equal(calls.inputs[0].value, 1);
            assert.match(calls.query, /WHERE billerId = @billerId/i);
        });
    });

    it('should return null when Biller is not found', async (t) => {
        await runDBTest(t, {
            recordset: []
        }, async () => {
            const result = await billerDB.getById(999);

            assert.equal(result, null);
        });
    });

    it('should get all Billers', async (t) => {
        const expectedBillers = [
            createBillerData(),
            {
                billerId: 2,
                adminId: 11,
                name: 'Water',
                status: 'ACTIVE'
            }
        ];

        await runDBTest(t, {
            recordset: expectedBillers
        }, async (calls) => {
            const result = await billerDB.getAll();

            assert.deepEqual(result, expectedBillers);
            assert.match(calls.query, /SELECT \*/i);
            assert.match(calls.query, /FROM Biller/i);
        });
    });

    it('should return empty array when no Billers exist', async (t) => {
        await runDBTest(t, {
            recordset: []
        }, async () => {
            const result = await billerDB.getAll();

            assert.deepEqual(result, []);
        });
    });

    it('should update a Biller and return updated row', async (t) => {
        const updatedBiller = {
            ...createBillerData(),
            name: 'Updated Electricity'
        };

        await runDBTest(t, {
            recordset: [updatedBiller]
        }, async (calls) => {
            const result = await billerDB.update(
                1,
                {
                    adminId: 10,
                    name: 'Updated Electricity'
                }
            );

            assert.deepEqual(result, updatedBiller);

            assert.deepEqual(
                calls.inputs.map(input => input.value),
                [1, 10, 'Updated Electricity']
            );

            assert.match(calls.query, /UPDATE Biller/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when update affects no rows', async (t) => {
        await runDBTest(t, {
            recordset: []
        }, async () => {
            const result = await billerDB.update(
                999,
                {
                    adminId: 10,
                    name: 'Updated'
                }
            );

            assert.equal(result, null);
        });
    });

    it('should update Biller status and return updated row', async (t) => {
        const updatedBiller = {
            ...createBillerData(),
            status: 'DISABLED'
        };

        await runDBTest(t, {
            recordset: [updatedBiller]
        }, async (calls) => {
            const result = await billerDB.updateStatus(1, 'DISABLED');

            assert.deepEqual(result, updatedBiller);

            assert.deepEqual(
                calls.inputs.map(input => input.value),
                [1, 'DISABLED']
            );

            assert.match(calls.query, /UPDATE Biller/i);
            assert.match(calls.query, /OUTPUT INSERTED\.\*/i);
        });
    });

    it('should return null when status update affects no rows', async (t) => {
        await runDBTest(t, {
            recordset: []
        }, async () => {
            const result = await billerDB.updateStatus(999, 'ACTIVE');

            assert.equal(result, null);
        });
    });

});


// =====================================================
// 4. Biller Controller Tests
// =====================================================

describe('Biller Controller', () => {

    it('should create Biller and return 201 with data', async () => {
        const expectedBiller = createBillerData();

        const useCaseMock = mock.method(
            billerUseCases,
            'createBiller',
            async (data, db) => {
                assert.deepEqual(data, createBillerData());
                assert.equal(db, billerDB);

                return expectedBiller;
            }
        );

        try {
            const req = {
                body: createBillerData()
            };

            const res = createMockResponse();

            await billerController.createBiller(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body, {
                message: 'Biller created successfully',
                data: expectedBiller
            });

            assert.equal(useCaseMock.mock.callCount(), 1);
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when creating Biller fails', async () => {
        const useCaseMock = mock.method(
            billerUseCases,
            'createBiller',
            async () => {
                throw new Error('Biller name is required');
            }
        );

        try {
            const res = createMockResponse();

            await billerController.createBiller(
                { body: {} },
                res
            );

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Biller name is required'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should get Biller and return 200', async () => {
        const expectedBiller = createBillerData();

        const useCaseMock = mock.method(
            billerUseCases,
            'getBiller',
            async (id, db) => {
                assert.equal(id, '1');
                assert.equal(db, billerDB);

                return expectedBiller;
            }
        );

        try {
            const res = createMockResponse();

            await billerController.getBiller(
                { params: { billerId: '1' } },
                res
            );

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                data: expectedBiller
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 404 when Biller is not found', async () => {
        const useCaseMock = mock.method(
            billerUseCases,
            'getBiller',
            async () => {
                throw new Error('Biller not found');
            }
        );

        try {
            const res = createMockResponse();

            await billerController.getBiller(
                { params: { billerId: '999' } },
                res
            );

            assert.equal(res.statusCode, 404);
            assert.deepEqual(res.body, {
                message: 'Biller not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should get all Billers and return 200', async () => {
        const expectedBillers = [createBillerData()];

        const useCaseMock = mock.method(
            billerUseCases,
            'getAllBillers',
            async (db) => {
                assert.equal(db, billerDB);
                return expectedBillers;
            }
        );

        try {
            const res = createMockResponse();

            await billerController.getAllBillers({}, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                data: expectedBillers
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when getting all Billers fails', async () => {
        const useCaseMock = mock.method(
            billerUseCases,
            'getAllBillers',
            async () => {
                throw new Error('Database error');
            }
        );

        try {
            const res = createMockResponse();

            await billerController.getAllBillers({}, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Database error'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should update Biller and return 200 with data', async () => {
        const updatedBiller = {
            ...createBillerData(),
            name: 'Updated Electricity'
        };

        const useCaseMock = mock.method(
            billerUseCases,
            'updateBiller',
            async (id, data, db) => {
                assert.equal(id, '1');
                assert.equal(data.name, 'Updated Electricity');
                assert.equal(db, billerDB);

                return updatedBiller;
            }
        );

        try {
            const res = createMockResponse();

            await billerController.updateBiller({
                params: { billerId: '1' },
                body: { name: 'Updated Electricity' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                message: 'Biller updated successfully',
                data: updatedBiller
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when updating Biller fails', async () => {
        const useCaseMock = mock.method(
            billerUseCases,
            'updateBiller',
            async () => {
                throw new Error('Biller not found');
            }
        );

        try {
            const res = createMockResponse();

            await billerController.updateBiller({
                params: { billerId: '999' },
                body: {}
            }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Biller not found'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should update Biller status and return 200 with data', async () => {
        const updatedBiller = {
            ...createBillerData(),
            status: 'DISABLED'
        };

        const useCaseMock = mock.method(
            billerUseCases,
            'updateBillerStatus',
            async (id, status, db) => {
                assert.equal(id, '1');
                assert.equal(status, 'DISABLED');
                assert.equal(db, billerDB);

                return updatedBiller;
            }
        );

        try {
            const res = createMockResponse();

            await billerController.updateBillerStatus({
                params: { billerId: '1' },
                body: { status: 'DISABLED' }
            }, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body, {
                message: 'Biller status updated successfully',
                data: updatedBiller
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

    it('should return 400 when updating Biller status fails', async () => {
        const useCaseMock = mock.method(
            billerUseCases,
            'updateBillerStatus',
            async () => {
                throw new Error('Invalid biller status');
            }
        );

        try {
            const res = createMockResponse();

            await billerController.updateBillerStatus({
                params: { billerId: '1' },
                body: { status: 'PENDING' }
            }, res);

            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, {
                message: 'Invalid biller status'
            });
        } finally {
            useCaseMock.mock.restore();
        }
    });

});


// =====================================================
// 5. Biller Routes Tests
// =====================================================

describe('Biller Routes', () => {

    it('should register all expected routes', () => {
        const routes = billerRoutes.stack
            .filter(layer => layer.route)
            .map(layer => ({
                path: layer.route.path,
                methods: Object.keys(layer.route.methods)
            }));

        assert.deepEqual(routes, [
            {
                path: '/',
                methods: ['post']
            },
            {
                path: '/',
                methods: ['get']
            },
            {
                path: '/:billerId',
                methods: ['get']
            },
            {
                path: '/:billerId',
                methods: ['put']
            },
            {
                path: '/:billerId/status',
                methods: ['patch']
            }
        ]);
    });

    it('should connect routes to the correct controller functions', () => {
        const routes = billerRoutes.stack
            .filter(layer => layer.route);

        assert.equal(
            routes[0].route.stack[0].handle,
            billerController.createBiller
        );

        assert.equal(
            routes[1].route.stack[0].handle,
            billerController.getAllBillers
        );

        assert.equal(
            routes[2].route.stack[0].handle,
            billerController.getBiller
        );

        assert.equal(
            routes[3].route.stack[0].handle,
            billerController.updateBiller
        );

        assert.equal(
            routes[4].route.stack[0].handle,
            billerController.updateBillerStatus
        );
    });

});
