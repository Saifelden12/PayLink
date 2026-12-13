
const PaymentState = require('./PaymentState');
const SentToBillerState = require('./SentToBillerState');

class FundsHeldState extends PaymentState {
    getStatus() {
        return 'FundsHeld';
    }

    sendToBiller() {
        this.payment.setState(new SentToBillerState(this.payment));
    }
}

module.exports = FundsHeldState;
