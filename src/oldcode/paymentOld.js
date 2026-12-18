
class Payment {
    constructor({
        paymentId = null,
        customerId,
        walletId,
        payerUserId,
        serviceId = null,
        agentId = null,
        fee,
        type,
        idempotencyKey,
        billerReference = null,
        amount,
        totalAmount,
        status = 'PENDING',
        date = new Date()
    }) {
        if (!customerId) {
            throw new Error('Customer ID is required');
        }

        if (!walletId) {
            throw new Error('Wallet ID is required');
        }

        if (!payerUserId) {
            throw new Error('Payer User ID is required');
        }

        if (serviceId !== null && !serviceId) {
            throw new Error('Invalid Service ID');
        }

        if (agentId !== null && !agentId) {
            throw new Error('Invalid Agent ID');
        }

        if (typeof fee !== 'number' || !Number.isFinite(fee) || fee < 0) {
            throw new Error('Invalid payment fee');
        }

        if (typeof type !== 'string' || !type.trim()) {
            throw new Error('Payment type is required');
        }

        if (typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
            throw new Error('Idempotency key is required');
        }

        if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
            throw new Error('Invalid payment amount');
        }

        if (
            typeof totalAmount !== 'number' ||
            !Number.isFinite(totalAmount) ||
            totalAmount <= 0
        ) {
            throw new Error('Invalid total amount');
        }

        if (totalAmount !== amount + fee) {
            throw new Error('Total amount must equal amount plus fee');
        }

        if (typeof status !== 'string' || !status.trim()) {
            throw new Error('Payment status is required');
        }

        if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
            throw new Error('Invalid payment date');
        }

        this.paymentId = paymentId;
        this.customerId = customerId;
        this.walletId = walletId;
        this.payerUserId = payerUserId;
        this.serviceId = serviceId;
        this.agentId = agentId;
        this.fee = fee;
        this.type = type;
        this.idempotencyKey = idempotencyKey;
        this.billerReference = billerReference;
        this.amount = amount;
        this.totalAmount = totalAmount;
        this.status = status;
        this.date = date;
    }
}

module.exports = Payment;
