
class BillerAdapter {
    async inquireBill(inputData) {
        throw new Error('inquireBill() is not supported by this Biller');
    }

    async sendPayment(paymentData) {
        throw new Error('sendPayment() must be implemented by the Biller Adapter');
    }

    async handleCallback(callbackData) {
        throw new Error('handleCallback() is not supported by this Biller');
    }

    async createBatch(payments) {
        throw new Error('createBatch() is not supported by this Biller');
    }

    async processBatchResult(resultData) {
        throw new Error('processBatchResult() is not supported by this Biller');
    }
}

module.exports = BillerAdapter;
