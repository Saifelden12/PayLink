
const PaymentState = require('./PaymentState');

class CompletedState extends PaymentState {
    getStatus() {
        return 'Completed';
    }
}

module.exports = CompletedState;
