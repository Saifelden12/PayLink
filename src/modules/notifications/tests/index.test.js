
const test = require('node:test');
const assert = require('node:assert/strict');

// =====================================================
// MOCKS
// =====================================================

const calls = [];

const notificationDBMock = {
    name: 'notificationDBMock'
};

const notificationUseCasesMock = {
    createNotification: (...args) => {
        calls.push({
            method: 'createNotification',
            args
        });

        return 'createNotification-result';
    },

    getNotification: (...args) => {
        calls.push({
            method: 'getNotification',
            args
        });

        return 'getNotification-result';
    },

    getCustomerNotifications: (...args) => {
        calls.push({
            method: 'getCustomerNotifications',
            args
        });

        return 'getCustomerNotifications-result';
    },

    sendNotification: (...args) => {
        calls.push({
            method: 'sendNotification',
            args
        });

        return 'sendNotification-result';
    },

    retryNotification: (...args) => {
        calls.push({
            method: 'retryNotification',
            args
        });

        return 'retryNotification-result';
    },

    createAndSendNotification: (...args) => {
        calls.push({
            method: 'createAndSendNotification',
            args
        });

        return 'createAndSendNotification-result';
    },

    sendPaymentNotifications: (...args) => {
        calls.push({
            method: 'sendPaymentNotifications',
            args
        });

        return 'sendPaymentNotifications-result';
    }
};

// =====================================================
// MODULE MOCKING
// =====================================================

const useCasesPath = require.resolve(
    '../business/use-cases/notificationUseCases'
);

const databasePath = require.resolve(
    '../database/NotificationDB'
);

const indexPath = require.resolve('../index');

const originalCache = new Map();

function mockModule(modulePath, exports) {
    if (!originalCache.has(modulePath)) {
        originalCache.set(modulePath, require.cache[modulePath]);
    }

    require.cache[modulePath] = {
        id: modulePath,
        filename: modulePath,
        loaded: true,
        exports
    };
}

function restoreModules() {
    for (const [modulePath, original] of originalCache) {
        if (original) {
            require.cache[modulePath] = original;
        } else {
            delete require.cache[modulePath];
        }
    }
}

// =====================================================
// LOAD INDEX WITH MOCKS
// =====================================================

mockModule(useCasesPath, notificationUseCasesMock);
mockModule(databasePath, notificationDBMock);

delete require.cache[indexPath];

const notificationModule = require('../index');

// =====================================================
// TEST SETUP
// =====================================================

function resetCalls() {
    calls.length = 0;
}

// =====================================================
// INDEX TESTS
// =====================================================

test('Index - exports notification object', () => {
    assert.ok(notificationModule.notification);
    assert.equal(typeof notificationModule.notification, 'object');
});

test('Index - exports all notification methods', () => {
    const methods = [
        'createNotification',
        'getNotification',
        'getCustomerNotifications',
        'sendNotification',
        'retryNotification',
        'createAndSendNotification',
        'sendPaymentNotifications'
    ];

    for (const method of methods) {
        assert.equal(
            typeof notificationModule.notification[method],
            'function',
            `${method} should be a function`
        );
    }
});

test('Index - createNotification passes notification data and DB', () => {
    resetCalls();

    const notificationData = {
        customerId: 10,
        paymentId: 20,
        type: 'SMS',
        message: 'Payment completed'
    };

    const result = notificationModule.notification.createNotification(
        notificationData
    );

    assert.equal(result, 'createNotification-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'createNotification');

    assert.equal(calls[0].args[0], notificationData);
    assert.equal(calls[0].args[1], notificationDBMock);
});

test('Index - getNotification passes notification ID and DB', () => {
    resetCalls();

    const notificationId = 5;

    const result = notificationModule.notification.getNotification(
        notificationId
    );

    assert.equal(result, 'getNotification-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'getNotification');

    assert.deepEqual(calls[0].args, [
        notificationId,
        notificationDBMock
    ]);
});

test('Index - getCustomerNotifications passes customer ID and DB', () => {
    resetCalls();

    const customerId = 10;

    const result = notificationModule.notification.getCustomerNotifications(
        customerId
    );

    assert.equal(result, 'getCustomerNotifications-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'getCustomerNotifications');

    assert.deepEqual(calls[0].args, [
        customerId,
        notificationDBMock
    ]);
});

test('Index - sendNotification passes notification ID and DB', () => {
    resetCalls();

    const notificationId = 7;

    const result = notificationModule.notification.sendNotification(
        notificationId
    );

    assert.equal(result, 'sendNotification-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'sendNotification');

    assert.deepEqual(calls[0].args, [
        notificationId,
        notificationDBMock
    ]);
});

test('Index - retryNotification passes notification ID and DB', () => {
    resetCalls();

    const notificationId = 8;

    const result = notificationModule.notification.retryNotification(
        notificationId
    );

    assert.equal(result, 'retryNotification-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'retryNotification');

    assert.deepEqual(calls[0].args, [
        notificationId,
        notificationDBMock
    ]);
});

test('Index - createAndSendNotification passes notification data and DB', () => {
    resetCalls();

    const notificationData = {
        customerId: 15,
        paymentId: 30,
        type: 'EMAIL',
        message: 'Your payment was successful'
    };

    const result = notificationModule.notification.createAndSendNotification(
        notificationData
    );

    assert.equal(result, 'createAndSendNotification-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'createAndSendNotification');

    assert.equal(calls[0].args[0], notificationData);
    assert.equal(calls[0].args[1], notificationDBMock);
});

test('Index - sendPaymentNotifications passes payment, template and DB', () => {
    resetCalls();

    const payment = {
        customerId: 10,
        paymentId: 50,
        amount: 200
    };

    const templateName = 'PAYMENT_COMPLETED';

    const result = notificationModule.notification.sendPaymentNotifications(
        payment,
        templateName
    );

    assert.equal(result, 'sendPaymentNotifications-result');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'sendPaymentNotifications');

    assert.equal(calls[0].args[0], payment);
    assert.equal(calls[0].args[1], templateName);
    assert.equal(calls[0].args[2], notificationDBMock);
});

// =====================================================
// RESTORE MODULES
// =====================================================

test('Index - restores mocked modules', () => {
    restoreModules();

    assert.ok(true);
});
