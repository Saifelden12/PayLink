
const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

const Agent = require('../business/classes/Agent');
const agentUseCases = require('../business/use-cases/agentUseCases');
const agentDB = require('../database/AgentDB');
const agentController = require('../presentation/controllers/AgentController');
const agentRoutes = require('../presentation/routes/AgentRoutes');

const { pool } = require('../../../config/database');

// Mock Response
const createMockResponse = () => {
    return {
        status: mock.fn(function () {
            return this;
        }),
        json: mock.fn(function () {
            return this;
        })
    };
};


// ========================================
// 1. Agent Class Tests
// ========================================

test('Agent Class Tests', async (t) => {

    await t.test('Should create agent successfully', () => {
        const agent = new Agent({
            userId: 10,
            name: 'Ahmed',
            shopName: 'Ahmed Store'
        });

        assert.equal(agent.agentId, null);
        assert.equal(agent.userId, 10);
        assert.equal(agent.name, 'Ahmed');
        assert.equal(agent.shopName, 'Ahmed Store');
    });

    await t.test('Should use default values', () => {
        const agent = new Agent({
            name: 'Ahmed'
        });

        assert.equal(agent.agentId, null);
        assert.equal(agent.userId, null);
        assert.equal(agent.shopName, null);
    });

    await t.test('Should accept custom agentId', () => {
        const agent = new Agent({
            agentId: 5,
            userId: 10,
            name: 'Ahmed'
        });

        assert.equal(agent.agentId, 5);
    });

    await t.test('Should throw error if name is missing', () => {
        assert.throws(
            () => new Agent({}),
            { message: 'Agent name is required' }
        );
    });

    await t.test('Should throw error if name is empty', () => {
        assert.throws(
            () => new Agent({ name: '' }),
            { message: 'Agent name is required' }
        );
    });

    await t.test('Should throw error if name contains only spaces', () => {
        assert.throws(
            () => new Agent({ name: '   ' }),
            { message: 'Agent name is required' }
        );
    });
});


// ========================================
// 2. Agent Use Cases Tests
// ========================================

test('Agent Use Cases Tests', async (t) => {

    await t.test('Should create user then create agent', async () => {
        const calls = [];

        const fakeDB = {
            createUser: async () => {
                calls.push('createUser');
                return 10;
            },

            createAgent: async (agent) => {
                calls.push('createAgent');

                assert.ok(agent instanceof Agent);
                assert.equal(agent.userId, 10);
                assert.equal(agent.name, 'Ahmed');
                assert.equal(agent.shopName, 'Ahmed Store');

                return {
                    agentId: 1,
                    userId: agent.userId,
                    name: agent.name,
                    shopName: agent.shopName
                };
            }
        };

        const result = await agentUseCases.createAgent(
            {
                name: 'Ahmed',
                shopName: 'Ahmed Store'
            },
            fakeDB
        );

        assert.deepEqual(calls, ['createUser', 'createAgent']);
        assert.equal(result.agentId, 1);
        assert.equal(result.userId, 10);
    });

    await t.test('Should not create agent if user creation fails', async () => {
        let agentCreated = false;

        const fakeDB = {
            createUser: async () => {
                throw new Error('User creation failed');
            },

            createAgent: async () => {
                agentCreated = true;
            }
        };

        await assert.rejects(
            () => agentUseCases.createAgent(
                { name: 'Ahmed' },
                fakeDB
            ),
            { message: 'User creation failed' }
        );

        assert.equal(agentCreated, false);
    });

    await t.test('Should get agent successfully', async () => {
        const fakeAgent = {
            agentId: 1,
            userId: 10,
            name: 'Ahmed',
            shopName: 'Ahmed Store'
        };

        const fakeDB = {
            getById: async (id) => {
                assert.equal(id, 1);
                return fakeAgent;
            }
        };

        const result = await agentUseCases.getAgent(1, fakeDB);

        assert.deepEqual(result, fakeAgent);
    });

    await t.test('Should throw error if agent does not exist', async () => {
        const fakeDB = {
            getById: async () => null
        };

        await assert.rejects(
            () => agentUseCases.getAgent(100, fakeDB),
            { message: 'Agent not found' }
        );
    });

    await t.test('Should update agent successfully', async () => {
        const fakeDB = {
            getById: async (id) => {
                assert.equal(id, 1);
                return { agentId: 1, name: 'Ahmed' };
            },

            update: async (id, data) => {
                assert.equal(id, 1);
                assert.deepEqual(data, {
                    name: 'Mohamed',
                    shopName: 'New Store'
                });

                return { success: true };
            }
        };

        const result = await agentUseCases.updateAgent(
            1,
            {
                name: 'Mohamed',
                shopName: 'New Store'
            },
            fakeDB
        );

        assert.deepEqual(result, { success: true });
    });

    await t.test('Should not update agent if it does not exist', async () => {
        let updateCalled = false;

        const fakeDB = {
            getById: async () => null,

            update: async () => {
                updateCalled = true;
            }
        };

        await assert.rejects(
            () => agentUseCases.updateAgent(
                100,
                { name: 'Mohamed' },
                fakeDB
            ),
            { message: 'Agent not found' }
        );

        assert.equal(updateCalled, false);
    });
});


// ========================================
// 3. AgentDB Unit Tests
// ========================================

test('AgentDB Unit Tests', async (t) => {

    await t.test('Should create user and return userId', async () => {
        const request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({
                recordset: [{ userId: 10 }]
            }))
        };

        mock.method(pool, 'request', () => request);

        try {
            const result = await agentDB.createUser();

            assert.equal(result, 10);

            assert.equal(request.input.mock.calls.length, 1);
            assert.equal(request.input.mock.calls[0].arguments[0], 'userType');
            assert.equal(request.input.mock.calls[0].arguments[2], 'Agent');

            assert.match(
                request.query.mock.calls[0].arguments[0],
                /INSERT INTO Users/
            );

            assert.match(
                request.query.mock.calls[0].arguments[0],
                /OUTPUT INSERTED\.userId/
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should create agent successfully', async () => {
        const request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({}))
        };

        mock.method(pool, 'request', () => request);

        try {
            await agentDB.createAgent({
                userId: 10,
                name: 'Ahmed',
                shopName: 'Ahmed Store'
            });

            assert.equal(request.input.mock.calls.length, 3);

            assert.deepEqual(
                request.input.mock.calls.map(call => [
                    call.arguments[0],
                    call.arguments[2]
                ]),
                [
                    ['userId', 10],
                    ['name', 'Ahmed'],
                    ['shopName', 'Ahmed Store']
                ]
            );

            assert.match(
                request.query.mock.calls[0].arguments[0],
                /INSERT INTO Agent/
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should get agent by ID', async () => {
        const fakeAgent = {
            agentId: 1,
            userId: 10,
            name: 'Ahmed',
            shopName: 'Ahmed Store'
        };

        const request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({
                recordset: [fakeAgent]
            }))
        };

        mock.method(pool, 'request', () => request);

        try {
            const result = await agentDB.getById(1);

            assert.deepEqual(result, fakeAgent);
            assert.equal(request.input.mock.calls[0].arguments[0], 'agentId');
            assert.equal(request.input.mock.calls[0].arguments[2], 1);

            assert.match(
                request.query.mock.calls[0].arguments[0],
                /SELECT \*/
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should return null if agent does not exist', async () => {
        const request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({
                recordset: []
            }))
        };

        mock.method(pool, 'request', () => request);

        try {
            const result = await agentDB.getById(100);

            assert.equal(result, null);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should update agent successfully', async () => {
        const request = {
            input: mock.fn(function () {
                return this;
            }),

            query: mock.fn(async () => ({}))
        };

        mock.method(pool, 'request', () => request);

        try {
            await agentDB.update(1, {
                name: 'Mohamed',
                shopName: 'New Store'
            });

            assert.equal(request.input.mock.calls.length, 3);

            assert.deepEqual(
                request.input.mock.calls.map(call => [
                    call.arguments[0],
                    call.arguments[2]
                ]),
                [
                    ['agentId', 1],
                    ['name', 'Mohamed'],
                    ['shopName', 'New Store']
                ]
            );

            assert.match(
                request.query.mock.calls[0].arguments[0],
                /UPDATE Agent/
            );
        } finally {
            mock.restoreAll();
        }
    });
});


// ========================================
// 4. Agent Controller Tests
// ========================================

test('Agent Controller Tests', async (t) => {

    await t.test('Should create agent successfully', async () => {
        const dbCreateAgent = mock.method(
            agentUseCases,
            'createAgent',
            async () => ({ agentId: 1 })
        );

        try {
            const req = {
                body: {
                    name: 'Ahmed',
                    shopName: 'Ahmed Store'
                }
            };

            const res = createMockResponse();

            await agentController.createAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 201);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Agent created successfully' }
            );

            assert.equal(dbCreateAgent.mock.calls.length, 1);
            assert.equal(dbCreateAgent.mock.calls[0].arguments[0], req.body);
            assert.equal(dbCreateAgent.mock.calls[0].arguments[1], agentDB);
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should handle create agent error', async () => {
        mock.method(
            agentUseCases,
            'createAgent',
            async () => {
                throw new Error('Creation failed');
            }
        );

        try {
            const req = { body: {} };
            const res = createMockResponse();

            await agentController.createAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 400);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Creation failed' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should get agent successfully', async () => {
        const fakeAgent = { agentId: 1, name: 'Ahmed' };

        mock.method(
            agentUseCases,
            'getAgent',
            async () => fakeAgent
        );

        try {
            const req = { params: { agentId: '1' } };
            const res = createMockResponse();

            await agentController.getAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 200);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { data: fakeAgent }
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should handle get agent error', async () => {
        mock.method(
            agentUseCases,
            'getAgent',
            async () => {
                throw new Error('Agent not found');
            }
        );

        try {
            const req = { params: { agentId: '100' } };
            const res = createMockResponse();

            await agentController.getAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 404);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Agent not found' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should update agent successfully', async () => {
        mock.method(
            agentUseCases,
            'updateAgent',
            async () => ({ success: true })
        );

        try {
            const req = {
                params: { agentId: '1' },
                body: {
                    name: 'Mohamed',
                    shopName: 'New Store'
                }
            };

            const res = createMockResponse();

            await agentController.updateAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 200);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Agent updated successfully' }
            );
        } finally {
            mock.restoreAll();
        }
    });

    await t.test('Should handle update agent error', async () => {
        mock.method(
            agentUseCases,
            'updateAgent',
            async () => {
                throw new Error('Update failed');
            }
        );

        try {
            const req = {
                params: { agentId: '1' },
                body: {}
            };

            const res = createMockResponse();

            await agentController.updateAgent(req, res);

            assert.equal(res.status.mock.calls[0].arguments[0], 400);

            assert.deepEqual(
                res.json.mock.calls[0].arguments[0],
                { message: 'Update failed' }
            );
        } finally {
            mock.restoreAll();
        }
    });
});


// ========================================
// 5. Agent Routes Tests
// ========================================

test('Agent Routes Tests', async (t) => {

    const routes = agentRoutes.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: layer.route.methods,
            stack: layer.route.stack
        }));

    await t.test('Should register POST route', () => {
        const route = routes.find(
            item => item.path === '/' && item.methods.post
        );

        assert.ok(route);
        assert.equal(
            route.stack[0].handle,
            agentController.createAgent
        );
    });

    await t.test('Should register GET route', () => {
        const route = routes.find(
            item => item.path === '/:agentId' && item.methods.get
        );

        assert.ok(route);
        assert.equal(
            route.stack[0].handle,
            agentController.getAgent
        );
    });

    await t.test('Should register PUT route', () => {
        const route = routes.find(
            item => item.path === '/:agentId' && item.methods.put
        );

        assert.ok(route);
        assert.equal(
            route.stack[0].handle,
            agentController.updateAgent
        );
    });
});
