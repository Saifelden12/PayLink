
class BillerIntegrationUseCases {

    constructor({
        electroCoAdapter,
        aquaCoAdapter,
        topUpNetAdapter,
        netCoAdapter,
        paymentUseCases
    }) {
        this.adapters = {
            'ElectroCo': electroCoAdapter,
            'AquaCo': aquaCoAdapter,
            'TopUpNet': topUpNetAdapter,
            'NetCo': netCoAdapter
        };

        this.paymentUseCases = paymentUseCases;

        if (!paymentUseCases) {
            throw new Error('Payment Use Cases are required');
        }

        for (const [name, adapter] of Object.entries(this.adapters)) {
            if (!adapter) {
                throw new Error(`${name} Adapter is required`);
            }
        }
    }


    // Get Adapter By Biller Name
    getAdapterByBillerName(billerName) {
        const adapter = this.adapters[billerName];

        if (!adapter) {
            throw new Error(`Unsupported Biller: ${billerName}`);
        }

        return adapter;
    }


    // Get Payment With Biller Information
    async getPaymentBiller(paymentId) {
        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        const payment =
            await this.paymentUseCases.getPaymentWithBiller(paymentId);

        if (payment.type !== 'BILL_PAYMENT') {
            throw new Error(
                'Only BILL_PAYMENT transactions can be sent to billers'
            );
        }

        if (!payment.billerName) {
            throw new Error('Biller information not found');
        }

        return payment;
    }


    // 1. Inquire Bill
async inquireBill(billerName, inputData) {
    const adapter = this.getAdapterByBillerName(billerName);

    if (billerName === 'ElectroCo') {
        return await adapter.inquireBill(inputData.meterNumber);
    }

    return await adapter.inquireBill(inputData);
}


    // 2. Send Payment
    async sendPayment(paymentId, paymentData) {

        const payment = await this.getPaymentBiller(paymentId);

        if (payment.status !== 'FundsHeld') {
            throw new Error('Payment must have held funds before sending');
        }

        const adapter = this.getAdapterByBillerName(
            payment.billerName
        );

        // Move Payment To SentToBiller
        await this.paymentUseCases.transitionPayment(
            payment.paymentId,
            'sendToBiller'
        );

        // Send Payment To External Biller
        const result = await adapter.sendPayment({
            ...paymentData,
            paymentId: payment.paymentId
        });

        // Handle Response
        if (result.status === 'SUCCESS') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'complete'
            );

        } else if (result.status === 'FAILED') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'fail'
            );

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'refund'
            );

        } else if (result.status === 'UNKNOWN') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'markUnknown'
            );
        }

        // PENDING: Wait For Callback
        // READY: Used For Batch Processing

        return result;
    }


    // 3. Retry Unknown Payment
    async retryPayment(paymentId, paymentData, attemptNumber) {

        const payment = await this.getPaymentBiller(paymentId);

        if (payment.status !== 'Unknown') {
            throw new Error('Only Unknown payments can be retried');
        }

        if (
            !Number.isInteger(attemptNumber) ||
            attemptNumber < 1 ||
            attemptNumber > 3
        ) {
            throw new Error('Retry attempt must be between 1 and 3');
        }

        const adapter = this.getAdapterByBillerName(
            payment.billerName
        );

        const result = await adapter.sendPayment({
            ...paymentData,
            paymentId: payment.paymentId
        });

        if (result.status === 'SUCCESS') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'complete'
            );

        } else if (result.status === 'FAILED') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'fail'
            );

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'refund'
            );
        }

        return result;
    }


    // 4. Handle Biller Callback
    async handleCallback(billerName, callbackData) {

        const adapter = this.getAdapterByBillerName(billerName);

        if (!callbackData || !callbackData.reference) {
            throw new Error('Callback payment reference is required');
        }

        const result = await adapter.handleCallback(callbackData);

        const payment = await this.getPaymentBiller(
            callbackData.reference
        );

        if (payment.billerName !== billerName) {
            throw new Error('Callback biller does not match payment biller');
        }

        if (
            payment.status !== 'SentToBiller' &&
            payment.status !== 'Unknown'
        ) {
            throw new Error('Payment cannot receive callback in its current state');
        }

        if (result.status === 'SUCCESS') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'complete'
            );

        } else if (result.status === 'FAILED') {

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'fail'
            );

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'refund'
            );
        }

        return result;
    }


    // 5. Create NetCo Batch File
    async createBatchFile(payments) {

        const adapter = this.getAdapterByBillerName('NetCo');

        if (!Array.isArray(payments) || payments.length === 0) {
            throw new Error('Payments list is required');
        }

        return await adapter.createBatch(payments);
    }


    // 6. Process NetCo Batch Results
    async processBatchResult(resultData) {

        const adapter = this.getAdapterByBillerName('NetCo');

        const results = await adapter.processBatchResult(resultData);

        for (const result of results) {

            if (!result.paymentReference) {
                continue;
            }

            const payment = await this.getPaymentBiller(
                result.paymentReference
            );

            if (payment.billerName !== 'NetCo') {
                throw new Error('Payment does not belong to NetCo');
            }

            if (
                payment.status !== 'SentToBiller' &&
                payment.status !== 'Unknown'
            ) {
                continue;
            }

            if (result.status === 'SUCCESS') {

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'complete'
                );

            } else if (result.status === 'FAILED') {

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'fail'
                );

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'refund'
                );
            }
        }

        return results;
    }
}

module.exports = BillerIntegrationUseCases;
