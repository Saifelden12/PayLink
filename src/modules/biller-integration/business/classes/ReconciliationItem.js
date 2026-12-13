
class ReconciliationItem {
    constructor({
        itemId = null,
        reconciliationId,
        paymentId = null,
        billerReference = null,
        expectedAmount = null,
        actualAmount = null,
        status,
        difference = null
    }) {
        if (!reconciliationId || reconciliationId <= 0) {
            throw new Error('Valid reconciliationId is required');
        }

        if (paymentId !== null && paymentId <= 0) {
            throw new Error('Valid paymentId is required');
        }

        if (!status || !['MATCHED', 'DISCREPANCY'].includes(status)) {
            throw new Error('Valid reconciliation item status is required');
        }

        if (expectedAmount !== null && expectedAmount < 0) {
            throw new Error('Expected amount cannot be negative');
        }

        if (actualAmount !== null && actualAmount < 0) {
            throw new Error('Actual amount cannot be negative');
        }

        this.itemId = itemId;
        this.reconciliationId = reconciliationId;
        this.paymentId = paymentId;
        this.billerReference = billerReference;
        this.expectedAmount = expectedAmount;
        this.actualAmount = actualAmount;
        this.status = status;
        this.difference = difference;
    }
}

module.exports = ReconciliationItem;
