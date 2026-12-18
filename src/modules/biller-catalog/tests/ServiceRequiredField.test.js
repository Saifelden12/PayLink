
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const ServiceRequiredField = require('../business/classes/ServiceRequiredField');
const useCases = require('../business/use-cases/ServiceRequiredFieldUseCases');
const serviceRequiredFieldDB = require('../database/ServiceRequiredFieldDB');

const { pool } = require('../../../config/database');

const controller = require('../presentation/controllers/ServiceRequiredFieldController');
const routes = require('../presentation/routes/ServiceRequiredFieldRoutes');

// Helpers
const createFieldData = (overrides = {}) => ({
    fieldId: 1,
    serviceId: 10,
    fieldName: 'National ID',
    fieldType: 'STRING',
    validationRule: 'Required',
    ...overrides
});

const createServiceData = () => ({
    serviceId: 10,
    billerId: 1,
    name: 'Electricity'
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

// ======================================================
// 1. CLASS TESTS
// ======================================================

describe('ServiceRequiredField Class', () => {

    it('should create a valid required field', () => {
        const field = new ServiceRequiredField(createFieldData());

        assert.equal(field.fieldId, 1);
        assert.equal(field.serviceId, 10);
        assert.equal(field.fieldName, 'National ID');
        assert.equal(field.fieldType, 'STRING');
        assert.equal(field.validationRule, 'Required');
    });

    it('should use null as default fieldId', () => {
        const data = createFieldData();
        delete data.fieldId;

        const field = new ServiceRequiredField(data);

        assert.equal(field.fieldId, null);
    });

    it('should use null as default validationRule', () => {
        const data = createFieldData();
        delete data.validationRule;

        const field = new ServiceRequiredField(data);

        assert.equal(field.validationRule, null);
    });

    it('should accept null validationRule', () => {
        const field = new ServiceRequiredField(
            createFieldData({ validationRule: null })
        );

        assert.equal(field.validationRule, null);
    });

    it('should throw if serviceId is missing', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ serviceId: undefined })
            ),
            /Valid Service ID is required/
        );
    });

    it('should throw if serviceId is zero', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ serviceId: 0 })
            ),
            /Valid Service ID is required/
        );
    });

    it('should throw if serviceId is negative', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ serviceId: -1 })
            ),
            /Valid Service ID is required/
        );
    });

    it('should throw if serviceId is not an integer', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ serviceId: 1.5 })
            ),
            /Valid Service ID is required/
        );
    });

    it('should throw if serviceId is a string', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ serviceId: '10' })
            ),
            /Valid Service ID is required/
        );
    });

    it('should throw if fieldName is missing', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldName: undefined })
            ),
            /Field name is required/
        );
    });

    it('should throw if fieldName is empty', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldName: '' })
            ),
            /Field name is required/
        );
    });

    it('should throw if fieldName contains only spaces', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldName: '   ' })
            ),
            /Field name is required/
        );
    });

    it('should throw if fieldName is not a string', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldName: 123 })
            ),
            /Field name is required/
        );
    });

    it('should throw if fieldType is missing', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldType: undefined })
            ),
            /Field type is required/
        );
    });

    it('should throw if fieldType is empty', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldType: '' })
            ),
            /Field type is required/
        );
    });

    it('should throw if fieldType contains only spaces', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldType: '   ' })
            ),
            /Field type is required/
        );
    });

    it('should throw if fieldType is not a string', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ fieldType: 123 })
            ),
            /Field type is required/
        );
    });

    it('should throw if validationRule is not a string or null', () => {
        assert.throws(
            () => new ServiceRequiredField(
                createFieldData({ validationRule: 123 })
            ),
            /Invalid validation rule/
        );
    });

    it('should accept an empty validationRule string', () => {
        const field = new ServiceRequiredField(
            createFieldData({ validationRule: '' })
        );

        assert.equal(field.validationRule, '');
    });
});


// ======================================================
// 2. USE CASES TESTS
// ======================================================

describe('ServiceRequiredField Use Cases', () => {

    it('should create a required field', async () => {
        const fieldData = createFieldData();
        const expected = { ...fieldData };

        const serviceDB = {
            getById: async () => createServiceData()
        };

        const fieldDB = {
            create: async (field) => {
                assert.ok(field instanceof ServiceRequiredField);
                return expected;
            }
        };

        const result = await useCases.createRequiredField(
            fieldData,
            fieldDB,
            serviceDB
        );

        assert.deepEqual(result, expected);
    });

    it('should throw if service does not exist during creation', async () => {
        const serviceDB = {
            getById: async () => null
        };

        const fieldDB = {
            create: async () => {
                assert.fail('Create should not be called');
            }
        };

        await assert.rejects(
            useCases.createRequiredField(
                createFieldData(),
                fieldDB,
                serviceDB
            ),
            /Service not found/
        );
    });

    it('should pass serviceId to service database during creation', async () => {
        let receivedId;

        const serviceDB = {
            getById: async (id) => {
                receivedId = id;
                return createServiceData();
            }
        };

        const fieldDB = {
            create: async () => ({ fieldId: 1 })
        };

        await useCases.createRequiredField(
            createFieldData(),
            fieldDB,
            serviceDB
        );

        assert.equal(receivedId, 10);
    });

    it('should propagate database errors during creation', async () => {
        const serviceDB = {
            getById: async () => createServiceData()
        };

        const fieldDB = {
            create: async () => {
                throw new Error('Database error');
            }
        };

        await assert.rejects(
            useCases.createRequiredField(
                createFieldData(),
                fieldDB,
                serviceDB
            ),
            /Database error/
        );
    });

    it('should get a required field by ID', async () => {
        const expected = createFieldData();

        const fieldDB = {
            getById: async () => expected
        };

        const result = await useCases.getRequiredField(1, fieldDB);

        assert.deepEqual(result, expected);
    });

    it('should throw if required field does not exist', async () => {
        const fieldDB = {
            getById: async () => null
        };

        await assert.rejects(
            useCases.getRequiredField(1, fieldDB),
            /Required field not found/
        );
    });

    it('should pass fieldId to database when getting a field', async () => {
        let receivedId;

        const fieldDB = {
            getById: async (id) => {
                receivedId = id;
                return createFieldData();
            }
        };

        await useCases.getRequiredField(5, fieldDB);

        assert.equal(receivedId, 5);
    });

    it('should get required fields by service', async () => {
        const expected = [
            createFieldData(),
            createFieldData({ fieldId: 2, fieldName: 'Account Number' })
        ];

        const serviceDB = {
            getById: async () => createServiceData()
        };

        const fieldDB = {
            getByServiceId: async () => expected
        };

        const result = await useCases.getRequiredFieldsByService(
            10,
            fieldDB,
            serviceDB
        );

        assert.deepEqual(result, expected);
    });

    it('should throw if service does not exist when getting its fields', async () => {
        const serviceDB = {
            getById: async () => null
        };

        const fieldDB = {
            getByServiceId: async () => {
                assert.fail('getByServiceId should not be called');
            }
        };

        await assert.rejects(
            useCases.getRequiredFieldsByService(
                10,
                fieldDB,
                serviceDB
            ),
            /Service not found/
        );
    });

    it('should pass serviceId to both required field and service databases', async () => {
        let serviceIdReceived;
        let fieldServiceIdReceived;

        const serviceDB = {
            getById: async (id) => {
                serviceIdReceived = id;
                return createServiceData();
            }
        };

        const fieldDB = {
            getByServiceId: async (id) => {
                fieldServiceIdReceived = id;
                return [];
            }
        };

        await useCases.getRequiredFieldsByService(
            15,
            fieldDB,
            serviceDB
        );

        assert.equal(serviceIdReceived, 15);
        assert.equal(fieldServiceIdReceived, 15);
    });

    it('should update a required field', async () => {
        const updatedData = {
            fieldName: 'Updated Name',
            fieldType: 'NUMBER',
            validationRule: 'Numeric'
        };

        const expected = { fieldId: 1, ...updatedData };

        const fieldDB = {
            getById: async () => createFieldData(),
            update: async () => expected
        };

        const result = await useCases.updateRequiredField(
            1,
            updatedData,
            fieldDB
        );

        assert.deepEqual(result, expected);
    });

    it('should throw if required field does not exist during update', async () => {
        const fieldDB = {
            getById: async () => null,
            update: async () => {
                assert.fail('Update should not be called');
            }
        };

        await assert.rejects(
            useCases.updateRequiredField(
                1,
                {},
                fieldDB
            ),
            /Required field not found/
        );
    });

    it('should pass fieldId and data to update database', async () => {
        let receivedId;
        let receivedData;

        const updatedData = {
            fieldName: 'Name',
            fieldType: 'STRING',
            validationRule: null
        };

        const fieldDB = {
            getById: async () => createFieldData(),
            update: async (id, data) => {
                receivedId = id;
                receivedData = data;
                return {};
            }
        };

        await useCases.updateRequiredField(
            7,
            updatedData,
            fieldDB
        );

        assert.equal(receivedId, 7);
        assert.deepEqual(receivedData, updatedData);
    });

    it('should delete a required field', async () => {
        const fieldDB = {
            getById: async () => createFieldData(),
            delete: async () => true
        };

        const result = await useCases.deleteRequiredField(1, fieldDB);

        assert.equal(result, true);
    });

    it('should throw if required field does not exist during deletion', async () => {
        const fieldDB = {
            getById: async () => null,
            delete: async () => {
                assert.fail('Delete should not be called');
            }
        };

        await assert.rejects(
            useCases.deleteRequiredField(1, fieldDB),
            /Required field not found/
        );
    });

    it('should pass fieldId to delete database', async () => {
        let receivedId;

        const fieldDB = {
            getById: async () => createFieldData(),
            delete: async (id) => {
                receivedId = id;
                return true;
            }
        };

        await useCases.deleteRequiredField(9, fieldDB);

        assert.equal(receivedId, 9);
    });

    it('should propagate database errors during update', async () => {
        const fieldDB = {
            getById: async () => createFieldData(),
            update: async () => {
                throw new Error('Update failed');
            }
        };

        await assert.rejects(
            useCases.updateRequiredField(1, {}, fieldDB),
            /Update failed/
        );
    });

    it('should propagate database errors during deletion', async () => {
        const fieldDB = {
            getById: async () => createFieldData(),
            delete: async () => {
                throw new Error('Delete failed');
            }
        };

        await assert.rejects(
            useCases.deleteRequiredField(1, fieldDB),
            /Delete failed/
        );
    });
});


// ======================================================
// 3. DATABASE TESTS
// ======================================================

describe('ServiceRequiredField Database', () => {

    const setupMockRequest = (recordset = [], rowsAffected = [1]) => {
        const inputs = {};
        let queryText = '';

        const request = {
            input: mock.fn((name, type, value) => {
                inputs[name] = { type, value };
                return request;
            }),

            query: mock.fn(async (query) => {
                queryText = query;
                return { recordset, rowsAffected };
            })
        };

        const requestMock = mock.method(pool, 'request', () => request);

        return {
            request,
            requestMock,
            inputs,
            getQuery: () => queryText,
            restore: () => requestMock.mock.restore()
        };
    };

    it('should create a required field and return inserted record', async () => {
        const expected = createFieldData();

        const db = setupMockRequest([expected]);

        try {
            const result = await serviceRequiredFieldDB.create(expected);

            assert.deepEqual(result, expected);

            assert.equal(db.inputs.serviceId.value, 10);
            assert.equal(db.inputs.fieldName.value, 'National ID');
            assert.equal(db.inputs.fieldType.value, 'STRING');
            assert.equal(db.inputs.validationRule.value, 'Required');

            assert.match(db.getQuery(), /INSERT INTO ServiceRequiredField/);
            assert.match(db.getQuery(), /OUTPUT INSERTED\.\*/);
        } finally {
            db.restore();
        }
    });

    it('should return null if create returns no record', async () => {
        const db = setupMockRequest([]);

        try {
            const result = await serviceRequiredFieldDB.create(
                createFieldData()
            );

            assert.equal(result, null);
        } finally {
            db.restore();
        }
    });

    it('should get required field by ID', async () => {
        const expected = createFieldData();

        const db = setupMockRequest([expected]);

        try {
            const result = await serviceRequiredFieldDB.getById(1);

            assert.deepEqual(result, expected);
            assert.equal(db.inputs.fieldId.value, 1);
            assert.match(db.getQuery(), /WHERE fieldId = @fieldId/);
        } finally {
            db.restore();
        }
    });

    it('should return null if field ID is not found', async () => {
        const db = setupMockRequest([]);

        try {
            const result = await serviceRequiredFieldDB.getById(999);

            assert.equal(result, null);
        } finally {
            db.restore();
        }
    });

    it('should get required fields by service ID', async () => {
        const expected = [
            createFieldData(),
            createFieldData({ fieldId: 2 })
        ];

        const db = setupMockRequest(expected);

        try {
            const result = await serviceRequiredFieldDB.getByServiceId(10);

            assert.deepEqual(result, expected);
            assert.equal(db.inputs.serviceId.value, 10);
            assert.match(db.getQuery(), /WHERE serviceId = @serviceId/);
        } finally {
            db.restore();
        }
    });

    it('should return empty array if service has no required fields', async () => {
        const db = setupMockRequest([]);

        try {
            const result = await serviceRequiredFieldDB.getByServiceId(10);

            assert.deepEqual(result, []);
        } finally {
            db.restore();
        }
    });

    it('should update a required field and return updated record', async () => {
        const updated = createFieldData({
            fieldName: 'Updated Name',
            fieldType: 'NUMBER',
            validationRule: 'Numeric'
        });

        const db = setupMockRequest([updated]);

        try {
            const result = await serviceRequiredFieldDB.update(1, {
                fieldName: 'Updated Name',
                fieldType: 'NUMBER',
                validationRule: 'Numeric'
            });

            assert.deepEqual(result, updated);

            assert.equal(db.inputs.fieldId.value, 1);
            assert.equal(db.inputs.fieldName.value, 'Updated Name');
            assert.equal(db.inputs.fieldType.value, 'NUMBER');
            assert.equal(db.inputs.validationRule.value, 'Numeric');

            assert.match(db.getQuery(), /UPDATE ServiceRequiredField/);
            assert.match(db.getQuery(), /OUTPUT INSERTED\.\*/);
        } finally {
            db.restore();
        }
    });

    it('should return null if update returns no record', async () => {
        const db = setupMockRequest([]);

        try {
            const result = await serviceRequiredFieldDB.update(999, {
                fieldName: 'Name',
                fieldType: 'STRING',
                validationRule: null
            });

            assert.equal(result, null);
        } finally {
            db.restore();
        }
    });

    it('should delete a required field successfully', async () => {
        const db = setupMockRequest([], [1]);

        try {
            const result = await serviceRequiredFieldDB.delete(1);

            assert.equal(result, true);
            assert.equal(db.inputs.fieldId.value, 1);
            assert.match(db.getQuery(), /DELETE FROM ServiceRequiredField/);
        } finally {
            db.restore();
        }
    });

    it('should return false if no field was deleted', async () => {
        const db = setupMockRequest([], [0]);

        try {
            const result = await serviceRequiredFieldDB.delete(999);

            assert.equal(result, false);
        } finally {
            db.restore();
        }
    });

    it('should propagate database errors', async () => {
        const request = {
            input: () => request,
            query: async () => {
                throw new Error('SQL error');
            }
        };

        const requestMock = mock.method(pool, 'request', () => request);

        try {
            await assert.rejects(
                serviceRequiredFieldDB.getById(1),
                /SQL error/
            );
        } finally {
            requestMock.mock.restore();
        }
    });
});


// ======================================================
// 4. CONTROLLER TESTS
// ======================================================

describe('ServiceRequiredField Controller', () => {

    it('should create required field successfully', async () => {
        const expected = createFieldData();

        const createMock = mock.method(
            useCases,
            'createRequiredField',
            async () => expected
        );

        try {
            const req = { body: createFieldData() };
            const res = createMockResponse();

            await controller.createRequiredField(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body.data, expected);
            assert.equal(
                res.body.message,
                'Required field created successfully'
            );
        } finally {
            createMock.mock.restore();
        }
    });

    it('should return 400 if creation fails', async () => {
        const createMock = mock.method(
            useCases,
            'createRequiredField',
            async () => {
                throw new Error('Service not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.createRequiredField(
                { body: {} },
                res
            );

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Service not found');
        } finally {
            createMock.mock.restore();
        }
    });

    it('should get required field successfully', async () => {
        const expected = createFieldData();

        const getMock = mock.method(
            useCases,
            'getRequiredField',
            async () => expected
        );

        try {
            const req = { params: { fieldId: '1' } };
            const res = createMockResponse();

            await controller.getRequiredField(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, expected);
        } finally {
            getMock.mock.restore();
        }
    });

    it('should return 404 if required field is not found', async () => {
        const getMock = mock.method(
            useCases,
            'getRequiredField',
            async () => {
                throw new Error('Required field not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.getRequiredField(
                { params: { fieldId: '999' } },
                res
            );

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Required field not found');
        } finally {
            getMock.mock.restore();
        }
    });

    it('should get required fields by service successfully', async () => {
        const expected = [createFieldData()];

        const getMock = mock.method(
            useCases,
            'getRequiredFieldsByService',
            async () => expected
        );

        try {
            const req = { params: { serviceId: '10' } };
            const res = createMockResponse();

            await controller.getRequiredFieldsByService(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, expected);
        } finally {
            getMock.mock.restore();
        }
    });

    it('should return 400 if getting fields by service fails', async () => {
        const getMock = mock.method(
            useCases,
            'getRequiredFieldsByService',
            async () => {
                throw new Error('Service not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.getRequiredFieldsByService(
                { params: { serviceId: '999' } },
                res
            );

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Service not found');
        } finally {
            getMock.mock.restore();
        }
    });

    it('should update required field successfully', async () => {
        const expected = createFieldData({
            fieldName: 'Updated Name'
        });

        const updateMock = mock.method(
            useCases,
            'updateRequiredField',
            async () => expected
        );

        try {
            const req = {
                params: { fieldId: '1' },
                body: { fieldName: 'Updated Name' }
            };

            const res = createMockResponse();

            await controller.updateRequiredField(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, expected);
            assert.equal(
                res.body.message,
                'Required field updated successfully'
            );
        } finally {
            updateMock.mock.restore();
        }
    });

    it('should return 400 if update fails', async () => {
        const updateMock = mock.method(
            useCases,
            'updateRequiredField',
            async () => {
                throw new Error('Required field not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.updateRequiredField(
                {
                    params: { fieldId: '999' },
                    body: {}
                },
                res
            );

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Required field not found');
        } finally {
            updateMock.mock.restore();
        }
    });

    it('should delete required field successfully', async () => {
        const deleteMock = mock.method(
            useCases,
            'deleteRequiredField',
            async () => true
        );

        try {
            const res = createMockResponse();

            await controller.deleteRequiredField(
                { params: { fieldId: '1' } },
                res
            );

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, { deleted: true });
            assert.equal(
                res.body.message,
                'Required field deleted successfully'
            );
        } finally {
            deleteMock.mock.restore();
        }
    });

    it('should return false in response if deletion returns false', async () => {
        const deleteMock = mock.method(
            useCases,
            'deleteRequiredField',
            async () => false
        );

        try {
            const res = createMockResponse();

            await controller.deleteRequiredField(
                { params: { fieldId: '999' } },
                res
            );

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, { deleted: false });
        } finally {
            deleteMock.mock.restore();
        }
    });

    it('should return 400 if deletion fails', async () => {
        const deleteMock = mock.method(
            useCases,
            'deleteRequiredField',
            async () => {
                throw new Error('Required field not found');
            }
        );

        try {
            const res = createMockResponse();

            await controller.deleteRequiredField(
                { params: { fieldId: '999' } },
                res
            );

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Required field not found');
        } finally {
            deleteMock.mock.restore();
        }
    });
});


// ======================================================
// 5. ROUTES TESTS
// ======================================================

describe('ServiceRequiredField Routes', () => {

    it('should register all required field routes', () => {
        const registeredRoutes = routes.stack
            .filter((layer) => layer.route)
            .map((layer) => ({
                path: layer.route.path,
                methods: layer.route.methods
            }));

        assert.equal(registeredRoutes.length, 5);

        assert.ok(
            registeredRoutes.some(
                (route) =>
                    route.path === '/' &&
                    route.methods.post
            )
        );

        assert.ok(
            registeredRoutes.some(
                (route) =>
                    route.path === '/service/:serviceId' &&
                    route.methods.get
            )
        );

        assert.ok(
            registeredRoutes.some(
                (route) =>
                    route.path === '/:fieldId' &&
                    route.methods.get
            )
        );

        assert.ok(
            registeredRoutes.some(
                (route) =>
                    route.path === '/:fieldId' &&
                    route.methods.put
            )
        );

        assert.ok(
            registeredRoutes.some(
                (route) =>
                    route.path === '/:fieldId' &&
                    route.methods.delete
            )
        );
    });

    it('should connect routes to the correct controller functions', () => {
        const expectedRoutes = [
            {
                method: 'post',
                path: '/',
                handler: controller.createRequiredField
            },
            {
                method: 'get',
                path: '/service/:serviceId',
                handler: controller.getRequiredFieldsByService
            },
            {
                method: 'get',
                path: '/:fieldId',
                handler: controller.getRequiredField
            },
            {
                method: 'put',
                path: '/:fieldId',
                handler: controller.updateRequiredField
            },
            {
                method: 'delete',
                path: '/:fieldId',
                handler: controller.deleteRequiredField
            }
        ];

        for (const expected of expectedRoutes) {
            const layer = routes.stack.find(
                (item) =>
                    item.route &&
                    item.route.path === expected.path &&
                    item.route.methods[expected.method]
            );

            assert.ok(layer, `Missing route: ${expected.method} ${expected.path}`);

            assert.ok(
                layer.route.stack.some(
                    (routeLayer) => routeLayer.handle === expected.handler
                ),
                `Incorrect handler: ${expected.method} ${expected.path}`
            );
        }
    });
});
