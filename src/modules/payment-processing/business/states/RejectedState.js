
const PaymentState = require('./PaymentState');

class RejectedState extends PaymentState {
    getStatus() {
        return 'Rejected';
    }
}

module.exports = RejectedState;
