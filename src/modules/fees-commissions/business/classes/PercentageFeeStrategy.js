class PercentageFeeStrategy {
    calculate(amount, config) {
        return amount * Number(config.percentage) / 100;
    }
}

module.exports = PercentageFeeStrategy;