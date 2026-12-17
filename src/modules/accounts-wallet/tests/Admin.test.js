
const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

// Business
const Admin = require('../business/classes/Admin');
const AdminUseCase = require('../business/use-cases/adminUseCases');

// Database
const AdminDB = require('../database/AdminDB');
const { sql, pool } = require('../../../config/database');

// Controller & Routes
const adminUseCases = require('../business/use-cases/adminUseCases');
const adminController = require('../presentation/controllers/AdminController');
const adminRoutes = require('../presentation/routes/AdminRoutes');


// ==========================================
// Admin Business Tests
// ==========================================

describe('Admin Business Tests', () => {

    // Test 1: Checks that an Admin object is created with valid data.
    it('should create admin with valid data', () => {
        const admin = new Admin({
            adminId: 1,
            name: 'Test Admin'
        });

        assert.equal(admin.adminId, 1);
        assert.equal(admin.name, 'Test Admin');
    });

    // Test 2: Checks that adminId defaults to null when it is not provided.
    it('should set adminId to null by default', () => {
        const admin = new Admin({
            name: 'Test Admin'
        });

        assert.equal(admin.adminId, null);
    });

    // Test 3: Checks that creating an Admin without a name throws an error.
    it('should reject admin without a name', () => {
        assert.throws(
            () => new Admin({}),
            { message: 'Admin name is required' }
        );
    });

    // Test 4: Checks that an empty Admin name is rejected.
    it('should reject admin with an empty name', () => {
        assert.throws(
            () => new Admin({ name: '' }),
            { message: 'Admin name is required' }
        );
    });

    // Test 5: Checks that an Admin name containing only spaces is rejected.
    it('should reject admin with spaces only as a name', () => {
        assert.throws(
            () => new Admin({ name: '   ' }),
            { message: 'Admin name is required' }
        );
    });

    // Test 6: Checks that createAdmin creates an Admin object and saves it through AdminDB.
    it('should create admin successfully', async () => {
        const adminDB = {
            create: mock.fn(async (admin) => ({
                adminId: 1,
                name: admin.name
            }))
        };

        const result = await AdminUseCase.createAdmin(
            { name: 'Test Admin' },
            adminDB
        );

        assert.deepEqual(result, {
            adminId: 1,
            name: 'Test Admin'
        });

        assert.equal(adminDB.create.mock.callCount(), 1);
    });

    // Test 7: Checks that getAdmin returns an existing Admin.
    it('should get admin successfully', async () => {
        const expectedAdmin = {
            adminId: 1,
            name: 'Test Admin'
        };

        const adminDB = {
            getById: mock.fn(async () => expectedAdmin)
        };

        const result = await AdminUseCase.getAdmin(1, adminDB);

        assert.deepEqual(result, expectedAdmin);
    });

    // Test 8: Checks that getAdmin throws an error when the Admin does not exist.
    it('should throw error when admin does not exist', async () => {
        const adminDB = {
            getById: mock.fn(async () => null)
        };

        await assert.rejects(
            AdminUseCase.getAdmin(999, adminDB),
            { message: 'Admin not found' }
        );
    });

    // Test 9: Checks that updateAdmin updates an existing Admin successfully.
    it('should update admin successfully', async () => {
        const updatedAdmin = {
            adminId: 1,
            name: 'Updated Admin'
        };

        const adminDB = {
            getById: mock.fn(async () => ({
                adminId: 1,
                name: 'Old Admin'
            })),

            update: mock.fn(async () => updatedAdmin)
        };

        const result = await AdminUseCase.updateAdmin(
            1,
            { name: 'Updated Admin' },
            adminDB
        );

        assert.deepEqual(result, updatedAdmin);
        assert.equal(adminDB.update.mock.callCount(), 1);
    });

    // Test 10: Checks that updateAdmin does not update an Admin that does not exist.
    it('should throw an error when updating a non-existing admin', async () => {
        const adminDB = {
            getById: mock.fn(async () => null),
            update: mock.fn()
        };

        await assert.rejects(
            AdminUseCase.updateAdmin(
                999,
                { name: 'Updated Admin' },
                adminDB
            ),
            { message: 'Admin not found' }
        );

        assert.equal(adminDB.update.mock.callCount(), 0);
    });
});


// ==========================================
// Admin Database Tests
// ==========================================

describe('Admin Database Tests', () => {

    let request;

    // Creates a mocked SQL request to test database operations without connecting to SQL Server.
    const setup = () => {
        request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({
                recordset: []
            }))
        };

        mock.method(pool, 'request', () => request);
    };

    // Restores mocked database methods after each test.
    const cleanup = () => {
        mock.restoreAll();
    };

    // Test 11: Checks that AdminDB.create sends the Admin name to the database.
    it('should create admin in database', async () => {
        setup();

        try {
            await AdminDB.create({
                name: 'Test Admin'
            });

            assert.equal(request.input.mock.callCount(), 1);

            assert.deepEqual(
                request.input.mock.calls[0].arguments,
                ['name', sql.VarChar(100), 'Test Admin']
            );

            assert.equal(request.query.mock.callCount(), 1);
        } finally {
            cleanup();
        }
    });

    // Test 12: Checks that AdminDB.getById returns the requested Admin.
    it('should get admin by ID from database', async () => {
        setup();

        try {
            const expectedAdmin = {
                adminId: 1,
                name: 'Test Admin'
            };

            request.query.mock.mockImplementation(async () => ({
                recordset: [expectedAdmin]
            }));

            const result = await AdminDB.getById(1);

            assert.deepEqual(result, expectedAdmin);

            assert.deepEqual(
                request.input.mock.calls[0].arguments,
                ['adminId', sql.Int, 1]
            );
        } finally {
            cleanup();
        }
    });

    // Test 13: Checks that AdminDB.getById returns null when the Admin is not found.
    it('should return null when admin is not found in database', async () => {
        setup();

        try {
            const result = await AdminDB.getById(999);

            assert.equal(result, null);
        } finally {
            cleanup();
        }
    });

    // Test 14: Checks that AdminDB.update sends the Admin ID and updated name to the database.
    it('should update admin in database', async () => {
        setup();

        try {
            await AdminDB.update(
                1,
                { name: 'Updated Admin' }
            );

            assert.equal(request.input.mock.callCount(), 2);

            assert.deepEqual(
                request.input.mock.calls[0].arguments,
                ['adminId', sql.Int, 1]
            );

            assert.deepEqual(
                request.input.mock.calls[1].arguments,
                ['name', sql.VarChar(100), 'Updated Admin']
            );

            assert.equal(request.query.mock.callCount(), 1);
        } finally {
            cleanup();
        }
    });
});


const createMockResponse = () => {
    const res = {
        status: mock.fn(function () {
            return this;
        }),
        json: mock.fn(function () {
            return this;
        })
    };

    return res;
};


// ==========================================
// Admin Controller Tests
// ==========================================

describe('Admin Controller Tests', () => {

    // Test 15: Checks that createAdmin returns HTTP 201 when an Admin is created successfully.
    it('should create admin and return status 201', async () => {
        const adminData = { name: 'Test Admin' };
        const res = createMockResponse();

        const useCaseMock = mock.method(
            adminUseCases,
            'createAdmin',
            async () => ({ adminId: 1, name: 'Test Admin' })
        );

        try {
            await adminController.createAdmin(
                { body: adminData },
                res
            );

            assert.deepEqual(
                useCaseMock.mock.calls[0].arguments,
                [adminData, require('../database/AdminDB')]
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 201);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Admin created successfully' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    // Test 16: Checks that createAdmin returns HTTP 400 when an error occurs.
    it('should return status 400 when admin creation fails', async () => {
        const res = createMockResponse();

        mock.method(
            adminUseCases,
            'createAdmin',
            async () => {
                throw new Error('Admin name is required');
            }
        );

        try {
            await adminController.createAdmin(
                { body: {} },
                res
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 400);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Admin name is required' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    // Test 17: Checks that getAdmin returns the requested Admin with HTTP 200.
    it('should get admin and return status 200', async () => {
        const expectedAdmin = {
            adminId: 1,
            name: 'Test Admin'
        };

        const res = createMockResponse();

        const useCaseMock = mock.method(
            adminUseCases,
            'getAdmin',
            async () => expectedAdmin
        );

        try {
            await adminController.getAdmin(
                { params: { adminId: '1' } },
                res
            );

            assert.equal(
                useCaseMock.mock.calls[0].arguments[0],
                1
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 200);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { data: expectedAdmin }
            );
        } finally {
            mock.restoreAll();
        }
    });

    // Test 18: Checks that getAdmin returns HTTP 404 when the Admin is not found.
    it('should return status 404 when admin is not found', async () => {
        const res = createMockResponse();

        mock.method(
            adminUseCases,
            'getAdmin',
            async () => {
                throw new Error('Admin not found');
            }
        );

        try {
            await adminController.getAdmin(
                { params: { adminId: '999' } },
                res
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 404);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Admin not found' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    // Test 19: Checks that updateAdmin returns HTTP 200 when the Admin is updated successfully.
    it('should update admin and return status 200', async () => {
        const adminData = { name: 'Updated Admin' };
        const res = createMockResponse();

        const useCaseMock = mock.method(
            adminUseCases,
            'updateAdmin',
            async () => ({ adminId: 1, name: 'Updated Admin' })
        );

        try {
            await adminController.updateAdmin(
                {
                    params: { adminId: '1' },
                    body: adminData
                },
                res
            );

            assert.deepEqual(
                useCaseMock.mock.calls[0].arguments,
                [1, adminData, require('../database/AdminDB')]
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 200);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Admin updated successfully' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    // Test 20: Checks that updateAdmin returns HTTP 400 when the update fails.
    it('should return status 400 when admin update fails', async () => {
        const res = createMockResponse();

        mock.method(
            adminUseCases,
            'updateAdmin',
            async () => {
                throw new Error('Admin not found');
            }
        );

        try {
            await adminController.updateAdmin(
                {
                    params: { adminId: '999' },
                    body: { name: 'Updated Admin' }
                },
                res
            );

            assert.equal(res.status.mock.calls[0].arguments[0], 400);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Admin not found' }
            );
        } finally {
            mock.restoreAll();
        }
    });
});


// ==========================================
// Admin Routes Tests
// ==========================================

describe('Admin Routes Tests', () => {

    const routes = adminRoutes.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: layer.route.methods,
            handler: layer.route.stack[0].handle
        }));

    // Test 21: Checks that POST / is connected to createAdmin.
    it('should register POST route for creating admin', () => {
        const route = routes.find(
            route => route.path === '/' && route.methods.post
        );

        assert.ok(route);
        assert.equal(route.handler, adminController.createAdmin);
    });

    // Test 22: Checks that GET /:adminId is connected to getAdmin.
    it('should register GET route for retrieving admin', () => {
        const route = routes.find(
            route => route.path === '/:adminId' && route.methods.get
        );

        assert.ok(route);
        assert.equal(route.handler, adminController.getAdmin);
    });

    // Test 23: Checks that PUT /:adminId is connected to updateAdmin.
    it('should register PUT route for updating admin', () => {
        const route = routes.find(
            route => route.path === '/:adminId' && route.methods.put
        );

        assert.ok(route);
        assert.equal(route.handler, adminController.updateAdmin);
    });
});
