
const PaymentState = require('./PaymentState');
const FundsHeldState = require('./FundsHeldState');
const RejectedState = require('./RejectedState');

class InitiatedState extends PaymentState {
    getStatus() {
        return 'Initiated';
    }

    holdFunds() {
        this.payment.setState(new FundsHeldState(this.payment));
    }

    reject() {
        this.payment.setState(new RejectedState(this.payment));
    }
}

module.exports = InitiatedState;
