const PaymentState = require('./PaymentState');
const FundsHeldState = require('./FundsHeldState');
const RejectedState = require('./RejectedState');
const CompletedState = require('./CompletedState');

class InitiatedState extends PaymentState {
    getStatus() {
        return 'Initiated';
    }

    holdFunds() {
        if (this.payment.type !== 'BILL_PAYMENT') {
            throw new Error('Only BILL_PAYMENT can hold funds');
        }

        this.payment.setState(new FundsHeldState(this.payment));
    }

    complete() {
        if (this.payment.type !== 'TOP_UP') {
            throw new Error('Only TOP_UP can complete from Initiated');
        }

        this.payment.setState(new CompletedState(this.payment));
    }

    reject() {
        this.payment.setState(new RejectedState(this.payment));
    }
}

module.exports = InitiatedState;