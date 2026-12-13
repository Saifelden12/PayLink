
class Reconciliation {
    constructor({
        reconciliationId = null,
        billerId,
        date,
        status
    }) {
        if (!billerId || billerId <= 0) {
            throw new Error('Valid billerId is required');
        }

        if (!date) {
            throw new Error('Reconciliation date is required');
        }

        if (!status || !['PROCESSING', 'COMPLETED', 'FAILED'].includes(status)) {
            throw new Error('Valid reconciliation status is required');
        }

        this.reconciliationId = reconciliationId;
        this.billerId = billerId;
        this.date = date;
        this.status = status;
    }
}

module.exports = Reconciliation;
