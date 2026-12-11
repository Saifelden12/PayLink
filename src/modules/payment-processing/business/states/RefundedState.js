
const PaymentState = require('./PaymentState');

class RefundedState extends PaymentState {
    getStatus() {
        return 'Refunded';
    }
}

module.exports = RefundedState;
