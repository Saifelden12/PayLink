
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

const classesPath = path.resolve(__dirname, '../business/classes');
const strategiesPath = path.resolve(__dirname, '../business/classes');

const FeeConfiguration = require(
    path.join(classesPath, 'FeeConfiguration.js')
);

const FixedFeeStrategy = require(
    path.join(strategiesPath, 'FixedFeeStrategy.js')
);

const PercentageFeeStrategy = require(
    path.join(strategiesPath, 'PercentageFeeStrategy.js')
);

const MixedFeeStrategy = require(
    path.join(strategiesPath, 'MixedFeeStrategy.js')
);

const TieredFeeStrategy = require(
    path.join(strategiesPath, 'TieredFeeStrategy.js')
);

const PromotionFeeStrategy = require(
    path.join(strategiesPath, 'PromotionFeeStrategy.js')
);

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
    Bit: 'Bit',
    DateTime: 'DateTime',

    VarChar(length) {
        return {
            type: 'VarChar',
            length
        };
    },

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
// BILLER CATALOG MOCK
// =====================================================

const billerCatalogCalls = [];

const billerCatalogMock = {
    billerService: {
        async getService(serviceId) {
            billerCatalogCalls.push(serviceId);

            if (serviceId === 999) {
                throw new Error('Service not found');
            }

            return {
                serviceId,
                name: 'Test Service'
            };
        }
    }
};

const billerCatalogPath = path.resolve(
    __dirname,
    '../../biller-catalog/index.js'
);

mockModule(billerCatalogPath, billerCatalogMock);

// =====================================================
// IMPORT USE CASES & DATABASE
// =====================================================

const feeUseCases = loadFresh(
    path.resolve(
        __dirname,
        '../business/use-cases/feeUseCases.js'
    )
);

const feeDB = loadFresh(
    path.resolve(
        __dirname,
        '../database/FeeConfigurationDB.js'
    )
);

// =====================================================
// HELPERS
// =====================================================

function validFeeData(overrides = {}) {
    return {
        feeConfigId: 1,
        serviceId: 10,
        feeType: 'FIXED',
        fixedAmount: 10,
        percentage: 0,
        minFee: null,
        maxFee: null,
        minAmount: null,
        maxAmount: null,
        discountPercentage: null,
        commissionPercentage: 5,
        isActive: true,
        effectiveFrom: new Date('2026-01-01'),
        effectiveTo: null,
        ...overrides
    };
}

function createFeeDBMock(overrides = {}) {
    return {
        async create(fee) {
            return fee;
        },

        async getById(id) {
            return validFeeData({ feeConfigId: id });
        },

        async getActiveByServiceId(serviceId) {
            return [
                validFeeData({ serviceId })
            ];
        },

        async update(fee) {
            return fee;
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
// 1. FEE CONFIGURATION CLASS
// =====================================================

test('FeeConfiguration - creates valid configuration', () => {
    const data = validFeeData();

    const fee = new FeeConfiguration(data);

    assert.equal(fee.feeConfigId, 1);
    assert.equal(fee.serviceId, 10);
    assert.equal(fee.feeType, 'FIXED');
    assert.equal(fee.fixedAmount, 10);
    assert.equal(fee.percentage, 0);
    assert.equal(fee.commissionPercentage, 5);
    assert.equal(fee.isActive, true);
});

test('FeeConfiguration - uses default values', () => {
    const fee = new FeeConfiguration({
        serviceId: 10,
        feeType: 'FIXED'
    });

    assert.equal(fee.feeConfigId, null);
    assert.equal(fee.fixedAmount, 0);
    assert.equal(fee.percentage, 0);
    assert.equal(fee.minFee, null);
    assert.equal(fee.maxFee, null);
    assert.equal(fee.discountPercentage, null);
    assert.equal(fee.commissionPercentage, 0);
    assert.equal(fee.isActive, true);
    assert.ok(fee.effectiveFrom instanceof Date);
    assert.equal(fee.effectiveTo, null);
});

test('FeeConfiguration - rejects missing serviceId', () => {
    assert.throws(
        () => new FeeConfiguration({
            feeType: 'FIXED'
        }),
        /Service ID is required/
    );
});

test('FeeConfiguration - rejects null serviceId', () => {
    assert.throws(
        () => new FeeConfiguration({
            serviceId: null,
            feeType: 'FIXED'
        }),
        /Service ID is required/
    );
});

test('FeeConfiguration - rejects invalid fee type', () => {
    assert.throws(
        () => new FeeConfiguration({
            serviceId: 10,
            feeType: 'INVALID'
        }),
        /Invalid fee type/
    );
});

test('FeeConfiguration - accepts all supported fee types', () => {
    const types = [
        'FIXED',
        'PERCENTAGE',
        'MIXED',
        'TIERED',
        'PROMOTION'
    ];

    for (const feeType of types) {
        const fee = new FeeConfiguration({
            serviceId: 10,
            feeType
        });

        assert.equal(fee.feeType, feeType);
    }
});

test('FeeConfiguration - rejects negative fixed amount', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ fixedAmount: -1 })
        ),
        /Fixed amount cannot be negative/
    );
});

test('FeeConfiguration - accepts zero fixed amount', () => {
    const fee = new FeeConfiguration(
        validFeeData({ fixedAmount: 0 })
    );

    assert.equal(fee.fixedAmount, 0);
});

test('FeeConfiguration - rejects percentage below zero', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ percentage: -1 })
        ),
        /Invalid percentage/
    );
});

test('FeeConfiguration - rejects percentage above 100', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ percentage: 101 })
        ),
        /Invalid percentage/
    );
});

test('FeeConfiguration - accepts percentage boundaries', () => {
    for (const percentage of [0, 100]) {
        const fee = new FeeConfiguration(
            validFeeData({ percentage })
        );

        assert.equal(fee.percentage, percentage);
    }
});

test('FeeConfiguration - rejects negative minimum fee', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ minFee: -1 })
        ),
        /Invalid minimum fee/
    );
});

test('FeeConfiguration - rejects maximum fee below minimum fee', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({
                minFee: 20,
                maxFee: 10
            })
        ),
        /Invalid maximum fee/
    );
});

test('FeeConfiguration - accepts maximum fee equal to minimum fee', () => {
    const fee = new FeeConfiguration(
        validFeeData({
            minFee: 10,
            maxFee: 10
        })
    );

    assert.equal(fee.maxFee, 10);
});

test('FeeConfiguration - rejects negative minimum amount', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ minAmount: -1 })
        ),
        /Invalid minimum amount/
    );
});

test('FeeConfiguration - rejects maximum amount equal to minimum amount', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({
                minAmount: 100,
                maxAmount: 100
            })
        ),
        /Invalid maximum amount/
    );
});

test('FeeConfiguration - rejects maximum amount below minimum amount', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({
                minAmount: 100,
                maxAmount: 50
            })
        ),
        /Invalid maximum amount/
    );
});

test('FeeConfiguration - accepts valid amount range', () => {
    const fee = new FeeConfiguration(
        validFeeData({
            minAmount: 100,
            maxAmount: 500
        })
    );

    assert.equal(fee.minAmount, 100);
    assert.equal(fee.maxAmount, 500);
});

test('FeeConfiguration - rejects negative discount percentage', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ discountPercentage: -1 })
        ),
        /Invalid discount percentage/
    );
});

test('FeeConfiguration - rejects discount percentage above 100', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ discountPercentage: 101 })
        ),
        /Invalid discount percentage/
    );
});

test('FeeConfiguration - accepts discount percentage boundaries', () => {
    for (const discountPercentage of [0, 100]) {
        const fee = new FeeConfiguration(
            validFeeData({ discountPercentage })
        );

        assert.equal(
            fee.discountPercentage,
            discountPercentage
        );
    }
});

test('FeeConfiguration - rejects negative commission percentage', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ commissionPercentage: -1 })
        ),
        /Invalid commission percentage/
    );
});

test('FeeConfiguration - rejects commission percentage above 100', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({ commissionPercentage: 101 })
        ),
        /Invalid commission percentage/
    );
});

test('FeeConfiguration - accepts valid effective dates', () => {
    const fee = new FeeConfiguration(
        validFeeData({
            effectiveFrom: new Date('2026-01-01'),
            effectiveTo: new Date('2026-12-31')
        })
    );

    assert.equal(
        fee.effectiveTo.toISOString(),
        '2026-12-31T00:00:00.000Z'
    );
});

test('FeeConfiguration - rejects effectiveTo before effectiveFrom', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({
                effectiveFrom: new Date('2026-12-31'),
                effectiveTo: new Date('2026-01-01')
            })
        ),
        /Invalid effective dates/
    );
});

test('FeeConfiguration - rejects effectiveTo equal to effectiveFrom', () => {
    assert.throws(
        () => new FeeConfiguration(
            validFeeData({
                effectiveFrom: new Date('2026-01-01'),
                effectiveTo: new Date('2026-01-01')
            })
        ),
        /Invalid effective dates/
    );
});

test('FeeConfiguration - preserves inactive status', () => {
    const fee = new FeeConfiguration(
        validFeeData({ isActive: false })
    );

    assert.equal(fee.isActive, false);
});

// =====================================================
// 2. FEE STRATEGIES
// =====================================================

test('FixedFeeStrategy - calculates fixed fee', () => {
    const strategy = new FixedFeeStrategy();

    assert.equal(
        strategy.calculate(100, {
            fixedAmount: 15
        }),
        15
    );
});

test('FixedFeeStrategy - converts fixed amount to number', () => {
    const strategy = new FixedFeeStrategy();

    assert.equal(
        strategy.calculate(100, {
            fixedAmount: '20'
        }),
        20
    );
});

test('PercentageFeeStrategy - calculates percentage fee', () => {
    const strategy = new PercentageFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            percentage: 10
        }),
        20
    );
});

test('PercentageFeeStrategy - calculates zero percentage', () => {
    const strategy = new PercentageFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            percentage: 0
        }),
        0
    );
});

test('MixedFeeStrategy - calculates fixed plus percentage', () => {
    const strategy = new MixedFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            fixedAmount: 5,
            percentage: 10
        }),
        25
    );
});

test('MixedFeeStrategy - converts configuration values to numbers', () => {
    const strategy = new MixedFeeStrategy();

    assert.equal(
        strategy.calculate(100, {
            fixedAmount: '5',
            percentage: '10'
        }),
        15
    );
});

test('TieredFeeStrategy - calculates fixed plus percentage', () => {
    const strategy = new TieredFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            fixedAmount: 5,
            percentage: 10
        }),
        25
    );
});

test('PromotionFeeStrategy - calculates discounted fee', () => {
    const strategy = new PromotionFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            fixedAmount: 5,
            percentage: 10,
            discountPercentage: 50
        }),
        12.5
    );
});

test('PromotionFeeStrategy - calculates 100 percent discount', () => {
    const strategy = new PromotionFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            fixedAmount: 5,
            percentage: 10,
            discountPercentage: 100
        }),
        0
    );
});

test('PromotionFeeStrategy - calculates zero discount', () => {
    const strategy = new PromotionFeeStrategy();

    assert.equal(
        strategy.calculate(200, {
            fixedAmount: 5,
            percentage: 10,
            discountPercentage: 0
        }),
        25
    );
});

// =====================================================
// 3. FEE USE CASES
// =====================================================

test('UseCases - creates fee configuration', async () => {
    const db = createFeeDBMock();

    billerCatalogCalls.length = 0;

    const data = validFeeData();

    await feeUseCases.createFeeConfiguration(data, db);

    assert.deepEqual(billerCatalogCalls, [10]);
});

test('UseCases - creates fee configuration in database', async () => {
    let createdFee;

    const db = createFeeDBMock({
        async create(fee) {
            createdFee = fee;
        }
    });

    await feeUseCases.createFeeConfiguration(
        validFeeData(),
        db
    );

    assert.ok(createdFee instanceof FeeConfiguration);
    assert.equal(createdFee.serviceId, 10);
});

test('UseCases - rejects invalid fee configuration during creation', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.createFeeConfiguration(
            validFeeData({ feeType: 'INVALID' }),
            db
        ),
        /Invalid fee type/
    );
});

test('UseCases - rejects creation when biller service does not exist', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.createFeeConfiguration(
            validFeeData({ serviceId: 999 }),
            db
        ),
        /Service not found/
    );
});

test('UseCases - gets fee configuration', async () => {
    const expectedFee = validFeeData();

    const db = createFeeDBMock({
        async getById() {
            return expectedFee;
        }
    });

    const result = await feeUseCases.getFeeConfiguration(1, db);

    assert.equal(result, expectedFee);
});

test('UseCases - rejects when fee configuration does not exist', async () => {
    const db = createFeeDBMock({
        async getById() {
            return null;
        }
    });

    await assert.rejects(
        feeUseCases.getFeeConfiguration(100, db),
        /Fee configuration not found/
    );
});

test('UseCases - updates fee configuration', async () => {
    let updatedFee;

    const db = createFeeDBMock({
        async update(fee) {
            updatedFee = fee;
        }
    });

    await feeUseCases.updateFeeConfiguration(
        1,
        { fixedAmount: 25 },
        db
    );

    assert.ok(updatedFee instanceof FeeConfiguration);
    assert.equal(updatedFee.feeConfigId, 1);
    assert.equal(updatedFee.fixedAmount, 25);
});

test('UseCases - rejects update when configuration does not exist', async () => {
    const db = createFeeDBMock({
        async getById() {
            return null;
        }
    });

    await assert.rejects(
        feeUseCases.updateFeeConfiguration(
            100,
            { fixedAmount: 20 },
            db
        ),
        /Fee configuration not found/
    );
});

test('UseCases - rejects update with invalid configuration', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.updateFeeConfiguration(
            1,
            { percentage: 150 },
            db
        ),
        /Invalid percentage/
    );
});

test('UseCases - rejects update when service does not exist', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.updateFeeConfiguration(
            1,
            { serviceId: 999 },
            db
        ),
        /Service not found/
    );
});

test('UseCases - rejects invalid payment amount zero', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.calculateFee(10, 0, db),
        /Invalid payment amount/
    );
});

test('UseCases - rejects negative payment amount', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.calculateFee(10, -10, db),
        /Invalid payment amount/
    );
});

test('UseCases - rejects NaN payment amount', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.calculateFee(10, NaN, db),
        /Invalid payment amount/
    );
});

test('UseCases - rejects Infinity payment amount', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.calculateFee(10, Infinity, db),
        /Invalid payment amount/
    );
});

test('UseCases - rejects when no applicable fee configuration exists', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [];
        }
    });

    await assert.rejects(
        feeUseCases.calculateFee(10, 100, db),
        /No applicable fee configuration found/
    );
});

test('UseCases - rejects when amount is below minimum amount', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    minAmount: 100,
                    maxAmount: 500
                })
            ];
        }
    });

    await assert.rejects(
        feeUseCases.calculateFee(10, 50, db),
        /No applicable fee configuration found/
    );
});

test('UseCases - rejects when amount equals maximum amount', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    minAmount: 100,
                    maxAmount: 500
                })
            ];
        }
    });

    await assert.rejects(
        feeUseCases.calculateFee(10, 500, db),
        /No applicable fee configuration found/
    );
});

test('UseCases - accepts amount equal to minimum amount', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    minAmount: 100,
                    maxAmount: 500,
                    fixedAmount: 10
                })
            ];
        }
    });

    const result = await feeUseCases.calculateFee(10, 100, db);

    assert.equal(result, 10);
});

test('UseCases - rejects multiple applicable configurations', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({ fixedAmount: 10 }),
                validFeeData({ fixedAmount: 20 })
            ];
        }
    });

    await assert.rejects(
        feeUseCases.calculateFee(10, 100, db),
        /Multiple applicable fee configurations/
    );
});

test('UseCases - promotion has priority over normal configuration', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'FIXED',
                    fixedAmount: 50
                }),
                validFeeData({
                    feeType: 'PROMOTION',
                    fixedAmount: 20,
                    percentage: 0,
                    discountPercentage: 50
                })
            ];
        }
    });

    const result = await feeUseCases.calculateFee(10, 100, db);

    assert.equal(result, 10);
});

test('UseCases - rejects multiple promotions', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'PROMOTION',
                    discountPercentage: 10
                }),
                validFeeData({
                    feeType: 'PROMOTION',
                    discountPercentage: 20
                })
            ];
        }
    });

    await assert.rejects(
        feeUseCases.calculateFee(10, 100, db),
        /Multiple applicable fee configurations/
    );
});

test('UseCases - calculates fixed fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'FIXED',
                    fixedAmount: 15
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 100, db),
        15
    );
});

test('UseCases - calculates percentage fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'PERCENTAGE',
                    percentage: 10
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 200, db),
        20
    );
});

test('UseCases - calculates mixed fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'MIXED',
                    fixedAmount: 5,
                    percentage: 10
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 200, db),
        25
    );
});

test('UseCases - calculates tiered fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'TIERED',
                    fixedAmount: 5,
                    percentage: 10
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 200, db),
        25
    );
});

test('UseCases - calculates promotion fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'PROMOTION',
                    fixedAmount: 5,
                    percentage: 10,
                    discountPercentage: 50
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 200, db),
        12.5
    );
});

test('UseCases - applies minimum fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'FIXED',
                    fixedAmount: 2,
                    minFee: 10
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 100, db),
        10
    );
});

test('UseCases - applies maximum fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'FIXED',
                    fixedAmount: 50,
                    maxFee: 20
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 100, db),
        20
    );
});

test('UseCases - applies both minimum and maximum fee', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'FIXED',
                    fixedAmount: 50,
                    minFee: 10,
                    maxFee: 20
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 100, db),
        20
    );
});

test('UseCases - rounds calculated fee to two decimal places', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    feeType: 'PERCENTAGE',
                    percentage: 10
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.calculateFee(10, 123.456, db),
        12.35
    );
});

test('UseCases - gets commission percentage', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [
                validFeeData({
                    commissionPercentage: 7.5
                })
            ];
        }
    });

    assert.equal(
        await feeUseCases.getCommissionPercentage(10, 100, db),
        7.5
    );
});

test('UseCases - rejects commission lookup with invalid amount', async () => {
    const db = createFeeDBMock();

    await assert.rejects(
        feeUseCases.getCommissionPercentage(10, 0, db),
        /Invalid payment amount/
    );
});

test('UseCases - rejects commission lookup without applicable configuration', async () => {
    const db = createFeeDBMock({
        async getActiveByServiceId() {
            return [];
        }
    });

    await assert.rejects(
        feeUseCases.getCommissionPercentage(10, 100, db),
        /No applicable fee configuration found/
    );
});

// =====================================================
// 4. DATABASE TESTS
// =====================================================

test('FeeDB - create inserts fee configuration', async () => {
    setupDatabaseResult();

    const fee = validFeeData();

    await feeDB.create(fee);

    assert.equal(databaseQueries.length, 1);
    assert.match(databaseQueries[0].query, /INSERT INTO FeeConfiguration/);

    assert.equal(
        databaseQueries[0].inputs.serviceId.value,
        10
    );

    assert.equal(
        databaseQueries[0].inputs.feeType.value,
        'FIXED'
    );
});

test('FeeDB - create sends all configuration fields', async () => {
    setupDatabaseResult();

    await feeDB.create(validFeeData());

    const inputs = databaseQueries[0].inputs;

    const expectedFields = [
        'serviceId',
        'feeType',
        'fixedAmount',
        'percentage',
        'minFee',
        'maxFee',
        'minAmount',
        'maxAmount',
        'discountPercentage',
        'commissionPercentage',
        'isActive',
        'effectiveFrom',
        'effectiveTo'
    ];

    for (const field of expectedFields) {
        assert.ok(
            Object.hasOwn(inputs, field),
            `Missing database input: ${field}`
        );
    }
});

test('FeeDB - getById returns configuration', async () => {
    const expected = validFeeData();

    setupDatabaseResult([expected]);

    const result = await feeDB.getById(1);

    assert.equal(result, expected);

    assert.match(
        databaseQueries[0].query,
        /WHERE feeConfigId = @feeConfigId/
    );

    assert.equal(
        databaseQueries[0].inputs.feeConfigId.value,
        1
    );
});

test('FeeDB - getById returns undefined when not found', async () => {
    setupDatabaseResult([]);

    const result = await feeDB.getById(999);

    assert.equal(result, undefined);
});

test('FeeDB - getActiveByServiceId returns active configurations', async () => {
    const expected = [
        validFeeData(),
        validFeeData({ feeConfigId: 2 })
    ];

    setupDatabaseResult(expected);

    const result = await feeDB.getActiveByServiceId(10);

    assert.equal(result, expected);

    assert.match(
        databaseQueries[0].query,
        /isActive = 1/
    );

    assert.match(
        databaseQueries[0].query,
        /effectiveFrom <= GETDATE/
    );

    assert.match(
        databaseQueries[0].query,
        /effectiveTo > GETDATE/
    );

    assert.equal(
        databaseQueries[0].inputs.serviceId.value,
        10
    );
});

test('FeeDB - getActiveByServiceId returns empty list', async () => {
    setupDatabaseResult([]);

    const result = await feeDB.getActiveByServiceId(10);

    assert.deepEqual(result, []);
});

test('FeeDB - update updates fee configuration', async () => {
    setupDatabaseResult();

    await feeDB.update(
        validFeeData({
            feeConfigId: 5,
            fixedAmount: 20
        })
    );

    assert.match(
        databaseQueries[0].query,
        /UPDATE FeeConfiguration/
    );

    assert.match(
        databaseQueries[0].query,
        /WHERE feeConfigId = @feeConfigId/
    );

    assert.equal(
        databaseQueries[0].inputs.feeConfigId.value,
        5
    );

    assert.equal(
        databaseQueries[0].inputs.fixedAmount.value,
        20
    );
});

test('FeeDB - update sends all configuration fields', async () => {
    setupDatabaseResult();

    await feeDB.update(validFeeData());

    const inputs = databaseQueries[0].inputs;

    const expectedFields = [
        'feeConfigId',
        'serviceId',
        'feeType',
        'fixedAmount',
        'percentage',
        'minFee',
        'maxFee',
        'minAmount',
        'maxAmount',
        'discountPercentage',
        'commissionPercentage',
        'isActive',
        'effectiveFrom',
        'effectiveTo'
    ];

    for (const field of expectedFields) {
        assert.ok(
            Object.hasOwn(inputs, field),
            `Missing database input: ${field}`
        );
    }
});

// =====================================================
// 5. CONTROLLER TESTS
// =====================================================

const feeController = loadFresh(
    path.resolve(
        __dirname,
        '../presentation/controllers/FeeController.js'
    )
);

// Temporarily replace DB methods for isolated controller tests.
async function withFeeDBOverrides(overrides, callback) {
    const originals = {};

    for (const [method, implementation] of Object.entries(overrides)) {
        originals[method] = feeDB[method];
        feeDB[method] = implementation;
    }

    try {
        await callback();
    } finally {
        for (const [method, original] of Object.entries(originals)) {
            feeDB[method] = original;
        }
    }
}

test('Controller - createFeeConfiguration returns 201', async () => {
    const res = createResponse();

    await feeController.createFeeConfiguration(
        { body: validFeeData() },
        res
    );

    assert.equal(res.statusCode, 201);

    assert.equal(
        res.responseBody.message,
        'Fee configuration created successfully'
    );
});

test('Controller - createFeeConfiguration returns 400 on error', async () => {
    const res = createResponse();

    await feeController.createFeeConfiguration(
        {
            body: validFeeData({ feeType: 'INVALID' })
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.responseBody.message, 'Invalid fee type');
});

test('Controller - getFeeConfiguration returns 200', async () => {
    const res = createResponse();
    const expectedFee = validFeeData({ feeConfigId: 1 });

    await withFeeDBOverrides({
        async getById(id) {
            assert.equal(id, 1);
            return expectedFee;
        }
    }, async () => {
        await feeController.getFeeConfiguration(
            {
                params: { feeConfigId: '1' }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.feeConfigId, 1);
});

test('Controller - getFeeConfiguration converts ID to number', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getById(id) {
            assert.equal(typeof id, 'number');
            assert.equal(id, 15);

            return validFeeData({ feeConfigId: id });
        }
    }, async () => {
        await feeController.getFeeConfiguration(
            {
                params: { feeConfigId: '15' }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.feeConfigId, 15);
});

test('Controller - getFeeConfiguration returns 404 when missing', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getById() {
            return null;
        }
    }, async () => {
        await feeController.getFeeConfiguration(
            {
                params: { feeConfigId: '999' }
            },
            res
        );
    });

    assert.equal(res.statusCode, 404);
    assert.equal(
        res.responseBody.message,
        'Fee configuration not found'
    );
});

test('Controller - updateFeeConfiguration returns 200', async () => {
    const res = createResponse();
    let updatedFee;

    await withFeeDBOverrides({
        async getById(id) {
            return validFeeData({ feeConfigId: id });
        },

        async update(fee) {
            updatedFee = fee;
            return fee;
        }
    }, async () => {
        await feeController.updateFeeConfiguration(
            {
                params: { feeConfigId: '1' },
                body: { fixedAmount: 25 }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);

    assert.equal(
        res.responseBody.message,
        'Fee configuration updated successfully'
    );

    assert.ok(updatedFee instanceof FeeConfiguration);
    assert.equal(updatedFee.fixedAmount, 25);
    assert.equal(updatedFee.feeConfigId, 1);
});

test('Controller - updateFeeConfiguration returns 400 on error', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getById(id) {
            return validFeeData({ feeConfigId: id });
        }
    }, async () => {
        await feeController.updateFeeConfiguration(
            {
                params: { feeConfigId: '1' },
                body: { percentage: 150 }
            },
            res
        );
    });

    assert.equal(res.statusCode, 400);
    assert.equal(res.responseBody.message, 'Invalid percentage');
});

test('Controller - calculateFee returns 200', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getActiveByServiceId(serviceId) {
            return [
                validFeeData({
                    serviceId,
                    feeType: 'FIXED',
                    fixedAmount: 10
                })
            ];
        }
    }, async () => {
        await feeController.calculateFee(
            {
                body: {
                    serviceId: '10',
                    amount: '200'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.responseBody.fee, 10);
});

test('Controller - calculateFee converts serviceId and amount to numbers', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getActiveByServiceId(serviceId) {
            assert.equal(typeof serviceId, 'number');
            assert.equal(serviceId, 10);

            return [
                validFeeData({
                    serviceId,
                    feeType: 'FIXED',
                    fixedAmount: 10
                })
            ];
        }
    }, async () => {
        await feeController.calculateFee(
            {
                body: {
                    serviceId: '10',
                    amount: '200'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 200);
    assert.equal(typeof res.responseBody.fee, 'number');
});

test('Controller - calculateFee returns 400 on invalid amount', async () => {
    const res = createResponse();

    await feeController.calculateFee(
        {
            body: {
                serviceId: '10',
                amount: '0'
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

test('Controller - calculateFee returns 400 when no configuration exists', async () => {
    const res = createResponse();

    await withFeeDBOverrides({
        async getActiveByServiceId() {
            return [];
        }
    }, async () => {
        await feeController.calculateFee(
            {
                body: {
                    serviceId: '10',
                    amount: '100'
                }
            },
            res
        );
    });

    assert.equal(res.statusCode, 400);

    assert.equal(
        res.responseBody.message,
        'No applicable fee configuration found'
    );
});

// =====================================================
// 6. ROUTES TESTS
// =====================================================

const feeRouter = loadFresh(
    path.resolve(
        __dirname,
        '../presentation/routes/FeeRoutes.js'
    )
);

test('Routes - exports Express router', () => {
    assert.equal(typeof feeRouter, 'function');
    assert.ok(Array.isArray(feeRouter.stack));
});

test('Routes - registers POST /', () => {
    const route = feeRouter.stack.find(
        layer =>
            layer.route?.path === '/' &&
            layer.route.methods.post
    );

    assert.ok(route);
});

test('Routes - registers POST /calculate', () => {
    const route = feeRouter.stack.find(
        layer =>
            layer.route?.path === '/calculate' &&
            layer.route.methods.post
    );

    assert.ok(route);
});

test('Routes - registers GET /:feeConfigId', () => {
    const route = feeRouter.stack.find(
        layer =>
            layer.route?.path === '/:feeConfigId' &&
            layer.route.methods.get
    );

    assert.ok(route);
});

test('Routes - registers PUT /:feeConfigId', () => {
    const route = feeRouter.stack.find(
        layer =>
            layer.route?.path === '/:feeConfigId' &&
            layer.route.methods.put
    );

    assert.ok(route);
});

test('Routes - has exactly four routes', () => {
    const routes = feeRouter.stack.filter(
        layer => layer.route
    );

    assert.equal(routes.length, 4);
});
