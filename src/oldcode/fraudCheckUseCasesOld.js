
const fraudCheckUseCases = (customerDB, paymentDB) => {

    // Create Fraud Rejection Error
    const createFraudError = (message) => {
        const error = new Error(message);
        error.code = 'FRAUD_CHECK_REJECTED';
        return error;
    };


    // Check Blocked Account
    const checkBlockedAccount = async (customer) => {

        if (customer.status === 'BLOCKED') {

            const blockedUntil = customer.blockedUntil
                ? new Date(customer.blockedUntil)
                : null;

            // Permanent block if no expiration date
            if (!blockedUntil) {
                throw createFraudError(
                    'Customer is permanently blocked'
                );
            }

            // Block is still active
            if (blockedUntil > new Date()) {
                throw createFraudError(
                    'Customer is temporarily blocked'
                );
            }

            // Temporary block expired
            await customerDB.updateBlockStatus(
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
    };


    // Check Payment Amount
    const checkPaymentAmount = (amount) => {

        const paymentAmount = Number(amount);

        if (!Number.isFinite(paymentAmount)) {
            throw createFraudError('Invalid payment amount');
        }

        if (paymentAmount < 5) {
            throw createFraudError(
                'Minimum payment amount is 5 EGP'
            );
        }

        if (paymentAmount > 10000) {
            throw createFraudError(
                'Maximum payment amount is 10000 EGP'
            );
        }
    };


    // Check Daily Limit
    const checkDailyLimit = async (customer, amount) => {

        const verificationLevel =
            String(customer.verificationLevel).toUpperCase();

        const dailyLimit = verificationLevel === 'VERIFIED'
            ? 30000
            : 5000;

        const dailyTotal = await paymentDB.getDailyPaymentTotal(
            customer.userId
        );

        if (dailyTotal + Number(amount) > dailyLimit) {
            throw createFraudError(
                `Daily payment limit exceeded. Your limit is ${dailyLimit} EGP`
            );
        }
    };


    // Check Payment Velocity
    const checkVelocity = async (customer) => {

        const paymentCount = await paymentDB.getRecentPaymentCount(
            customer.userId
        );

        if (paymentCount > 5) {

            const blockedUntil = new Date(
                Date.now() + 10 * 60 * 1000
            );

            await customerDB.updateBlockStatus(
                customer.customerId,
                'BLOCKED',
                blockedUntil
            );

            throw createFraudError(
                'Too many payment attempts. Account blocked for 10 minutes'
            );
        }
    };


    // Check Payment
    const checkPayment = async (customerId, amount) => {

        if (!customerId) {
            throw createFraudError(
                'Customer ID is required'
            );
        }

        const customer = await customerDB.getById(customerId);

        if (!customer) {
            throw createFraudError(
                'Customer not found'
            );
        }

        await checkBlockedAccount(customer);

        checkPaymentAmount(amount);

        await checkDailyLimit(customer, amount);

        await checkVelocity(customer);

        return {
            allowed: true,
            message: 'Payment passed fraud checks'
        };
    };


    return {
        checkBlockedAccount,
        checkPaymentAmount,
        checkDailyLimit,
        checkVelocity,
        checkPayment
    };
};

module.exports = fraudCheckUseCases;
