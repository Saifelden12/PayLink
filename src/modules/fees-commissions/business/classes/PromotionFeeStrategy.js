class PromotionFeeStrategy {
    calculate(amount, config) {
        const fee = Number(config.fixedAmount) +
            amount * Number(config.percentage) / 100;

        return fee - fee * Number(config.discountPercentage) / 100;
    }
}

module.exports = PromotionFeeStrategy;