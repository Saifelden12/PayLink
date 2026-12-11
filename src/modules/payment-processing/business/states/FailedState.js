
const PaymentState = require('./PaymentState');
const RefundedState = require('./RefundedState');

class FailedState extends PaymentState {
    getStatus() {
        return 'Failed';
    }

    refund() {
        this.payment.setState(new RefundedState(this.payment));
    }
}

module.exports = FailedState;
