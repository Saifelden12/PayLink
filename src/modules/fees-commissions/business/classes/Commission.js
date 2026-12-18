class Commission {
    constructor({
        commissionId = null,
        paymentId,
        agentId,
        amount
    }) {
        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        if (!agentId) {
            throw new Error('Agent ID is required');
        }

        if (!Number.isFinite(amount) || amount < 0) {
            throw new Error('Invalid commission amount');
        }

        this.commissionId = commissionId;
        this.paymentId = paymentId;
        this.agentId = agentId;
        this.amount = amount;
    }
}

module.exports = Commission;