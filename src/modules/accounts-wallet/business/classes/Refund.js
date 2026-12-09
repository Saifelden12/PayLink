
class Refund {
    constructor({
        refundId = null,
        paymentId,
        customerId,
        employeeId = null,
        amount,
        reason,
        status
    }) {
        if (!paymentId || paymentId <= 0) {
            throw new Error('Valid paymentId is required');
        }

        if (!customerId || customerId <= 0) {
            throw new Error('Valid customerId is required');
        }

        if (amount === undefined || typeof amount !== 'number' || amount <= 0) {
            throw new Error('Refund amount must be greater than zero');
        }

        if (!reason || !reason.trim()) {
            throw new Error('Refund reason is required');
        }

        if (!status || !status.trim()) {
            throw new Error('Refund status is required');
        }

        this.refundId = refundId;
        this.paymentId = paymentId;
        this.customerId = customerId;
        this.employeeId = employeeId;
        this.amount = amount;
        this.reason = reason;
        this.status = status;
    }
}

module.exports = Refund;
