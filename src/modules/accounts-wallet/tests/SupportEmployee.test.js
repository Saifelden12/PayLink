
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const SupportEmployee = require('../business/classes/SupportEmployee');
const supportEmployeeUseCases = require('../business/use-cases/supportEmployeeUseCases');
const supportEmployeeDB = require('../database/SupportEmployeeDB');
const supportEmployeeController = require('../presentation/controllers/SupportEmployeeController');
const supportEmployeeRoutes = require('../presentation/routes/SupportEmployeeRoutes');

const { pool } = require('../../../config/database');


// Helpers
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


const employeeData = {
    employeeId: 1,
    name: 'Ahmed'
};


// ======================================================
// 1. SupportEmployee Class Tests
// ======================================================

describe('SupportEmployee Class', () => {

    it('should create a support employee successfully', () => {
        const employee = new SupportEmployee({
            name: 'Ahmed'
        });

        assert.equal(employee.name, 'Ahmed');
        assert.equal(employee.employeeId, null);
    });


    it('should accept a provided employeeId', () => {
        const employee = new SupportEmployee({
            employeeId: 10,
            name: 'Ahmed'
        });

        assert.equal(employee.employeeId, 10);
    });


    it('should reject missing name', () => {
        assert.throws(
            () => new SupportEmployee({}),
            /Support employee name is required/
        );
    });


    it('should reject null name', () => {
        assert.throws(
            () => new SupportEmployee({ name: null }),
            /Support employee name is required/
        );
    });


    it('should reject empty name', () => {
        assert.throws(
            () => new SupportEmployee({ name: '' }),
            /Support employee name is required/
        );
    });


    it('should reject whitespace-only name', () => {
        assert.throws(
            () => new SupportEmployee({ name: '   ' }),
            /Support employee name is required/
        );
    });

});


// ======================================================
// 2. SupportEmployee Use Cases Tests
// ======================================================

describe('SupportEmployee Use Cases', () => {

    // Create Support Employee

    it('should create support employee successfully', async () => {
        const expectedEmployee = {
            employeeId: 1,
            name: 'Ahmed'
        };

        const db = {
            create: async (employee) => {
                assert.ok(employee instanceof SupportEmployee);
                assert.equal(employee.name, 'Ahmed');
                return expectedEmployee;
            }
        };

        const result = await supportEmployeeUseCases.createSupportEmployee(
            { name: 'Ahmed' },
            db
        );

        assert.deepEqual(result, expectedEmployee);
    });


    it('should reject invalid name during creation', async () => {
        const db = {
            create: async () => {
                throw new Error('Should not be called');
            }
        };

        await assert.rejects(
            supportEmployeeUseCases.createSupportEmployee(
                { name: '' },
                db
            ),
            /Support employee name is required/
        );
    });


    // Get Support Employee

    it('should get support employee successfully', async () => {
        const db = {
            getById: async (id) => {
                assert.equal(id, 1);
                return employeeData;
            }
        };

        const result = await supportEmployeeUseCases.getSupportEmployee(
            1,
            db
        );

        assert.deepEqual(result, employeeData);
    });


    it('should throw error if support employee does not exist', async () => {
        const db = {
            getById: async () => null
        };

        await assert.rejects(
            supportEmployeeUseCases.getSupportEmployee(99, db),
            /Support employee not found/
        );
    });


    // Update Support Employee

    it('should update support employee successfully', async () => {
        const updatedEmployee = {
            employeeId: 1,
            name: 'Mohamed'
        };

        const db = {
            getById: async () => employeeData,

            update: async (id, data) => {
                assert.equal(id, 1);
                assert.equal(data.name, 'Mohamed');
                return updatedEmployee;
            }
        };

        const result = await supportEmployeeUseCases.updateSupportEmployee(
            1,
            { name: 'Mohamed' },
            db
        );

        assert.deepEqual(result, updatedEmployee);
    });


    it('should throw error when updating nonexistent employee', async () => {
        const db = {
            getById: async () => null,

            update: async () => {
                throw new Error('Should not be called');
            }
        };

        await assert.rejects(
            supportEmployeeUseCases.updateSupportEmployee(
                99,
                { name: 'Mohamed' },
                db
            ),
            /Support employee not found/
        );
    });

});


// ======================================================
// 3. SupportEmployee Database Tests
// ======================================================

describe('SupportEmployee Database', () => {

    it('should create support employee and return inserted record', async () => {
        const expected = {
            employeeId: 1,
            name: 'Ahmed'
        };

        const mockRequest = createMockRequest([expected]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.create({
                name: 'Ahmed'
            });

            assert.deepEqual(result, expected);
            assert.equal(mockRequest.inputs.name.value, 'Ahmed');
            assert.match(mockRequest.getQuery(), /INSERT INTO SupportEmployee/i);
            assert.match(mockRequest.getQuery(), /OUTPUT INSERTED\.\*/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when create returns empty recordset', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.create({
                name: 'Ahmed'
            });

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should get support employee by ID', async () => {
        const mockRequest = createMockRequest([employeeData]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.getById(1);

            assert.deepEqual(result, employeeData);
            assert.equal(mockRequest.inputs.employeeId.value, 1);
            assert.match(mockRequest.getQuery(), /SELECT \*/i);
            assert.match(mockRequest.getQuery(), /WHERE employeeId = @employeeId/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when employee does not exist', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.getById(99);

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should update support employee and return updated record', async () => {
        const updatedEmployee = {
            employeeId: 1,
            name: 'Mohamed'
        };

        const mockRequest = createMockRequest([updatedEmployee]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.update(
                1,
                { name: 'Mohamed' }
            );

            assert.deepEqual(result, updatedEmployee);
            assert.equal(mockRequest.inputs.employeeId.value, 1);
            assert.equal(mockRequest.inputs.name.value, 'Mohamed');
            assert.match(mockRequest.getQuery(), /UPDATE SupportEmployee/i);
            assert.match(mockRequest.getQuery(), /OUTPUT INSERTED\.\*/i);
        } finally {
            dbMock.mock.restore();
        }
    });


    it('should return null when updating nonexistent employee', async () => {
        const mockRequest = createMockRequest([]);

        const dbMock = mock.method(
            pool,
            'request',
            () => mockRequest.request
        );

        try {
            const result = await supportEmployeeDB.update(
                99,
                { name: 'Mohamed' }
            );

            assert.equal(result, null);
        } finally {
            dbMock.mock.restore();
        }
    });

});


// ======================================================
// 4. SupportEmployee Controller Tests
// ======================================================

describe('SupportEmployee Controller', () => {

    // Create

    it('should create support employee and return 201', async () => {
        const expected = {
            employeeId: 1,
            name: 'Ahmed'
        };

        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'createSupportEmployee',
            async () => expected
        );

        const req = {
            body: { name: 'Ahmed' }
        };

        const res = createResponse();

        try {
            await supportEmployeeController.createSupportEmployee(req, res);

            assert.equal(res.statusCode, 201);
            assert.deepEqual(res.body.data, expected);
            assert.equal(
                res.body.message,
                'Support employee created successfully'
            );
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when creation fails', async () => {
        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'createSupportEmployee',
            async () => {
                throw new Error('Invalid name');
            }
        );

        const req = { body: { name: '' } };
        const res = createResponse();

        try {
            await supportEmployeeController.createSupportEmployee(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Invalid name');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Get

    it('should get support employee and return 200', async () => {
        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'getSupportEmployee',
            async () => employeeData
        );

        const req = {
            params: { employeeId: '1' }
        };

        const res = createResponse();

        try {
            await supportEmployeeController.getSupportEmployee(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, employeeData);
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 404 when employee is not found', async () => {
        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'getSupportEmployee',
            async () => {
                throw new Error('Support employee not found');
            }
        );

        const req = {
            params: { employeeId: '99' }
        };

        const res = createResponse();

        try {
            await supportEmployeeController.getSupportEmployee(req, res);

            assert.equal(res.statusCode, 404);
            assert.equal(res.body.message, 'Support employee not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });


    // Update

    it('should update support employee and return 200', async () => {
        const updatedEmployee = {
            employeeId: 1,
            name: 'Mohamed'
        };

        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'updateSupportEmployee',
            async () => updatedEmployee
        );

        const req = {
            params: { employeeId: '1' },
            body: { name: 'Mohamed' }
        };

        const res = createResponse();

        try {
            await supportEmployeeController.updateSupportEmployee(req, res);

            assert.equal(res.statusCode, 200);
            assert.deepEqual(res.body.data, updatedEmployee);
            assert.equal(
                res.body.message,
                'Support employee updated successfully'
            );
        } finally {
            useCaseMock.mock.restore();
        }
    });


    it('should return 400 when update fails', async () => {
        const useCaseMock = mock.method(
            supportEmployeeUseCases,
            'updateSupportEmployee',
            async () => {
                throw new Error('Support employee not found');
            }
        );

        const req = {
            params: { employeeId: '99' },
            body: { name: 'Mohamed' }
        };

        const res = createResponse();

        try {
            await supportEmployeeController.updateSupportEmployee(req, res);

            assert.equal(res.statusCode, 400);
            assert.equal(res.body.message, 'Support employee not found');
        } finally {
            useCaseMock.mock.restore();
        }
    });

});


// ======================================================
// 5. SupportEmployee Routes Tests
// ======================================================

describe('SupportEmployee Routes', () => {

    it('should define all support employee routes correctly', () => {
        const routes = supportEmployeeRoutes.stack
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
                path: '/:employeeId',
                methods: ['get']
            },
            {
                path: '/:employeeId',
                methods: ['put']
            }
        ]);
    });

});
