
const Refund = require('../classes/Refund');

// Create Refund
const createRefund = async (refundData, refundDB, paymentDB) => {
    // 1. Check if payment exists
    const payment = await paymentDB.getById(refundData.paymentId);

    if (!payment) {
        throw new Error('Payment not found');
    }

    // 2. Check if customer owns this payment
    if (Number(payment.customerId) !== Number(refundData.customerId)) {
        throw new Error('Customer does not own this payment');
    }

    // 3. Refund must equal the full payment amount
    const refundAmount = Number(payment.amount);

    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
        throw new Error('Invalid payment amount');
    }

    if (Number(refundData.amount) !== refundAmount) {
        throw new Error('Refund amount must equal payment amount');
    }

    // 4. Create Refund with PENDING status
    const refund = new Refund({
        paymentId: refundData.paymentId,
        customerId: refundData.customerId,
        employeeId: refundData.employeeId || null,
        amount: refundAmount,
        reason: refundData.reason,
        status: 'PENDING'
    });

    // 5. Save Refund
    const createdRefund = await refundDB.create(refund);

    return createdRefund;
};

// Complete Refund
const refundComplete = async (refundId, refundDB, paymentDB, walletDB, ledgerEntryDB) => {
    // 1. Get Refund
    const refund = await refundDB.getById(refundId);

    if (!refund) {
        throw new Error('Refund not found');
    }

    // 2. Check Refund status
    if (refund.status !== 'PENDING') {
        throw new Error('Refund is not pending');
    }

    // 3. Get related Payment
    const payment = await paymentDB.getById(refund.paymentId);

    if (!payment) {
        throw new Error('Payment not found');
    }

    // 4. Check Refund amount
    if (Number(refund.amount) !== Number(payment.amount)) {
        throw new Error('Refund amount must equal payment amount');
    }

    // 5. Get Wallet using Payment walletId
    const wallet = await walletDB.getById(payment.walletId);

    if (!wallet) {
        throw new Error('Wallet not found');
    }

    // 6. Return money to Wallet
await ledgerEntryDB.create({
    walletId: wallet.walletId,
    paymentId: payment.paymentId,
    amount: Number(refund.amount),
    type: 'CREDIT',
    date: new Date()
});

    // 7. Update Refund status
    const completedRefund = await refundDB.updateStatus(
        refundId,
        'COMPLETED'
    );

    return completedRefund;
};

// Fail Refund
const refundFail = async (refundId, refundDB) => {
    // 1. Get Refund
    const refund = await refundDB.getById(refundId);

    if (!refund) {
        throw new Error('Refund not found');
    }

    // 2. Check Refund status
    if (refund.status !== 'PENDING') {
        throw new Error('Refund is not pending');
    }

    // 3. Update Refund status
    const failedRefund = await refundDB.updateStatus(
        refundId,
        'FAILED'
    );

    return failedRefund;
};

// Get Refund
const getRefund = async (refundId, refundDB) => {
    const refund = await refundDB.getById(refundId);

    if (!refund) {
        throw new Error('Refund not found');
    }

    return refund;
};

// Get Refunds By Payment
const getRefundsByPayment = async (paymentId, refundDB) => {
    return await refundDB.getByPaymentId(paymentId);
};


// Update Refund Employee
const updateRefundEmployee = async (refundId, employeeId, refundDB) => {
    // 1. Check if Refund exists
    const refund = await refundDB.getById(refundId);

    if (!refund) {
        throw new Error('Refund not found');
    }

    // 2. Validate Employee ID
    if (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0) {
        throw new Error('Invalid employeeId');
    }

    // 3. Update Employee ID
    const updatedRefund = await refundDB.updateEmployeeId(
        refundId,
        Number(employeeId)
    );

    return updatedRefund;
};



module.exports = {
    createRefund,
    refundComplete,
    refundFail,
    updateRefundEmployee,
    getRefund,
    getRefundsByPayment
};

