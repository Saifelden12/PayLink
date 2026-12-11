class FixedFeeStrategy {
    calculate(amount, config) {
        return Number(config.fixedAmount);
    }
}

module.exports = FixedFeeStrategy;