
const { test } = require('node:test');
const assert = require('node:assert/strict');
const mock = require('node:test').mock;

// Imports
const Customer = require('../business/classes/Customer');
const customerUseCases = require('../business/use-cases/customerUseCases');
const customerDB = require('../database/CustomerDB');
const customerController = require('../presentation/controllers/CustomerController');
const customerRoutes = require('../presentation/routes/CustomerRoutes');
const { pool } = require('../../../config/database');


// Helpers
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

const validCustomer = {
    customerId: 1,
    userId: 10,
    name: 'Ahmed',
    phone: '01012345678',
    verificationLevel: 'BASIC',
    status: 'ACTIVE'
};


// =====================================================
// Customer Class Tests
// =====================================================

test('Customer Class', async (t) => {

    await t.test('should create a customer successfully', () => {
        const customer = new Customer(validCustomer);

        assert.equal(customer.customerId, 1);
        assert.equal(customer.userId, 10);
        assert.equal(customer.name, 'Ahmed');
        assert.equal(customer.phone, '01012345678');
        assert.equal(customer.verificationLevel, 'BASIC');
        assert.equal(customer.status, 'ACTIVE');
    });

    await t.test('should use default values', () => {
        const customer = new Customer({
            name: 'Ahmed',
            phone: '01012345678',
            status: 'ACTIVE'
        });

        assert.equal(customer.customerId, null);
        assert.equal(customer.userId, null);
        assert.equal(customer.verificationLevel, null);
    });

    await t.test('should throw error if name is missing', () => {
        assert.throws(
            () => new Customer({
                phone: '01012345678',
                status: 'ACTIVE'
            }),
            { message: 'Customer name is required' }
        );
    });

    await t.test('should throw error if name is empty', () => {
        assert.throws(
            () => new Customer({
                name: '   ',
                phone: '01012345678',
                status: 'ACTIVE'
            }),
            { message: 'Customer name is required' }
        );
    });

    await t.test('should throw error if phone is missing', () => {
        assert.throws(
            () => new Customer({
                name: 'Ahmed',
                status: 'ACTIVE'
            }),
            { message: 'Customer phone is required' }
        );
    });

    await t.test('should throw error if phone is empty', () => {
        assert.throws(
            () => new Customer({
                name: 'Ahmed',
                phone: '   ',
                status: 'ACTIVE'
            }),
            { message: 'Customer phone is required' }
        );
    });

    await t.test('should throw error if status is missing', () => {
        assert.throws(
            () => new Customer({
                name: 'Ahmed',
                phone: '01012345678'
            }),
            { message: 'Customer status is required' }
        );
    });

    await t.test('should throw error if status is empty', () => {
        assert.throws(
            () => new Customer({
                name: 'Ahmed',
                phone: '01012345678',
                status: '   '
            }),
            { message: 'Customer status is required' }
        );
    });
});


// =====================================================
// Customer Use Cases Tests
// =====================================================

test('Customer Use Cases', async (t) => {

    await t.test('createCustomer should create customer successfully', async () => {
        const db = {
            getByPhone: async () => null,
            createUser: async () => 10,
            createCustomer: async (customer) => customer
        };

        const result = await customerUseCases.createCustomer(
            validCustomer,
            db
        );

        assert.equal(result.userId, 10);
        assert.equal(result.name, 'Ahmed');
        assert.equal(result.phone, '01012345678');
    });

    await t.test('createCustomer should throw if phone already exists', async () => {
        const db = {
            getByPhone: async () => ({ customerId: 1 })
        };

        await assert.rejects(
            customerUseCases.createCustomer(validCustomer, db),
            { message: 'Phone number already exists' }
        );
    });

    await t.test('getCustomer should return customer', async () => {
        const db = {
            getById: async () => validCustomer
        };

        const result = await customerUseCases.getCustomer(1, db);

        assert.deepEqual(result, validCustomer);
    });

    await t.test('getCustomer should throw if customer does not exist', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            customerUseCases.getCustomer(1, db),
            { message: 'Customer not found' }
        );
    });

    await t.test('updateCustomer should update customer successfully', async () => {
        const updatedData = { ...validCustomer, name: 'Mohamed' };

        const db = {
            getById: async () => validCustomer,
            update: async () => updatedData
        };

        const result = await customerUseCases.updateCustomer(
            1,
            updatedData,
            db
        );

        assert.deepEqual(result, updatedData);
    });

    await t.test('updateCustomer should throw if customer does not exist', async () => {
        const db = {
            getById: async () => null,
            update: async () => {}
        };

        await assert.rejects(
            customerUseCases.updateCustomer(1, validCustomer, db),
            { message: 'Customer not found' }
        );
    });

    await t.test('getCustomerByUserId should return customer', async () => {
        const db = {
            getByUserId: async () => validCustomer
        };

        const result = await customerUseCases.getCustomerByUserId(10, db);

        assert.deepEqual(result, validCustomer);
    });

    await t.test('getCustomerByUserId should throw if customer does not exist', async () => {
        const db = {
            getByUserId: async () => null
        };

        await assert.rejects(
            customerUseCases.getCustomerByUserId(10, db),
            { message: 'Customer not found' }
        );
    });

    await t.test('updateCustomerBlockStatus should update status', async () => {
        const blockedCustomer = {
            ...validCustomer,
            status: 'BLOCKED',
            blockedUntil: new Date('2026-12-20')
        };

        const db = {
            getById: async () => validCustomer,
            updateBlockStatus: async () => blockedCustomer
        };

        const result = await customerUseCases.updateCustomerBlockStatus(
            1,
            'BLOCKED',
            blockedCustomer.blockedUntil,
            db
        );

        assert.deepEqual(result, blockedCustomer);
    });

    await t.test('updateCustomerBlockStatus should throw if customer does not exist', async () => {
        const db = {
            getById: async () => null,
            updateBlockStatus: async () => null
        };

        await assert.rejects(
            customerUseCases.updateCustomerBlockStatus(
                1,
                'BLOCKED',
                null,
                db
            ),
            { message: 'Customer not found' }
        );
    });
});


// =====================================================
// Customer DB Tests
// =====================================================

test('Customer DB', async (t) => {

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
                return { recordset };
            }
        };

        return request;
    };

    await t.test('createUser should execute insert query and return userId', async () => {
        const request = createMockRequest([{ userId: 10 }]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.createUser();

            assert.equal(result, 10);
            assert.equal(request.inputs.userType.value, 'Customer');
            assert.match(request.queryText, /INSERT INTO Users/);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('createCustomer should execute insert query', async () => {
        const request = createMockRequest();

        mock.method(pool, 'request', () => request);

        try {
            await customerDB.createCustomer(validCustomer);

            assert.equal(request.inputs.userId.value, 10);
            assert.equal(request.inputs.name.value, 'Ahmed');
            assert.equal(request.inputs.phone.value, '01012345678');
            assert.equal(request.inputs.verificationLevel.value, 'BASIC');
            assert.equal(request.inputs.status.value, 'ACTIVE');
            assert.match(request.queryText, /INSERT INTO Customer/);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getByPhone should return customer if found', async () => {
        const request = createMockRequest([validCustomer]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getByPhone('01012345678');

            assert.deepEqual(result, validCustomer);
            assert.equal(request.inputs.phone.value, '01012345678');
            assert.match(request.queryText, /WHERE phone = @phone/);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getByPhone should return null if not found', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getByPhone('01012345678');

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getById should return customer if found', async () => {
        const request = createMockRequest([validCustomer]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getById(1);

            assert.deepEqual(result, validCustomer);
            assert.equal(request.inputs.customerId.value, 1);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getById should return null if not found', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getById(1);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('update should execute update query', async () => {
        const request = createMockRequest();

        mock.method(pool, 'request', () => request);

        try {
            await customerDB.update(1, validCustomer);

            assert.equal(request.inputs.customerId.value, 1);
            assert.equal(request.inputs.name.value, 'Ahmed');
            assert.equal(request.inputs.phone.value, '01012345678');
            assert.equal(request.inputs.verificationLevel.value, 'BASIC');
            assert.equal(request.inputs.status.value, 'ACTIVE');
            assert.match(request.queryText, /UPDATE Customer/);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getByUserId should return customer if found', async () => {
        const request = createMockRequest([validCustomer]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getByUserId(10);

            assert.deepEqual(result, validCustomer);
            assert.equal(request.inputs.userId.value, 10);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getByUserId should return null if not found', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.getByUserId(10);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('updateBlockStatus should return updated customer', async () => {
        const blockedCustomer = {
            ...validCustomer,
            status: 'BLOCKED'
        };

        const request = createMockRequest([blockedCustomer]);

        mock.method(pool, 'request', () => request);

        try {
            const blockedUntil = new Date('2026-12-20');

            const result = await customerDB.updateBlockStatus(
                1,
                'BLOCKED',
                blockedUntil
            );

            assert.deepEqual(result, blockedCustomer);
            assert.equal(request.inputs.customerId.value, 1);
            assert.equal(request.inputs.status.value, 'BLOCKED');
            assert.equal(request.inputs.blockedUntil.value, blockedUntil);
            assert.match(request.queryText, /OUTPUT INSERTED\.\*/);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('updateBlockStatus should return null if no customer was updated', async () => {
        const request = createMockRequest([]);

        mock.method(pool, 'request', () => request);

        try {
            const result = await customerDB.updateBlockStatus(
                1,
                'BLOCKED',
                null
            );

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });
});


// =====================================================
// Customer Controller Tests
// =====================================================

test('Customer Controller', async (t) => {

    await t.test('createCustomer should return 201 on success', async () => {
        mock.method(customerUseCases, 'createCustomer', async () => validCustomer);

        try {
            const req = { body: validCustomer };
            const res = createResponse();

            await customerController.createCustomer(req, res);

            assert.equal(res.statusCode, 201);
            assert.equal(res.body.message, 'Customer created successfully');
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('createCustomer should return 400 on error', async () => {
        mock.method(customerUseCases, 'createCustomer', async () => {
            throw new Error('Phone number already exists');
        });

        try {
            const req = { body: validCustomer };
            const res = createResponse();

            await customerController.createCustomer(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Phone number already exists');
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getCustomer should return 200 on success', async () => {
        mock.method(customerUseCases, 'getCustomer', async () => validCustomer);

        try {
            const req = { params: { customerId: '1' } };
            const res = createResponse();

            await customerController.getCustomer(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, validCustomer);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('getCustomer should return 404 on error', async () => {
        mock.method(customerUseCases, 'getCustomer', async () => {
            throw new Error('Customer not found');
        });

        try {
            const req = { params: { customerId: '1' } };
            const res = createResponse();

            await customerController.getCustomer(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Customer not found');
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('updateCustomer should return 200 on success', async () => {
        mock.method(customerUseCases, 'updateCustomer', async () => validCustomer);

        try {
            const req = {
                params: { customerId: '1' },
                body: validCustomer
            };

            const res = createResponse();

            await customerController.updateCustomer(req, res);

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.message, 'Customer updated successfully');
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('updateCustomer should return 400 on error', async () => {
        mock.method(customerUseCases, 'updateCustomer', async () => {
            throw new Error('Customer not found');
        });

        try {
            const req = {
                params: { customerId: '1' },
                body: validCustomer
            };

            const res = createResponse();

            await customerController.updateCustomer(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Customer not found');
        } finally {
            mock.restoreAll();
        }
    });
});


// =====================================================
// Customer Routes Tests
// =====================================================

test('Customer Routes', async () => {
    const routes = customerRoutes.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: layer.route.methods
        }));

    assert.equal(routes.length, 3);

    assert.ok(routes.some(route =>
        route.path === '/' && route.methods.post
    ));

    assert.ok(routes.some(route =>
        route.path === '/:customerId' && route.methods.get
    ));

    assert.ok(routes.some(route =>
        route.path === '/:customerId' && route.methods.put
    ));
});
