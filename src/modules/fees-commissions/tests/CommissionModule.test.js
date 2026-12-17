
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// =====================================================
// PATHS & MOCK HELPER
// =====================================================

function mockModule(fullPath, exports) {
    const resolvedPath = require.resolve(fullPath);

    require.cache[resolvedPath] = {
        id: resolvedPath,
        filename: resolvedPath,
        loaded: true,
        exports
    };

    return resolvedPath;
}

function loadFresh(modulePath) {
    const resolvedPath = require.resolve(modulePath);
    delete require.cache[resolvedPath];
    return require(resolvedPath);
}

// =====================================================
// DATABASE MOCK
// =====================================================

let databaseResult = {
    recordset: []
};

let databaseRequests = [];
let databaseQueries = [];

const sql = {
    Int: 'Int',

    Decimal(precision, scale) {
        return {
            type: 'Decimal',
            precision,
            scale
        };
    }
};

function createDatabaseRequest() {
    const inputs = {};

    const request = {
        inputs,

        input(name, type, value) {
            inputs[name] = {
                type,
                value
            };

            return this;
        },

        async query(query) {
            databaseQueries.push({
                query,
                inputs
            });

            return databaseResult;
        }
    };

    databaseRequests.push(request);

    return request;
}

const sharedPool = {
    request() {
        return createDatabaseRequest();
    }
};

const databaseMock = {
    sql,
    pool: sharedPool
};

const databaseConfigPath = path.resolve(
    __dirname,
    '../../../config/database.js'
);

mockModule(databaseConfigPath, databaseMock);

function setupDatabaseResult(recordset = []) {
    databaseResult = { recordset };
    databaseRequests = [];
    databaseQueries = [];
}

// =====================================================
// IMPORT CLASS, USE CASES AND DATABASE
// =====================================================

const Commission = require(
    path.resolve(
        __dirname,
        '../business/classes/Commission.js'
    )
);

const commissionUseCases = loadFresh(
    path.resolve(
        __dirname,
        '../business/use-cases/commissionUseCases.js'
    )
);

const commissionDB = loadFresh(
    path.resolve(
        __dirname,
        '../database/CommissionDB.js'
    )
);

// =====================================================
// HELPERS
// =====================================================

function validCommissionData(overrides = {}) {
    return {
        commissionId: 1,
        paymentId: 100,
        agentId: 20,
        amount: 50,
        ...overrides
    };
}

function createCommissionDBMock(overrides = {}) {
    return {
        async create(commission) {
            return commission;
        },

        async getById(id) {
            return validCommissionData({
                commissionId: id
            });
        },

        async getByPaymentId(paymentId) {
            return validCommissionData({
                paymentId
            });
        },

        async getByAgentId(agentId) {
            return [
                validCommissionData({
                    agentId
                })
            ];
        },

        ...overrides
    };
}

function createResponse() {
    return {
        statusCode: null,
        responseBody: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.responseBody = data;
            return this;
        }
    };
}

// =====================================================
// 1. COMMISSION CLASS TESTS
// =====================================================

test('Commission - creates valid commission', () => {
    const commission = new Commission(
        validCommissionData()
    );

    assert.equal(commission.commissionId, 1);
    assert.equal(commission.paymentId, 100);
    assert.equal(commission.agentId, 20);
    assert.equal(commission.amount, 50);
});

test('Commission - uses default commissionId', () => {
    const commission = new Commission({
        paymentId: 100,
        agentId: 20,
        amount: 50
    });

    assert.equal(commission.commissionId, null);
});

test('Commission - rejects missing paymentId', () => {
    assert.throws(
        () => new Commission({
            agentId: 20,
            amount: 50
        }),
        /Payment ID is required/
    );
});

test('Commission - rejects null paymentId', () => {
    assert.throws(
        () => new Commission({
            paymentId: null,
            agentId: 20,
            amount: 50
        }),
        /Payment ID is required/
    );
});

test('Commission - rejects missing agentId', () => {
    assert.throws(
        () => new Commission({
            paymentId: 100,
            amount: 50
        }),
        /Agent ID is required/
    );
});

test('Commission - rejects null agentId', () => {
    assert.throws(
        () => new Commission({
            paymentId: 100,
            agentId: null,
            amount: 50
        }),
        /Agent ID is required/
    );
});

test('Commission - rejects negative amount', () => {
    assert.throws(
        () => new Commission(
            validCommissionData({
                amount: -1
            })
        ),
        /Invalid commission amount/
    );
});

test('Commission - rejects NaN amount', () => {
    assert.throws(
        () => new Commission(
            validCommissionData({
                amount: NaN
            })
        ),
        /Invalid commission amount/
    );
});

test('Commission - rejects Infinity amount', () => {
    assert.throws(
        () => new Commission(
            validCommissionData({
                amount: Infinity
            })
        ),
        /Invalid commission amount/
    );
});

test('Commission - accepts zero amount', () => {
    const commission = new Commission(
        validCommissionData({
            amount: 0
        })
    );

    assert.equal(commission.amount, 0);
});

// =====================================================
// 2. COMMISSION USE CASES
// =====================================================

// calculateCommission

test('UseCases - calculates commission correctly', () => {
    const result = commissionUseCases.calculateCommission(
        1000,
        10
    );

    assert.equal(result, 100);
});

test('UseCases - calculates decimal commission', () => {
    const result = commissionUseCases.calculateCommission(
        123.45,
        10
    );

    assert.equal(result, 12.35);
});

test('UseCases - calculates zero commission percentage', () => {
    const result = commissionUseCases.calculateCommission(
        1000,
        0
    );

    assert.equal(result, 0);
});

test('UseCases - calculates 100 percent commission', () => {
    const result = commissionUseCases.calculateCommission(
        1000,
        100
    );

    assert.equal(result, 1000);
});

test('UseCases - rejects zero payment amount', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            0,
            10
        ),
        /Invalid payment amount/
    );
});

test('UseCases - rejects negative payment amount', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            -100,
            10
        ),
        /Invalid payment amount/
    );
});

test('UseCases - rejects NaN payment amount', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            NaN,
            10
        ),
        /Invalid payment amount/
    );
});

test('UseCases - rejects Infinity payment amount', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            Infinity,
            10
        ),
        /Invalid payment amount/
    );
});

test('UseCases - rejects negative commission percentage', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            100,
            -1
        ),
        /Invalid commission percentage/
    );
});

test('UseCases - rejects commission percentage above 100', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            100,
            101
        ),
        /Invalid commission percentage/
    );
});

test('UseCases - rejects NaN commission percentage', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            100,
            NaN
        ),
        /Invalid commission percentage/
    );
});

test('UseCases - rejects Infinity commission percentage', () => {
    assert.throws(
        () => commissionUseCases.calculateCommission(
            100,
            Infinity
        ),
        /Invalid commission percentage/
    );
});

// createCommission

test('UseCases - creates commission', async () => {
    let createdCommission;

    const db = createCommissionDBMock({
        async getByPaymentId() {
            return null;
        },

        async create(commission) {
            createdCommission = commission;
        }
    });

    await commissionUseCases.createCommission(
        validCommissionData(),
        db
    );

    assert.ok(createdCommission instanceof Commission);
    assert.equal(createdCommission.paymentId, 100);
    assert.equal(createdCommission.agentId, 20);
    assert.equal(createdCommission.amount, 50);
});

test('UseCases - checks existing commission before creation', async () => {
    let checkedPaymentId;

    const db = createCommissionDBMock({
        async getByPaymentId(paymentId) {
            checkedPaymentId = paymentId;
            return null;
        }
    });

    await commissionUseCases.createCommission(
        validCommissionData(),
        db
    );

    assert.equal(checkedPaymentId, 100);
});

test('UseCases - rejects duplicate commission', async () => {
    const db = createCommissionDBMock({
        async getByPaymentId() {
            return validCommissionData();
        }
    });

    await assert.rejects(
        commissionUseCases.createCommission(
            validCommissionData(),
            db
        ),
        /Commission already exists for this payment/
    );
});

test('UseCases - does not create commission when duplicate exists', async () => {
    let createCalled = false;

    const db = createCommissionDBMock({
        async getByPaymentId() {
            return validCommissionData();
        },

        async create() {
            createCalled = true;
        }
    });

    await assert.rejects(
        commissionUseCases.createCommission(
            validCommissionData(),
            db
        ),
        /Commission already exists for this payment/
    );

    assert.equal(createCalled, false);
});

test('UseCases - rejects invalid commission data', async () => {
    const db = createCommissionDBMock({
        async getByPaymentId() {
            return null;
        }
    });

    await assert.rejects(
        commissionUseCases.createCommission(
            validCommissionData({
                amount: -10
            }),
            db
        ),
        /Invalid commission amount/
    );
});

// getCommission

test('UseCases - gets commission by ID', async () => {
    const expected = validCommissionData();

    const db = createCommissionDBMock({
        async getById() {
            return expected;
        }
    });

    const result = await commissionUseCases.getCommission(
        1,
        db
    );

    assert.equal(result, expected);
});

test('UseCases - rejects when commission does not exist', async () => {
    const db = createCommissionDBMock({
        async getById() {
            return null;
        }
    });

    await assert.rejects(
        commissionUseCases.getCommission(
            999,
            db
        ),
        /Commission not found/
    );
});

// getCommissionByPayment

test('UseCases - gets commission by payment ID', async () => {
    const expected = validCommissionData();

    const db = createCommissionDBMock({
        async getByPaymentId() {
            return expected;
        }
    });

    const result = await commissionUseCases.getCommissionByPayment(
        100,
        db
    );

    assert.equal(result, expected);
});

test('UseCases - returns null when payment has no commission', async () => {
    const db = createCommissionDBMock({
        async getByPaymentId() {
            return null;
        }
    });

    const result = await commissionUseCases.getCommissionByPayment(
        999,
        db
    );

    assert.equal(result, null);
});

// getAgentCommissions

test('UseCases - gets agent commissions', async () => {
    const expected = [
        validCommissionData({
            commissionId: 1,
            agentId: 20
        }),
        validCommissionData({
            commissionId: 2,
            paymentId: 101,
            agentId: 20,
            amount: 75
        })
    ];

    const db = createCommissionDBMock({
        async getByAgentId() {
            return expected;
        }
    });

    const result = await commissionUseCases.getAgentCommissions(
        20,
        db
    );

    assert.equal(result, expected);
    assert.equal(result.length, 2);
});

test('UseCases - returns empty list when agent has no commissions', async () => {
    const db = createCommissionDBMock({
        async getByAgentId() {
            return [];
        }
    });

    const result = await commissionUseCases.getAgentCommissions(
        20,
        db
    );

    assert.deepEqual(result, []);
});

// =====================================================
// 3. DATABASE TESTS
// =====================================================

test('CommissionDB - create inserts commission', async () => {
    setupDatabaseResult();

    await commissionDB.create(
        validCommissionData()
    );

    assert.equal(databaseQueries.length, 1);

    assert.match(
        databaseQueries[0].query,
        /INSERT INTO Commission/
    );

    assert.equal(
        databaseQueries[0].inputs.paymentId.value,
        100
    );

    assert.equal(
        databaseQueries[0].inputs.agentId.value,
        20
    );

    assert.equal(
        databaseQueries[0].inputs.amount.value,
        50
    );
});

test('CommissionDB - create uses correct SQL types', async () => {
    setupDatabaseResult();

    await commissionDB.create(
        validCommissionData()
    );

    const inputs = databaseQueries[0].inputs;

    assert.equal(inputs.paymentId.type, sql.Int);
    assert.equal(inputs.agentId.type, sql.Int);

    assert.deepEqual(
        inputs.amount.type,
        sql.Decimal(18, 2)
    );
});

test('CommissionDB - getById returns commission', async () => {
    const expected = validCommissionData();

    setupDatabaseResult([expected]);

    const result = await commissionDB.getById(1);

    assert.equal(result, expected);

    assert.match(
        databaseQueries[0].query,
        /WHERE commissionId = @commissionId/
    );

    assert.equal(
        databaseQueries[0].inputs.commissionId.value,
        1
    );
});

test('CommissionDB - getById returns undefined when not found', async () => {
    setupDatabaseResult([]);

    const result = await commissionDB.getById(999);

    assert.equal(result, undefined);
});

test('CommissionDB - getByPaymentId returns commission', async () => {
    const expected = validCommissionData();

    setupDatabaseResult([expected]);

    const result = await commissionDB.getByPaymentId(100);

    assert.equal(result, expected);

    assert.match(
        databaseQueries[0].query,
        /WHERE paymentId = @paymentId/
    );

    assert.equal(
        databaseQueries[0].inputs.paymentId.value,
        100
    );
});

test('CommissionDB - getByPaymentId returns undefined when not found', async () => {
    setupDatabaseResult([]);

    const result = await commissionDB.getByPaymentId(999);

    assert.equal(result, undefined);
});

test('CommissionDB - getByAgentId returns commissions', async () => {
    const expected = [
        validCommissionData(),
        validCommissionData({
            commissionId: 2,
            paymentId: 101
        })
    ];

    setupDatabaseResult(expected);

    const result = await commissionDB.getByAgentId(20);

    assert.equal(result, expected);

    assert.match(
        databaseQueries[0].query,
        /WHERE agentId = @agentId/
    );

    assert.equal(
        databaseQueries[0].inputs.agentId.value,
        20
    );
});

test('CommissionDB - getByAgentId returns empty list', async () => {
    setupDatabaseResult([]);

    const result = await commissionDB.getByAgentId(20);

    assert.deepEqual(result, []);
});

// =====================================================
// 4. CONTROLLER TESTS
// =====================================================

const commissionController = loadFresh(
    path.resolve(
        __dirname,
        '../presentation/controllers/CommissionController.js'
    )
);

async function withCommissionDBOverrides(overrides, callback) {
    const originals = {};

    for (const [method, implementation] of Object.entries(overrides)) {
        originals[method] = commissionDB[method];
        commissionDB[method] = implementation;
    }

    try {
        await callback();
    } finally {
        for (const [method, original] of Object.entries(originals)) {
            commissionDB[method] = original;
        }
    }
}

// createCommission

test('Controller - createCommission returns 201', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId() {
            return null;
        },

        async create() {
            return true;
        }
    }, async () => {
        await commissionController.createCommission(
            {
                body: validCommissionData()
            },
            res
        );
    });

    assert.equal(res.statusCode, 201);

    assert.equal(
        res.responseBody.message,
        'Commission created successfully'
    );
});

test('Controller - createCommission returns 400 on duplicate', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId() {
            return validCommissionData();
        }
    }, async () => {
        await commissionController.createCommission(
            {
                body: validCommissionData()
            },
            res
        );
    });

    assert.equal(res.statusCode, 400);

    assert.equal(
        res.responseBody.message,
        'Commission already exists for this payment'
    );
});

test('Controller - createCommission returns 400 on invalid data', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId() {
            return null;
        }
    }, async () => {
        await commissionController.createCommission(
            {
                body: validCommissionData({
                    amount: -10
                })
            },
            res
        );
    });

    assert.equal(res.statusCode, 400);

    assert.equal(
        res.responseBody.message,
        'Invalid commission amount'
    );
});

// getCommission

test('Controller - getCommission returns 200', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getById(id) {
            assert.equal(id, 1);

            return validCommissionData({
                commissionId: id
            });
        }
    }, async () => {
        await commissionController.getCommission(
            {
                params: {
                    commissionId: '1'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.commissionId, 1);
});

test('Controller - getCommission converts ID to number', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getById(id) {
            assert.equal(typeof id, 'number');
            assert.equal(id, 15);

            return validCommissionData({
                commissionId: id
            });
        }
    }, async () => {
        await commissionController.getCommission(
            {
                params: {
                    commissionId: '15'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.commissionId, 15);
});

test('Controller - getCommission returns 404 when missing', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getById() {
            return null;
        }
    }, async () => {
        await commissionController.getCommission(
            {
                params: {
                    commissionId: '999'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 404);

    assert.equal(
        res.responseBody.message,
        'Commission not found'
    );
});

// getCommissionByPayment

test('Controller - getCommissionByPayment returns 200', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId(paymentId) {
            assert.equal(paymentId, 100);

            return validCommissionData({
                paymentId
            });
        }
    }, async () => {
        await commissionController.getCommissionByPayment(
            {
                params: {
                    paymentId: '100'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.paymentId, 100);
});

test('Controller - getCommissionByPayment converts ID to number', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId(paymentId) {
            assert.equal(typeof paymentId, 'number');
            assert.equal(paymentId, 200);

            return validCommissionData({
                paymentId
            });
        }
    }, async () => {
        await commissionController.getCommissionByPayment(
            {
                params: {
                    paymentId: '200'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
});

test('Controller - getCommissionByPayment returns 404 when missing', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByPaymentId() {
            return null;
        }
    }, async () => {
        await commissionController.getCommissionByPayment(
            {
                params: {
                    paymentId: '999'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 404);

    assert.equal(
        res.responseBody.message,
        'Commission not found'
    );
});

// getAgentCommissions

test('Controller - getAgentCommissions returns 200', async () => {
    const res = createResponse();

    const expected = [
        validCommissionData({
            agentId: 20
        })
    ];

    await withCommissionDBOverrides({
        async getByAgentId(agentId) {
            assert.equal(agentId, 20);
            return expected;
        }
    }, async () => {
        await commissionController.getAgentCommissions(
            {
                params: {
                    agentId: '20'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody, expected);
});

test('Controller - getAgentCommissions converts ID to number', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByAgentId(agentId) {
            assert.equal(typeof agentId, 'number');
            assert.equal(agentId, 30);

            return [];
        }
    }, async () => {
        await commissionController.getAgentCommissions(
            {
                params: {
                    agentId: '30'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.responseBody, []);
});

test('Controller - getAgentCommissions returns empty list', async () => {
    const res = createResponse();

    await withCommissionDBOverrides({
        async getByAgentId() {
            return [];
        }
    }, async () => {
        await commissionController.getAgentCommissions(
            {
                params: {
                    agentId: '20'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.responseBody, []);
});

// calculateCommission

test('Controller - calculateCommission returns 200', async () => {
    const res = createResponse();

    await commissionController.calculateCommission(
        {
            body: {
                amount: 1000,
                commissionPercentage: 10
            }
        },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.commission, 100);
});

test('Controller - calculateCommission converts values to numbers', async () => {
    const res = createResponse();

    await commissionController.calculateCommission(
        {
            body: {
                amount: '1000',
                commissionPercentage: '10'
            }
        },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(typeof res.responseBody.commission, 'number');
    assert.equal(res.responseBody.commission, 100);
});

test('Controller - calculateCommission returns 400 on invalid amount', async () => {
    const res = createResponse();

    await commissionController.calculateCommission(
        {
            body: {
                amount: '0',
                commissionPercentage: '10'
            }
        },
        res
    );

    assert.equal(res.statusCode, 400);

    assert.equal(
        res.responseBody.message,
        'Invalid payment amount'
    );
});

test('Controller - calculateCommission returns 400 on invalid percentage', async () => {
    const res = createResponse();

    await commissionController.calculateCommission(
        {
            body: {
                amount: '1000',
                commissionPercentage: '150'
            }
        },
        res
    );

    assert.equal(res.statusCode, 400);

    assert.equal(
        res.responseBody.message,
        'Invalid commission percentage'
    );
});

// =====================================================
// 5. ROUTES TESTS
// =====================================================

const commissionRouter = loadFresh(
    path.resolve(
        __dirname,
        '../presentation/routes/CommissionRoutes.js'
    )
);

test('Routes - exports Express router', () => {
    assert.equal(typeof commissionRouter, 'function');
    assert.ok(Array.isArray(commissionRouter.stack));
});

test('Routes - registers POST /', () => {
    const route = commissionRouter.stack.find(
        layer =>
            layer.route?.path === '/' &&
            layer.route.methods.post
    );

    assert.ok(route);
});

test('Routes - registers POST /calculate', () => {
    const route = commissionRouter.stack.find(
        layer =>
            layer.route?.path === '/calculate' &&
            layer.route.methods.post
    );

    assert.ok(route);
});

test('Routes - registers GET /payment/:paymentId', () => {
    const route = commissionRouter.stack.find(
        layer =>
            layer.route?.path === '/payment/:paymentId' &&
            layer.route.methods.get
    );

    assert.ok(route);
});

test('Routes - registers GET /agent/:agentId', () => {
    const route = commissionRouter.stack.find(
        layer =>
            layer.route?.path === '/agent/:agentId' &&
            layer.route.methods.get
    );

    assert.ok(route);
});

test('Routes - registers GET /:commissionId', () => {
    const route = commissionRouter.stack.find(
        layer =>
            layer.route?.path === '/:commissionId' &&
            layer.route.methods.get
    );

    assert.ok(route);
});

test('Routes - has exactly five routes', () => {
    const routes = commissionRouter.stack.filter(
        layer => layer.route
    );

    assert.equal(routes.length, 5);
});
