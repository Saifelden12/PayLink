class FeeConfiguration {
    constructor({
        feeConfigId = null,
        serviceId,
        feeType,
        fixedAmount = 0,
        percentage = 0,
        minFee = null,
        maxFee = null,
        minAmount = null,
        maxAmount = null,
        discountPercentage = null,
        commissionPercentage = 0,
        isActive = true,
        effectiveFrom = new Date(),
        effectiveTo = null
    }) {
        if (!serviceId) {
            throw new Error('Service ID is required');
        }

        if (!['FIXED', 'PERCENTAGE', 'MIXED', 'TIERED', 'PROMOTION'].includes(feeType)) {
            throw new Error('Invalid fee type');
        }

        if (fixedAmount < 0) {
            throw new Error('Fixed amount cannot be negative');
        }

        if (percentage < 0 || percentage > 100) {
            throw new Error('Invalid percentage');
        }

        if (minFee !== null && minFee < 0) {
            throw new Error('Invalid minimum fee');
        }

        if (maxFee !== null && maxFee < (minFee ?? 0)) {
            throw new Error('Invalid maximum fee');
        }

        if (minAmount !== null && minAmount < 0) {
            throw new Error('Invalid minimum amount');
        }

        if (maxAmount !== null && maxAmount <= (minAmount ?? 0)) {
            throw new Error('Invalid maximum amount');
        }

        if (discountPercentage !== null &&
            (discountPercentage < 0 || discountPercentage > 100)) {
            throw new Error('Invalid discount percentage');
        }

        if (commissionPercentage < 0 || commissionPercentage > 100) {
            throw new Error('Invalid commission percentage');
        }

        if (effectiveTo && new Date(effectiveTo) <= new Date(effectiveFrom)) {
            throw new Error('Invalid effective dates');
        }

        this.feeConfigId = feeConfigId;
        this.serviceId = serviceId;
        this.feeType = feeType;
        this.fixedAmount = fixedAmount;
        this.percentage = percentage;
        this.minFee = minFee;
        this.maxFee = maxFee;
        this.minAmount = minAmount;
        this.maxAmount = maxAmount;
        this.discountPercentage = discountPercentage;
        this.commissionPercentage = commissionPercentage;
        this.isActive = isActive;
        this.effectiveFrom = effectiveFrom;
        this.effectiveTo = effectiveTo;
    }
}

module.exports = FeeConfiguration;