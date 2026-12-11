
const PaymentState = require('./PaymentState');
const CompletedState = require('./CompletedState');
const FailedState = require('./FailedState');

class UnknownState extends PaymentState {
    getStatus() {
        return 'Unknown';
    }

    complete() {
        this.payment.setState(new CompletedState(this.payment));
    }

    fail() {
        this.payment.setState(new FailedState(this.payment));
    }
}

module.exports = UnknownState;
