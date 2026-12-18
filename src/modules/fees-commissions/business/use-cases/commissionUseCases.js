const Commission = require('../classes/Commission');

function calculateCommission(amount, commissionPercentage) {
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Invalid payment amount');
    }

    if (!Number.isFinite(commissionPercentage) ||
        commissionPercentage < 0 || commissionPercentage > 100) {
        throw new Error('Invalid commission percentage');
    }

    const commission = amount * commissionPercentage / 100;

    return Number(commission.toFixed(2));
}

async function createCommission(commissionData, commissionDB) {
    const existingCommission = await commissionDB.getByPaymentId(
        commissionData.paymentId
    );

    if (existingCommission) {
        throw new Error('Commission already exists for this payment');
    }

    const commission = new Commission(commissionData);

    await commissionDB.create(commission);
}

async function getCommission(commissionId, commissionDB) {
    const commission = await commissionDB.getById(commissionId);

    if (!commission) {
        throw new Error('Commission not found');
    }

    return commission;
}

async function getCommissionByPayment(paymentId, commissionDB) {
    return await commissionDB.getByPaymentId(paymentId);
}

async function getAgentCommissions(agentId, commissionDB) {
    return await commissionDB.getByAgentId(agentId);
}

module.exports = {
    calculateCommission,
    createCommission,
    getCommission,
    getCommissionByPayment,
    getAgentCommissions
};