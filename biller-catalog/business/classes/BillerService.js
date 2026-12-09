class BillerService {
    constructor({
        serviceId = null,
        billerId,
        adminId,
        name,
        minAmount,
        maxAmount,
        status = 'ACTIVE'
    }) {
        if (!billerId) {
            throw new Error('Biller ID is required');
        }

        if (!adminId) {
            throw new Error('Admin ID is required');
        }

        if (typeof name !== 'string' || !name.trim()) {
            throw new Error('Service name is required');
        }

        if (
            typeof minAmount !== 'number' ||
            !Number.isFinite(minAmount) ||
            minAmount < 0
        ) {
            throw new Error('Invalid minimum amount');
        }

        if (
            typeof maxAmount !== 'number' ||
            !Number.isFinite(maxAmount) ||
            maxAmount <= 0
        ) {
            throw new Error('Invalid maximum amount');
        }

        if (minAmount > maxAmount) {
            throw new Error(
                'Minimum amount cannot exceed maximum amount'
            );
        }

        if (!['ACTIVE', 'DISABLED'].includes(status)) {
            throw new Error('Invalid service status');
        }

        this.serviceId = serviceId;
        this.billerId = billerId;
        this.adminId = adminId;
        this.name = name;
        this.minAmount = minAmount;
        this.maxAmount = maxAmount;
        this.status = status;
    }
}

module.exports = BillerService;