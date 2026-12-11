
const createFraudError = (message) => {
    const error = new Error(message);
    error.code = 'FRAUD_CHECK_REJECTED';
    return error;
};


// Base Handler
class FraudHandler {

    constructor() {
        this.nextHandler = null;
    }

    setNext(handler) {
        this.nextHandler = handler;
        return handler;
    }

    async handle(context) {
        if (this.nextHandler) {
            return await this.nextHandler.handle(context);
        }

        return context;
    }
}


// Handler 1: Blocked Account
class BlockedAccountHandler extends FraudHandler {

    constructor(customerDB) {
        super();
        this.customerDB = customerDB;
    }

    async handle(context) {

        const customer = await this.customerDB.getById(
            context.customerId
        );

        if (!customer) {
            throw new Error('Customer not found');
        }

        context.customer = customer;

        if (customer.status === 'BLOCKED') {

            const blockedUntil = customer.blockedUntil
                ? new Date(customer.blockedUntil)
                : null;

            if (!blockedUntil) {
                throw createFraudError(
                    'Customer is permanently blocked'
                );
            }

            if (blockedUntil > new Date()) {
                throw createFraudError(
                    'Customer is temporarily blocked'
                );
            }

            await this.customerDB.updateBlockStatus(
                customer.customerId,
                'ACTIVE',
                null
            );

            customer.status = 'ACTIVE';
        }

        if (customer.status !== 'ACTIVE') {
            throw createFraudError(
                'Customer account is not active'
            );
        }

        return await super.handle(context);
    }
}


// Handler 2: Payment Amount
class PaymentAmountHandler extends FraudHandler {

    async handle(context) {

        const amount = Number(context.amount);

        if (!Number.isFinite(amount)) {
            throw createFraudError('Invalid payment amount');
        }

        if (amount < 5) {
            throw createFraudError(
                'Minimum payment amount is 5 EGP'
            );
        }

        if (amount > 10000) {
            throw createFraudError(
                'Maximum payment amount is 10000 EGP'
            );
        }

        return await super.handle(context);
    }
}


// Handler 3: Daily Limit
class DailyLimitHandler extends FraudHandler {

    constructor(paymentDB) {
        super();
        this.paymentDB = paymentDB;
    }

    async handle(context) {

        const verificationLevel = String(
            context.customer.verificationLevel
        ).toUpperCase();

        const dailyLimit =
            verificationLevel === 'VERIFIED'
                ? 30000
                : 5000;

        const dailyTotal =
            await this.paymentDB.getDailyPaymentTotal(
                context.customer.userId
            );

        if (dailyTotal + Number(context.amount) > dailyLimit) {
            throw createFraudError(
                `Daily payment limit exceeded. Your limit is ${dailyLimit} EGP`
            );
        }

        return await super.handle(context);
    }
}


// Handler 4: Velocity Check
class VelocityHandler extends FraudHandler {

    constructor(customerDB, paymentDB) {
        super();
        this.customerDB = customerDB;
        this.paymentDB = paymentDB;
    }

    async handle(context) {

        const paymentCount =
            await this.paymentDB.getRecentPaymentCount(
                context.customer.userId
            );

        if (paymentCount > 5) {

            const blockedUntil = new Date(
                Date.now() + 10 * 60 * 1000
            );

            await this.customerDB.updateBlockStatus(
                context.customer.customerId,
                'BLOCKED',
                blockedUntil
            );

            throw createFraudError(
                'Too many payment attempts. Account blocked for 10 minutes'
            );
        }

        return await super.handle(context);
    }
}


// Fraud Check Use Cases
const fraudCheckUseCases = (customerDB, paymentDB) => {

    // Create Handlers
    const blockedAccountHandler =
        new BlockedAccountHandler(customerDB);

    const paymentAmountHandler =
        new PaymentAmountHandler();

    const dailyLimitHandler =
        new DailyLimitHandler(paymentDB);

    const velocityHandler =
        new VelocityHandler(customerDB, paymentDB);


    // Build Chain
blockedAccountHandler
    .setNext(paymentAmountHandler)
    .setNext(velocityHandler)
    .setNext(dailyLimitHandler);


    // Execute Chain
    const checkPayment = async (customerId, amount) => {

        if (!customerId) {
            throw new Error('Customer ID is required');
        }

        await blockedAccountHandler.handle({
            customerId,
            amount
        });

        return {
            allowed: true,
            message: 'Payment passed fraud checks'
        };
    };


    return {
        checkPayment
    };
};


module.exports = fraudCheckUseCases;
