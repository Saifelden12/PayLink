const FeeConfiguration = require('../classes/FeeConfiguration');
const billerCatalog = require('../../../biller-catalog');

async function createFeeConfiguration(feeData, feeDB) {
    const fee = new FeeConfiguration(feeData);

    await billerCatalog.billerService.getService(fee.serviceId);

    await feeDB.create(fee);
}

async function getFeeConfiguration(feeConfigId, feeDB) {
    const fee = await feeDB.getById(feeConfigId);

    if (!fee) {
        throw new Error('Fee configuration not found');
    }

    return fee;
}

async function updateFeeConfiguration(feeConfigId, feeData, feeDB) {
    const existingFee = await getFeeConfiguration(feeConfigId, feeDB);

    const fee = new FeeConfiguration({
        ...existingFee,
        ...feeData,
        feeConfigId
    });

    await billerCatalog.billerService.getService(fee.serviceId);

    await feeDB.update(fee);
}

async function calculateFee(serviceId, amount, feeDB) {
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Invalid payment amount');
    }

    const configurations = await feeDB.getActiveByServiceId(serviceId);

    const matchingFees = configurations.filter(config =>
        (config.minAmount == null || amount >= config.minAmount) &&
        (config.maxAmount == null || amount < config.maxAmount)
    );

    if (matchingFees.length === 0) {
        throw new Error('No applicable fee configuration found');
    }

    const promotions = matchingFees.filter(
        config => config.feeType === 'PROMOTION'
    );

    const applicableFees = promotions.length > 0
        ? promotions
        : matchingFees;

    if (applicableFees.length > 1) {
        throw new Error('Multiple applicable fee configurations');
    }

    const config = applicableFees[0];

    let fee = 0;

    switch (config.feeType) {
        case 'FIXED':
            fee = Number(config.fixedAmount);
            break;

        case 'PERCENTAGE':
            fee = amount * Number(config.percentage) / 100;
            break;

        case 'MIXED':
        case 'TIERED':
            fee = Number(config.fixedAmount) +
                amount * Number(config.percentage) / 100;
            break;

        case 'PROMOTION':
            fee = Number(config.fixedAmount) +
                amount * Number(config.percentage) / 100;

            fee -= fee * Number(config.discountPercentage) / 100;
            break;

        default:
            throw new Error('Invalid fee type');
    }

    if (config.minFee != null) {
        fee = Math.max(fee, Number(config.minFee));
    }

    if (config.maxFee != null) {
        fee = Math.min(fee, Number(config.maxFee));
    }

    return Number(fee.toFixed(2));
}

module.exports = {
    createFeeConfiguration,
    getFeeConfiguration,
    updateFeeConfiguration,
    calculateFee
};