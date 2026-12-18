
const test = require('node:test');
const assert = require('node:assert/strict');

// =====================================================
// PATHS & MODULE MOCKING
// =====================================================

const notificationDBPath = require.resolve('../database/NotificationDB');
const configDBPath = require.resolve('../../../config/database');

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
// IMPORT CLASSES
// =====================================================

const Notification = require('../business/classes/Notification');
const NotificationSubject = require('../business/classes/NotificationSubject');

const SMSNotification = require('../business/classes/SMSNotification');
const EmailNotification = require('../business/classes/EmailNotification');
const PushNotification = require('../business/classes/PushNotification');

const notificationUseCases = require('../business/use-cases/notificationUseCases');

// =====================================================
// IN-MEMORY DATABASE MOCK
// =====================================================

let notifications = [];
let nextNotificationId = 1;

const notificationDBMock = {
    async create(notification) {
        const saved = {
            ...notification,
            notificationId: nextNotificationId++
        };

        notifications.push(saved);
        return saved;
    },

    async getById(notificationId) {
        return notifications.find(
            item => item.notificationId === notificationId
        ) || null;
    },

    async getByCustomerId(customerId) {
        return notifications.filter(
            item => item.customerId === customerId
        );
    },

    async update(notification) {
        const index = notifications.findIndex(
            item => item.notificationId === notification.notificationId
        );

        if (index !== -1) {
            notifications[index] = { ...notification };
        }
    }
};

function resetDB() {
    notifications = [];
    nextNotificationId = 1;
}

function validNotification(overrides = {}) {
    return {
        customerId: 10,
        paymentId: 20,
        type: 'SMS',
        message: 'Payment completed',
        ...overrides
    };
}

// =====================================================
// DATABASE MOCK FOR CONTROLLER
// =====================================================

mockModule(notificationDBPath, notificationDBMock);

const notificationController = require(
    '../presentation/controllers/notificationController'
);

const notificationRoutes = require(
    '../presentation/routes/notificationRoutes'
);

// =====================================================
// SQL DATABASE MOCK
// =====================================================

let queryResult = { recordset: [] };
let lastInputs = {};
let lastQuery = '';

const sqlMock = {
    Int: 'INT',
    VarChar: length => `VARCHAR(${length})`,
    DateTime2: 'DATETIME2',
    MAX: 'MAX'
};

const poolMock = Promise.resolve({
    request() {
        lastInputs = {};

        return {
            input(name, type, value) {
                lastInputs[name] = {
                    type,
                    value
                };

                return this;
            },

            async query(query) {
                lastQuery = query;
                return queryResult;
            }
        };
    }
});

mockModule(configDBPath, {
    sql: sqlMock,
    pool: poolMock
});

delete require.cache[notificationDBPath];

const realNotificationDB = require('../database/NotificationDB');

// =====================================================
// RESPONSE MOCK
// =====================================================

function createResponse() {
    return {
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
}

// =====================================================
// NOTIFICATION CLASS TESTS
// =====================================================

test('Notification - creates valid notification with default values', () => {
    const notification = new Notification(validNotification());

    assert.equal(notification.customerId, 10);
    assert.equal(notification.paymentId, 20);
    assert.equal(notification.type, 'SMS');
    assert.equal(notification.status, 'PENDING');
    assert.equal(notification.retryCount, 0);
    assert.equal(notification.sentAt, null);
    assert.ok(notification.createdAt instanceof Date);
});

test('Notification - accepts custom notification values', () => {
    const createdAt = new Date('2025-01-01');

    const notification = new Notification(validNotification({
        notificationId: 5,
        status: 'FAILED',
        retryCount: 2,
        createdAt,
        sentAt: null
    }));

    assert.equal(notification.notificationId, 5);
    assert.equal(notification.status, 'FAILED');
    assert.equal(notification.retryCount, 2);
    assert.equal(notification.createdAt, createdAt);
});

test('Notification - rejects missing customer ID', () => {
    assert.throws(
        () => new Notification(validNotification({ customerId: null })),
        { message: 'Customer ID is required' }
    );
});

test('Notification - rejects invalid notification type', () => {
    assert.throws(
        () => new Notification(validNotification({ type: 'WHATSAPP' })),
        { message: 'Invalid notification type' }
    );
});

test('Notification - accepts SMS, EMAIL and PUSH types', () => {
    for (const type of ['SMS', 'EMAIL', 'PUSH']) {
        const notification = new Notification(validNotification({ type }));
        assert.equal(notification.type, type);
    }
});

test('Notification - rejects empty or invalid message', () => {
    for (const message of ['', '   ', null, 123]) {
        assert.throws(
            () => new Notification(validNotification({ message })),
            { message: 'Notification message is required' }
        );
    }
});

test('Notification - rejects invalid status', () => {
    assert.throws(
        () => new Notification(validNotification({ status: 'UNKNOWN' })),
        { message: 'Invalid notification status' }
    );
});

test('Notification - accepts UNDELIVERED status', () => {
    const notification = new Notification(
        validNotification({
            status: 'UNDELIVERED',
            retryCount: 3
        })
    );

    assert.equal(notification.status, 'UNDELIVERED');
    assert.equal(notification.canRetry(), false);
});

test('Notification - rejects invalid retry count', () => {
    for (const retryCount of [-1, 1.5, NaN, Infinity]) {
        assert.throws(
            () => new Notification(validNotification({ retryCount })),
            { message: 'Invalid retry count' }
        );
    }
});

test('Notification - markAsSent changes status and sentAt', () => {
    const notification = new Notification(validNotification());

    notification.markAsSent();

    assert.equal(notification.status, 'SENT');
    assert.ok(notification.sentAt instanceof Date);
});

test('Notification - markAsSent rejects non-pending notification', () => {
    const notification = new Notification(
        validNotification({ status: 'SENT' })
    );

    assert.throws(
        () => notification.markAsSent(),
        { message: 'Notification is not pending' }
    );
});

test('Notification - markAsFailed changes status', () => {
    const notification = new Notification(validNotification());

    notification.markAsFailed();

    assert.equal(notification.status, 'FAILED');
});

test('Notification - markAsFailed rejects non-pending notification', () => {
    const notification = new Notification(
        validNotification({ status: 'FAILED' })
    );

    assert.throws(
        () => notification.markAsFailed(),
        { message: 'Notification is not pending' }
    );
});

test('Notification - canRetry returns true below retry limit', () => {
    const notification = new Notification(
        validNotification({
            status: 'FAILED',
            retryCount: 2
        })
    );

    assert.equal(notification.canRetry(), true);
});

test('Notification - canRetry returns false when retry limit reached', () => {
    const notification = new Notification(
        validNotification({
            status: 'FAILED',
            retryCount: 3
        })
    );

    assert.equal(notification.canRetry(), false);
});

test('Notification - canRetry returns false for non-failed notification', () => {
    const notification = new Notification(validNotification());

    assert.equal(notification.canRetry(), false);
});

test('Notification - retry increments count and returns to pending', () => {
    const notification = new Notification(
        validNotification({
            status: 'FAILED',
            retryCount: 1
        })
    );

    notification.retry();

    assert.equal(notification.retryCount, 2);
    assert.equal(notification.status, 'PENDING');
});

test('Notification - retry rejects when retry is not allowed', () => {
    const notification = new Notification(validNotification());

    assert.throws(
        () => notification.retry(),
        { message: 'Notification cannot be retried' }
    );
});

// =====================================================
// NOTIFICATION SUBJECT TESTS
// =====================================================

test('NotificationSubject - initializes with empty observers', () => {
    const subject = new NotificationSubject();

    assert.deepEqual(subject.observers, []);
});

test('NotificationSubject - subscribes valid observer', () => {
    const subject = new NotificationSubject();
    const observer = { update: async () => true };

    subject.subscribe(observer);

    assert.equal(subject.observers.length, 1);
    assert.equal(subject.observers[0], observer);
});

test('NotificationSubject - rejects invalid observer', () => {
    const subject = new NotificationSubject();

    assert.throws(
        () => subject.subscribe({}),
        { message: 'Invalid notification observer' }
    );

    assert.throws(
        () => subject.subscribe(null),
        { message: 'Invalid notification observer' }
    );
});

test('NotificationSubject - does not subscribe same observer twice', () => {
    const subject = new NotificationSubject();
    const observer = { update: async () => true };

    subject.subscribe(observer);
    subject.subscribe(observer);

    assert.equal(subject.observers.length, 1);
});

test('NotificationSubject - unsubscribes observer', () => {
    const subject = new NotificationSubject();
    const observer = { update: async () => true };

    subject.subscribe(observer);
    subject.unsubscribe(observer);

    assert.equal(subject.observers.length, 0);
});

test('NotificationSubject - notify calls all observers', async () => {
    const subject = new NotificationSubject();
    const calls = [];

    subject.subscribe({
        update: async event => {
            calls.push(event);
            return 'first';
        }
    });

    subject.subscribe({
        update: async event => {
            calls.push(event);
            return 'second';
        }
    });

    const event = { customerId: 10 };
    const results = await subject.notify(event);

    assert.equal(calls.length, 2);
    assert.equal(results.length, 2);
    assert.equal(results[0].status, 'fulfilled');
    assert.equal(results[1].status, 'fulfilled');
});

test('NotificationSubject - notify handles rejected observers', async () => {
    const subject = new NotificationSubject();

    subject.subscribe({
        update: async () => {
            throw new Error('Observer failed');
        }
    });

    const results = await subject.notify({ customerId: 10 });

    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'rejected');
    assert.equal(results[0].reason.message, 'Observer failed');
});

// =====================================================
// CHANNEL TESTS
// =====================================================

for (const [name, Channel, type] of [
    ['SMS', SMSNotification, 'SMS'],
    ['Email', EmailNotification, 'EMAIL'],
    ['Push', PushNotification, 'PUSH']
]) {
    test(`${name}Notification - rejects missing use case`, async () => {
        const channel = new Channel();

        await assert.rejects(
            channel.update({
                customerId: 10,
                message: 'Hello'
            }),
            { message: 'Notification use case is required' }
        );
    });

    test(`${name}Notification - update calls notification use case`, async () => {
        let received;

        const channel = new Channel(async data => {
            received = data;
            return 'created';
        });

        const result = await channel.update({
            customerId: 10,
            paymentId: 20,
            message: 'Hello'
        });

        assert.equal(result, 'created');

        assert.deepEqual(received, {
            customerId: 10,
            paymentId: 20,
            type,
            message: 'Hello'
        });
    });

    test(`${name}Notification - send accepts correct type`, async () => {
        const channel = new Channel();

        const originalLog = console.log;
        console.log = () => {};

        try {
            const result = await channel.send({
                customerId: 10,
                type,
                message: 'Hello'
            });

            assert.equal(result, true);
        } finally {
            console.log = originalLog;
        }
    });

    test(`${name}Notification - send rejects wrong type`, async () => {
        const channel = new Channel();

        await assert.rejects(
            channel.send({
                customerId: 10,
                type: 'WRONG',
                message: 'Hello'
            }),
            { message: `Invalid ${name} notification` }
        );
    });
}

// =====================================================
// USE CASES - MESSAGE GENERATION
// =====================================================

test('UseCases - generateMessage creates payment completed message', () => {
    const message = notificationUseCases.generateMessage(
        'PAYMENT_COMPLETED',
        { amount: 150 }
    );

    assert.equal(
        message,
        'Your payment of 150 EGP was successful.'
    );
});

test('UseCases - generateMessage creates payment failed message', () => {
    assert.equal(
        notificationUseCases.generateMessage(
            'PAYMENT_FAILED',
            {
                reason: 'Insufficient funds'
            }
        ),
        'Your payment has failed. Reason: Insufficient funds'
    );
});

test('UseCases - generateMessage creates payment failed message with biller rejection reason', () => {
    const message = notificationUseCases.generateMessage(
        'PAYMENT_FAILED',
        {
            reason: 'Payment rejected: Customer account has insufficient funds.'
        }
    );

    assert.equal(
        message,
        'Your payment has failed. Reason: Payment rejected: Customer account has insufficient funds.'
    );
});

test('UseCases - generateMessage rejects payment failed message without reason', () => {
    assert.throws(
        () => notificationUseCases.generateMessage('PAYMENT_FAILED'),
        { message: 'Missing template field: reason' }
    );
});

test('UseCases - generateMessage creates payment refunded message', () => {
    assert.equal(
        notificationUseCases.generateMessage('PAYMENT_REFUNDED'),
        'Your payment has been refunded.'
    );
});

test('UseCases - generateMessage creates payment processing message', () => {
    assert.equal(
        notificationUseCases.generateMessage(
            'PAYMENT_PROCESSING',
            { amount: 200 }
        ),
        'Your payment of 200 EGP is being processed.'
    );
});

test('UseCases - generateMessage rejects unknown template', () => {
    assert.throws(
        () => notificationUseCases.generateMessage('UNKNOWN'),
        { message: 'Notification template not found' }
    );
});

test('UseCases - generateMessage rejects missing template field', () => {
    assert.throws(
        () => notificationUseCases.generateMessage('PAYMENT_COMPLETED'),
        { message: 'Missing template field: amount' }
    );
});

test('UseCases - generateMessage replaces template field', () => {
    const result = notificationUseCases.generateMessage(
        'PAYMENT_COMPLETED',
        { amount: 500 }
    );

    assert.equal(result.includes('500'), true);
});

// =====================================================
// USE CASES - CREATE AND GET
// =====================================================

test('UseCases - createNotification saves notification', async () => {
    resetDB();

    const result = await notificationUseCases.createNotification(
        validNotification(),
        notificationDBMock
    );

    assert.equal(result.notificationId, 1);
    assert.equal(result.status, 'PENDING');
    assert.equal(result.retryCount, 0);
    assert.equal(result.sentAt, null);
    assert.ok(result.createdAt instanceof Date);
});

test('UseCases - createNotification forces default status and retry count', async () => {
    resetDB();

    const result = await notificationUseCases.createNotification(
        validNotification({
            status: 'FAILED',
            retryCount: 2
        }),
        notificationDBMock
    );

    assert.equal(result.status, 'PENDING');
    assert.equal(result.retryCount, 0);
});

test('UseCases - createNotification rejects invalid notification data', async () => {
    await assert.rejects(
        notificationUseCases.createNotification(
            validNotification({ type: 'INVALID' }),
            notificationDBMock
        ),
        { message: 'Invalid notification type' }
    );
});

test('UseCases - getNotification returns existing notification', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification()
    );

    const result = await notificationUseCases.getNotification(
        created.notificationId,
        notificationDBMock
    );

    assert.equal(result.notificationId, created.notificationId);
});

test('UseCases - getNotification rejects missing notification', async () => {
    await assert.rejects(
        notificationUseCases.getNotification(999, notificationDBMock),
        { message: 'Notification not found' }
    );
});

test('UseCases - getCustomerNotifications returns customer notifications', async () => {
    resetDB();

    await notificationDBMock.create(validNotification({ customerId: 10 }));
    await notificationDBMock.create(validNotification({ customerId: 10 }));
    await notificationDBMock.create(validNotification({ customerId: 20 }));

    const result = await notificationUseCases.getCustomerNotifications(
        10,
        notificationDBMock
    );

    assert.equal(result.length, 2);
    assert.ok(result.every(item => item.customerId === 10));
});

test('UseCases - getCustomerNotifications rejects missing customer ID', async () => {
    await assert.rejects(
        notificationUseCases.getCustomerNotifications(
            null,
            notificationDBMock
        ),
        { message: 'Customer ID is required' }
    );
});

// =====================================================
// USE CASES - SENDING
// =====================================================

test('UseCases - sendNotification sends pending SMS notification', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification()
    );

    const result = await notificationUseCases.sendNotification(
        created.notificationId,
        notificationDBMock
    );

    assert.equal(result.status, 'SENT');
    assert.ok(result.sentAt instanceof Date);

    const saved = await notificationDBMock.getById(
        created.notificationId
    );

    assert.equal(saved.status, 'SENT');
});

test('UseCases - sendNotification sends EMAIL notification', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification({ type: 'EMAIL' })
    );

    const result = await notificationUseCases.sendNotification(
        created.notificationId,
        notificationDBMock
    );

    assert.equal(result.status, 'SENT');
});

test('UseCases - sendNotification sends PUSH notification', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification({ type: 'PUSH' })
    );

    const result = await notificationUseCases.sendNotification(
        created.notificationId,
        notificationDBMock
    );

    assert.equal(result.status, 'SENT');
});

test('UseCases - sendNotification rejects missing notification', async () => {
    await assert.rejects(
        notificationUseCases.sendNotification(999, notificationDBMock),
        { message: 'Notification not found' }
    );
});

test('UseCases - sendNotification rejects notification not pending', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification({ status: 'SENT' })
    );

    await assert.rejects(
        notificationUseCases.sendNotification(
            created.notificationId,
            notificationDBMock
        ),
        { message: 'Notification is not pending' }
    );
});

test('UseCases - sendNotification retries failed sending until maximum attempts', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification()
    );

    const originalSend = SMSNotification.prototype.send;
    let attempts = 0;

    SMSNotification.prototype.send = async () => {
        attempts++;
        throw new Error('Sending failed');
    };

    try {
        const result = await notificationUseCases.sendNotification(
            created.notificationId,
            notificationDBMock
        );

        assert.equal(attempts, 4);
        assert.equal(result.status, 'UNDELIVERED');
        assert.equal(result.retryCount, 3);

        const saved = await notificationDBMock.getById(
            created.notificationId
        );

        assert.equal(saved.status, 'UNDELIVERED');
        assert.equal(saved.retryCount, 3);
    } finally {
        SMSNotification.prototype.send = originalSend;
    }
});

test('UseCases - sendNotification handles false channel result', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification()
    );

    const originalSend = SMSNotification.prototype.send;
    let attempts = 0;

    SMSNotification.prototype.send = async () => {
        attempts++;
        return false;
    };

    try {
        const result = await notificationUseCases.sendNotification(
            created.notificationId,
            notificationDBMock
        );

        assert.equal(attempts, 4);
        assert.equal(result.status, 'UNDELIVERED');
        assert.equal(result.retryCount, 3);
    } finally {
        SMSNotification.prototype.send = originalSend;
    }
});

// =====================================================
// USE CASES - RETRY
// =====================================================

test('UseCases - retryNotification retries failed notification', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification({
            status: 'FAILED',
            retryCount: 0
        })
    );

    const result = await notificationUseCases.retryNotification(
        created.notificationId,
        notificationDBMock
    );

    assert.equal(result.status, 'SENT');
    assert.equal(result.retryCount, 1);
});

test('UseCases - retryNotification rejects notification that cannot retry', async () => {
    resetDB();

    const created = await notificationDBMock.create(
        validNotification({
            status: 'FAILED',
            retryCount: 3
        })
    );

    await assert.rejects(
        notificationUseCases.retryNotification(
            created.notificationId,
            notificationDBMock
        ),
        { message: 'Notification cannot be retried' }
    );
});

test('UseCases - createAndSendNotification creates and sends notification', async () => {
    resetDB();

    const result = await notificationUseCases.createAndSendNotification(
        validNotification(),
        notificationDBMock
    );

    assert.equal(result.notificationId, 1);
    assert.equal(result.status, 'SENT');
});

// =====================================================
// USE CASES - OBSERVER PATTERN
// =====================================================

test('UseCases - sendPaymentNotifications notifies all three channels', async () => {
    resetDB();

    const results = await notificationUseCases.sendPaymentNotifications(
        {
            customerId: 10,
            paymentId: 20,
            amount: 150
        },
        'PAYMENT_COMPLETED',
        notificationDBMock
    );

    assert.equal(results.length, 3);
    assert.ok(results.every(result => result.status === 'fulfilled'));

    assert.equal(notifications.length, 3);

    assert.deepEqual(
        notifications.map(item => item.type).sort(),
        ['EMAIL', 'PUSH', 'SMS']
    );

    assert.ok(notifications.every(
        item => item.message === 'Your payment of 150 EGP was successful.'
    ));
});

test('UseCases - sendPaymentNotifications rejects unknown template', async () => {
    await assert.rejects(
        notificationUseCases.sendPaymentNotifications(
            {
                customerId: 10,
                paymentId: 20,
                amount: 100
            },
            'UNKNOWN',
            notificationDBMock
        ),
        { message: 'Notification template not found' }
    );
});

// =====================================================
// DATABASE TESTS
// =====================================================

test('NotificationDB - create inserts notification and returns inserted row', async () => {
    const inserted = {
        notificationId: 5,
        customerId: 10,
        paymentId: 20,
        type: 'SMS',
        message: 'Hello',
        status: 'PENDING',
        retryCount: 0
    };

    queryResult = { recordset: [inserted] };

    const result = await realNotificationDB.create({
        customerId: 10,
        paymentId: 20,
        type: 'SMS',
        message: 'Hello',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
        sentAt: null
    });

    assert.deepEqual(result, inserted);

    assert.equal(lastInputs.customerId.value, 10);
    assert.equal(lastInputs.paymentId.value, 20);
    assert.equal(lastInputs.type.value, 'SMS');
    assert.equal(lastInputs.message.value, 'Hello');
    assert.equal(lastInputs.status.value, 'PENDING');
    assert.equal(lastInputs.retryCount.value, 0);

    assert.match(lastQuery, /INSERT INTO Notification/);
    assert.match(lastQuery, /OUTPUT INSERTED\.\*/);
});

test('NotificationDB - getById returns notification', async () => {
    const record = {
        notificationId: 5,
        customerId: 10,
        type: 'SMS'
    };

    queryResult = { recordset: [record] };

    const result = await realNotificationDB.getById(5);

    assert.deepEqual(result, record);
    assert.equal(lastInputs.notificationId.value, 5);

    assert.match(
        lastQuery,
        /WHERE notificationId = @notificationId/
    );
});

test('NotificationDB - getById returns null when notification does not exist', async () => {
    queryResult = { recordset: [] };

    const result = await realNotificationDB.getById(999);

    assert.equal(result, null);
});

test('NotificationDB - getByCustomerId returns customer notifications', async () => {
    const records = [
        { notificationId: 1, customerId: 10 },
        { notificationId: 2, customerId: 10 }
    ];

    queryResult = { recordset: records };

    const result = await realNotificationDB.getByCustomerId(10);

    assert.deepEqual(result, records);
    assert.equal(lastInputs.customerId.value, 10);

    assert.match(lastQuery, /WHERE customerId = @customerId/);
    assert.match(lastQuery, /ORDER BY createdAt DESC/);
});

test('NotificationDB - update executes update query with correct inputs', async () => {
    queryResult = { recordset: [] };

    const notification = {
        notificationId: 5,
        status: 'SENT',
        retryCount: 1,
        sentAt: new Date()
    };

    const result = await realNotificationDB.update(notification);

    assert.equal(result, undefined);

    assert.equal(lastInputs.notificationId.value, 5);
    assert.equal(lastInputs.status.value, 'SENT');
    assert.equal(lastInputs.retryCount.value, 1);
    assert.equal(lastInputs.sentAt.value, notification.sentAt);

    assert.match(lastQuery, /UPDATE Notification/);
    assert.match(lastQuery, /WHERE notificationId = @notificationId/);
});

// =====================================================
// CONTROLLER TESTS
// =====================================================

test('Controller - createNotification returns 201', async () => {
    resetDB();

    const req = { body: validNotification() };
    const res = createResponse();
    let nextCalled = false;

    await notificationController.createNotification(
        req,
        res,
        () => { nextCalled = true; }
    );

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.notificationId, 1);
    assert.equal(nextCalled, false);
});

test('Controller - createNotification forwards errors to next', async () => {
    const req = {
        body: validNotification({ type: 'INVALID' })
    };

    const res = createResponse();
    let receivedError;

    await notificationController.createNotification(
        req,
        res,
        error => { receivedError = error; }
    );

    assert.equal(receivedError.message, 'Invalid notification type');
});

test('Controller - getNotification returns 200', async () => {
    resetDB();

    await notificationDBMock.create(validNotification());

    const req = { params: { notificationId: '1' } };
    const res = createResponse();

    await notificationController.getNotification(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.notificationId, 1);
});

test('Controller - getNotification forwards not found error', async () => {
    const req = { params: { notificationId: '999' } };
    const res = createResponse();
    let receivedError;

    await notificationController.getNotification(
        req,
        res,
        error => { receivedError = error; }
    );

    assert.equal(receivedError.message, 'Notification not found');
});

test('Controller - getCustomerNotifications returns 200', async () => {
    resetDB();

    await notificationDBMock.create(validNotification());

    const req = { params: { customerId: '10' } };
    const res = createResponse();

    await notificationController.getCustomerNotifications(
        req,
        res,
        () => {}
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.length, 1);
});

test('Controller - sendNotification returns 200', async () => {
    resetDB();

    await notificationDBMock.create(validNotification());

    const req = { params: { notificationId: '1' } };
    const res = createResponse();

    await notificationController.sendNotification(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'SENT');
});

test('Controller - retryNotification returns 200', async () => {
    resetDB();

    await notificationDBMock.create(
        validNotification({
            status: 'FAILED',
            retryCount: 0
        })
    );

    const req = { params: { notificationId: '1' } };
    const res = createResponse();

    await notificationController.retryNotification(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'SENT');
});

test('Controller - createAndSendNotification returns 201', async () => {
    resetDB();

    const req = { body: validNotification() };
    const res = createResponse();

    await notificationController.createAndSendNotification(
        req,
        res,
        () => {}
    );

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.status, 'SENT');
});

// =====================================================
// ROUTES TESTS
// =====================================================

test('Routes - registers all notification routes', () => {
    const routes = notificationRoutes.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            method: Object.keys(layer.route.methods)[0].toUpperCase()
        }));

    assert.equal(routes.length, 6);

    assert.deepEqual(routes, [
        { path: '/', method: 'POST' },
        { path: '/send', method: 'POST' },
        { path: '/customer/:customerId', method: 'GET' },
        { path: '/:notificationId', method: 'GET' },
        { path: '/:notificationId/send', method: 'POST' },
        { path: '/:notificationId/retry', method: 'POST' }
    ]);
});

// =====================================================
// RESTORE MODULES
// =====================================================

test('NotificationModule - restores mocked modules', () => {
    restoreModules();
    assert.ok(true);
});
