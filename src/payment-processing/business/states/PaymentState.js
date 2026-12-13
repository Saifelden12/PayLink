
class PaymentState {
    constructor(payment) {
        this.payment = payment;
    }

    getStatus() {
        throw new Error('getStatus() must be implemented');
    }

    holdFunds() {
        throw new Error(
            `Cannot hold funds while payment is ${this.getStatus()}`
        );
    }

    reject() {
        throw new Error(
            `Cannot reject payment while payment is ${this.getStatus()}`
        );
    }

    sendToBiller() {
        throw new Error(
            `Cannot send payment to biller while payment is ${this.getStatus()}`
        );
    }

    complete() {
        throw new Error(
            `Cannot complete payment while payment is ${this.getStatus()}`
        );
    }

    fail() {
        throw new Error(
            `Cannot fail payment while payment is ${this.getStatus()}`
        );
    }

    markUnknown() {
        throw new Error(
            `Cannot mark payment as unknown while payment is ${this.getStatus()}`
        );
    }

    refund() {
        throw new Error(
            `Cannot refund payment while payment is ${this.getStatus()}`
        );
    }
}

module.exports = PaymentState;
