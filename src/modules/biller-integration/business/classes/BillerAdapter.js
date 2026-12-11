class BillerAdapter {
    async sendPayment(paymentData) {
        throw new Error('sendPayment() must be implemented by the Biller Adapter');
    }

    async checkPaymentStatus(reference) {
        throw new Error('checkPaymentStatus() must be implemented by the Biller Adapter');
    }

    async handleCallback(callbackData) {
        throw new Error('handleCallback() must be implemented by the Biller Adapter');
    }
}

module.exports = BillerAdapter;