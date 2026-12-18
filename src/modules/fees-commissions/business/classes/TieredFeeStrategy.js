class TieredFeeStrategy {
    calculate(amount, config) {
        return Number(config.fixedAmount) +
            amount * Number(config.percentage) / 100;
    }
}

module.exports = TieredFeeStrategy;