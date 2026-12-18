const FeeConfiguration = require('../classes/FeeConfiguration');

const billerCatalog = require('../../../biller-catalog');

const FixedFeeStrategy = require('../classes/FixedFeeStrategy');
const PercentageFeeStrategy = require('../classes/PercentageFeeStrategy');
const MixedFeeStrategy = require('../classes/MixedFeeStrategy');
const TieredFeeStrategy = require('../classes/TieredFeeStrategy');
const PromotionFeeStrategy = require('../classes/PromotionFeeStrategy');


const strategies = {
    FIXED: new FixedFeeStrategy(),
    PERCENTAGE: new PercentageFeeStrategy(),
    MIXED: new MixedFeeStrategy(),
    TIERED: new TieredFeeStrategy(),
    PROMOTION: new PromotionFeeStrategy()
};


// Create Fee Configuration
async function createFeeConfiguration(feeData, feeDB) {

    const fee = new FeeConfiguration(feeData);

    await billerCatalog.billerService.getService(fee.serviceId);

    await feeDB.create(fee);
}


// Get Fee Configuration
async function getFeeConfiguration(feeConfigId, feeDB) {

    const fee = await feeDB.getById(feeConfigId);

    if (!fee) {
        throw new Error('Fee configuration not found');
    }

    return fee;
}


// Update Fee Configuration
async function updateFeeConfiguration(feeConfigId, feeData, feeDB) {

    const existingFee = await getFeeConfiguration(
        feeConfigId,
        feeDB
    );

    const fee = new FeeConfiguration({
        ...existingFee,
        ...feeData,
        feeConfigId
    });

    await billerCatalog.billerService.getService(fee.serviceId);

    await feeDB.update(fee);
}


// Get Applicable Fee Configuration
async function getApplicableFeeConfiguration(serviceId, amount, feeDB) {

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Invalid payment amount');
    }

    const configurations = await feeDB.getActiveByServiceId(
        serviceId
    );

    const matchingFees = configurations.filter(config =>
        (config.minAmount == null || amount >= config.minAmount) &&
        (config.maxAmount == null || amount < config.maxAmount)
    );

    if (matchingFees.length === 0) {
        throw new Error('No applicable fee configuration found');
    }

    // Check Available Promotions
    const promotions = matchingFees.filter(
        config => config.feeType === 'PROMOTION'
    );

    // Promotions Have Priority
    const applicableFees = promotions.length > 0
        ? promotions
        : matchingFees;

    if (applicableFees.length > 1) {
        throw new Error('Multiple applicable fee configurations');
    }

    return applicableFees[0];
}


// Calculate Fee
async function calculateFee(serviceId, amount, feeDB) {

    const config = await getApplicableFeeConfiguration(
        serviceId,
        amount,
        feeDB
    );

    // Select Fee Strategy
    const strategy = strategies[config.feeType];

    if (!strategy) {
        throw new Error('Invalid fee type');
    }

    // Calculate Fee Using Strategy
    let fee = strategy.calculate(amount, config);

    // Apply Minimum Fee
    if (config.minFee != null) {
        fee = Math.max(fee, Number(config.minFee));
    }

    // Apply Maximum Fee
    if (config.maxFee != null) {
        fee = Math.min(fee, Number(config.maxFee));
    }

    return Number(fee.toFixed(2));
}


// Get Commission Percentage
async function getCommissionPercentage(serviceId, amount, feeDB) {

    const config = await getApplicableFeeConfiguration(
        serviceId,
        amount,
        feeDB
    );

    return Number(config.commissionPercentage);
}


module.exports = {
    createFeeConfiguration,
    getFeeConfiguration,
    updateFeeConfiguration,
    calculateFee,
    getCommissionPercentage
};