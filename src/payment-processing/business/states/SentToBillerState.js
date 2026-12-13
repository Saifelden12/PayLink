
const PaymentState = require('./PaymentState');
const CompletedState = require('./CompletedState');
const FailedState = require('./FailedState');
const UnknownState = require('./UnknownState');

class SentToBillerState extends PaymentState {
    getStatus() {
        return 'SentToBiller';
    }

    complete() {
        this.payment.setState(new CompletedState(this.payment));
    }

    fail() {
        this.payment.setState(new FailedState(this.payment));
    }

    markUnknown() {
        this.payment.setState(new UnknownState(this.payment));
    }
}

module.exports = SentToBillerState;
