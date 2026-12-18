
const test = require('node:test');
const assert = require('node:assert/strict');

const billerUseCases = require('../business/use-cases/BillerUseCases');
const billerServiceUseCases = require('../business/use-cases/BillerServiceUseCases');
const serviceRequiredFieldUseCases = require('../business/use-cases/ServiceRequiredFieldUseCases');

const billerDB = require('../database/BillerDB');
const billerServiceDB = require('../database/BillerServiceDB');
const serviceRequiredFieldDB = require('../database/ServiceRequiredFieldDB');

const api = require('../index');

test('Index exports all three public interfaces', () => {
    assert.ok(api.biller);
    assert.ok(api.billerService);
    assert.ok(api.serviceRequiredField);
});

test('Biller interface exports all expected methods', () => {
    const methods = [
        'createBiller',
        'getBiller',
        'getAllBillers',
        'updateBiller',
        'updateBillerStatus'
    ];

    for (const method of methods) {
        assert.equal(typeof api.biller[method], 'function');
    }

    assert.equal(Object.keys(api.biller).length, methods.length);
});

test('Biller Service interface exports all expected methods', () => {
    const methods = [
        'createService',
        'getService',
        'getAllServices',
        'getServicesByBiller',
        'updateService',
        'updateServiceStatus'
    ];

    for (const method of methods) {
        assert.equal(typeof api.billerService[method], 'function');
    }

    assert.equal(Object.keys(api.billerService).length, methods.length);
});

test('Service Required Field interface exports all expected methods', () => {
    const methods = [
        'createRequiredField',
        'getRequiredField',
        'getRequiredFieldsByService',
        'updateRequiredField',
        'deleteRequiredField'
    ];

    for (const method of methods) {
        assert.equal(typeof api.serviceRequiredField[method], 'function');
    }

    assert.equal(
        Object.keys(api.serviceRequiredField).length,
        methods.length
    );
});

test('Biller methods forward arguments and dependencies correctly', async (t) => {
    const cases = [
        {
            method: 'createBiller',
            useCase: 'createBiller',
            args: [{ name: 'Test Biller' }],
            expected: [{ name: 'Test Biller' }, billerDB]
        },
        {
            method: 'getBiller',
            useCase: 'getBiller',
            args: [10],
            expected: [10, billerDB]
        },
        {
            method: 'getAllBillers',
            useCase: 'getAllBillers',
            args: [],
            expected: [billerDB]
        },
        {
            method: 'updateBiller',
            useCase: 'updateBiller',
            args: [10, { name: 'Updated Biller' }],
            expected: [10, { name: 'Updated Biller' }, billerDB]
        },
        {
            method: 'updateBillerStatus',
            useCase: 'updateBillerStatus',
            args: [10, 'DISABLED'],
            expected: [10, 'DISABLED', billerDB]
        }
    ];

    for (const item of cases) {
        await t.test(item.method, async () => {
            const result = { success: true };
            const mock = t.mock.method(
                billerUseCases,
                item.useCase,
                async (...args) => {
                    assert.deepEqual(args, item.expected);
                    return result;
                }
            );

            assert.equal(
                await api.biller[item.method](...item.args),
                result
            );

            assert.equal(mock.mock.callCount(), 1);
        });
    }
});

test('Biller Service methods forward arguments and dependencies correctly', async (t) => {
    const cases = [
        {
            method: 'createService',
            useCase: 'createService',
            args: [{ name: 'Electricity', billerId: 1 }],
            expected: [
                { name: 'Electricity', billerId: 1 },
                billerServiceDB,
                billerDB
            ]
        },
        {
            method: 'getService',
            useCase: 'getService',
            args: [20],
            expected: [20, billerServiceDB]
        },
        {
            method: 'getAllServices',
            useCase: 'getAllServices',
            args: [],
            expected: [billerServiceDB]
        },
        {
            method: 'getServicesByBiller',
            useCase: 'getServicesByBiller',
            args: [1],
            expected: [1, billerServiceDB, billerDB]
        },
        {
            method: 'updateService',
            useCase: 'updateService',
            args: [20, { name: 'Updated Service' }],
            expected: [
                20,
                { name: 'Updated Service' },
                billerServiceDB
            ]
        },
        {
            method: 'updateServiceStatus',
            useCase: 'updateServiceStatus',
            args: [20, 'DISABLED'],
            expected: [20, 'DISABLED', billerServiceDB]
        }
    ];

    for (const item of cases) {
        await t.test(item.method, async () => {
            const result = { success: true };

            const mock = t.mock.method(
                billerServiceUseCases,
                item.useCase,
                async (...args) => {
                    assert.deepEqual(args, item.expected);
                    return result;
                }
            );

            assert.equal(
                await api.billerService[item.method](...item.args),
                result
            );

            assert.equal(mock.mock.callCount(), 1);
        });
    }
});

test('Service Required Field methods forward arguments and dependencies correctly', async (t) => {
    const cases = [
        {
            method: 'createRequiredField',
            useCase: 'createRequiredField',
            args: [{ serviceId: 1, fieldName: 'Account Number' }],
            expected: [
                { serviceId: 1, fieldName: 'Account Number' },
                serviceRequiredFieldDB,
                billerServiceDB
            ]
        },
        {
            method: 'getRequiredField',
            useCase: 'getRequiredField',
            args: [30],
            expected: [30, serviceRequiredFieldDB]
        },
        {
            method: 'getRequiredFieldsByService',
            useCase: 'getRequiredFieldsByService',
            args: [1],
            expected: [1, serviceRequiredFieldDB, billerServiceDB]
        },
        {
            method: 'updateRequiredField',
            useCase: 'updateRequiredField',
            args: [30, { fieldName: 'Updated Field' }],
            expected: [
                30,
                { fieldName: 'Updated Field' },
                serviceRequiredFieldDB
            ]
        },
        {
            method: 'deleteRequiredField',
            useCase: 'deleteRequiredField',
            args: [30],
            expected: [30, serviceRequiredFieldDB]
        }
    ];

    for (const item of cases) {
        await t.test(item.method, async () => {
            const result = { success: true };

            const mock = t.mock.method(
                serviceRequiredFieldUseCases,
                item.useCase,
                async (...args) => {
                    assert.deepEqual(args, item.expected);
                    return result;
                }
            );

            assert.equal(
                await api.serviceRequiredField[item.method](...item.args),
                result
            );

            assert.equal(mock.mock.callCount(), 1);
        });
    }
});
