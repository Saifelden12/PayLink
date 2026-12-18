
class BillerIntegrationUseCases {
    constructor({
        adapters,
        paymentUseCases
    }) {
        this.adapters = adapters;

        this.paymentUseCases = paymentUseCases;

        // Prevent duplicate callbacks for the same payment
        this.processingCallbacks = new Set();

        if (!paymentUseCases) {
            throw new Error('Payment Use Cases are required');
        }

        if (!adapters || Object.keys(adapters).length === 0) {
            throw new Error('Biller Adapters are required');
        }

        for (const [name, adapter] of Object.entries(adapters)) {
            if (!adapter) {
                throw new Error(`${name} Adapter is required`);
            }
        }
    }


    // Get Adapter By Biller Name
    getAdapterByBillerName(billerName) {
        const adapter = this.adapters[billerName];

        if (!adapter) {
            throw new Error(`No adapter found for biller: ${billerName}`);
        }

        return adapter;
    }

    // Get Payment With Biller
    async getPaymentBiller(paymentId) {
        console.log(`[BILLER INTEGRATION] Getting payment ${paymentId}`);

        if (!paymentId) {
            throw new Error('Payment ID is required');
        }

        const payment =
            await this.paymentUseCases.getPaymentWithBiller(paymentId);

        if (!payment) {
            throw new Error('Payment not found');
        }

        if (payment.type !== 'BILL_PAYMENT') {
            throw new Error('Only bill payments are supported');
        }

        if (!payment.billerName) {
            throw new Error('Biller name not found for this payment');
        }

        console.log('[BILLER INTEGRATION] Payment found:', {
            paymentId: payment.paymentId,
            billerName: payment.billerName,
            status: payment.status
        });

        return payment;
    }

    // Inquire Bill
    async inquireBill(billerName, inquiryData) {
        console.log(`[BILLER INTEGRATION] Inquiring bill from ${billerName}`);

        const adapter = this.getAdapterByBillerName(billerName);

        return await adapter.inquireBill(inquiryData);
    }

    // Send Payment
    async sendPayment(paymentId, paymentData) {
        console.log('========== BILLER PAYMENT STARTED ==========');
        console.log('[BILLER INTEGRATION] Payment ID:', paymentId);

        // 1. Get payment and biller information
        const payment = await this.getPaymentBiller(paymentId);

        console.log('[BILLER INTEGRATION] Current payment status:', payment.status);

        // 2. Validate payment status
        if (payment.status !== 'FundsHeld') {
            throw new Error(
                `Payment must be FundsHeld before sending. Current status: ${payment.status}`
            );
        }

        // 3. Get correct adapter
        const adapter = this.getAdapterByBillerName(payment.billerName);

        console.log('[BILLER INTEGRATION] Adapter selected:', payment.billerName);

        // 4. Move payment to SentToBiller before calling adapter
        await this.paymentUseCases.transitionPayment(
            payment.paymentId,
            'sendToBiller'
        );

        console.log('[BILLER INTEGRATION] Payment moved to SentToBiller');

        // 5. Send payment to biller
        let result;

        try {
            result = await adapter.sendPayment({
                ...paymentData,
                paymentId: payment.paymentId
            });

            console.log('[BILLER INTEGRATION] Adapter result:', result);

        } catch (error) {
            console.error('[BILLER INTEGRATION] Adapter error:', error.message);

            // An unexpected communication error means the result is unknown.
            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'markUnknown'
            );

            return {
                success: false,
                status: 'UNKNOWN',
                paymentReference: payment.paymentId,
                billerReference: null,
                message: 'Biller response is unknown',
                errorCode: 'COMMUNICATION_ERROR'
            };
        }

        // 6. Handle successful payment
        if (result.status === 'SUCCESS') {
            console.log('[BILLER INTEGRATION] Payment confirmed SUCCESS');

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'complete'
            );

            console.log('[BILLER INTEGRATION] Payment completed');

            return result;
        }

        // 7. Handle failed payment
        if (result.status === 'FAILED') {
            console.log('[BILLER INTEGRATION] Payment rejected by biller');

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'fail',
                result.message || result.errorCode
            );

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'refund'
            );

            console.log('[BILLER INTEGRATION] Payment refunded');

            return result;
        }

        // 8. Handle unknown payment result (timeout)
        if (result.status === 'UNKNOWN') {
            console.log('[BILLER INTEGRATION] Payment result UNKNOWN');

            await this.paymentUseCases.transitionPayment(
                payment.paymentId,
                'markUnknown'
            );

            console.log(
                '[BILLER INTEGRATION] Payment marked as UNKNOWN. Funds remain held.'
            );

            return result;
        }

        // 9. Handle unexpected adapter response
        console.error(
            '[BILLER INTEGRATION] Unexpected adapter status:',
            result.status
        );

        await this.paymentUseCases.transitionPayment(
            payment.paymentId,
            'markUnknown'
        );

        return {
            success: false,
            status: 'UNKNOWN',
            paymentReference: payment.paymentId,
            billerReference: null,
            message: 'Unexpected response from biller',
            errorCode: 'UNEXPECTED_BILLER_RESPONSE'
        };
    }

    // Retry Payment
    async retryPayment(paymentId, paymentData) {
        const payment = await this.getPaymentBiller(paymentId);

        if (payment.status !== 'Unknown') {
            throw new Error('Only Unknown payments can be retried');
        }

        const adapter = this.getAdapterByBillerName(payment.billerName);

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

    // Handle Biller Callback
    async handleCallback(paymentId, callbackData) {

        // Ignore duplicate callback while the payment is being processed
        if (this.processingCallbacks.has(paymentId)) {
            console.log(
                `[BILLER INTEGRATION] Duplicate callback ignored for payment ${paymentId}`
            );

            return {
                success: true,
                ignored: true,
                paymentId,
                message: 'Duplicate callback ignored'
            };
        }

        // Lock this payment
        this.processingCallbacks.add(paymentId);

        try {
            const payment = await this.getPaymentBiller(paymentId);

            // Ignore callback if payment is already completed
            if (payment.status === 'Completed') {
                console.log(
                    `[BILLER INTEGRATION] Callback ignored. Payment ${paymentId} is already completed`
                );

                return {
                    success: true,
                    ignored: true,
                    paymentId: payment.paymentId,
                    status: payment.status,
                    message: 'Payment already completed'
                };
            }

            // Accept callbacks only for payments sent to the biller
            if (
                payment.status !== 'SentToBiller' &&
                payment.status !== 'Unknown'
            ) {
                throw new Error(
                    `Callback cannot be processed for payment status: ${payment.status}`
                );
            }

            if (!callbackData || !callbackData.status) {
                throw new Error('Invalid callback data');
            }

            if (callbackData.status === 'SUCCESS') {

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'complete'
                );

                console.log(
                    `[BILLER INTEGRATION] Payment ${paymentId} completed successfully`
                );

            } else if (callbackData.status === 'FAILED') {

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'fail'
                );

                await this.paymentUseCases.transitionPayment(
                    payment.paymentId,
                    'refund'
                );

                console.log(
                    `[BILLER INTEGRATION] Payment ${paymentId} failed and refunded`
                );

            } else {
                throw new Error('Invalid callback status');
            }

            return {
                success: true,
                ignored: false,
                paymentId: payment.paymentId,
                status: callbackData.status
            };

        } finally {
            // Always release the lock
            this.processingCallbacks.delete(paymentId);
        }
    }

    // Create Batch File
    async createBatchFile(billerName, payments) {
        const adapter = this.getAdapterByBillerName(billerName);

        if (typeof adapter.createBatchFile !== 'function') {
            throw new Error(
                `Batch file creation is not supported by ${billerName}`
            );
        }

        return await adapter.createBatchFile(payments);
    }

    // Process Batch Result
    async processBatchResult(billerName, batchResult) {
        const adapter = this.getAdapterByBillerName(billerName);

        if (typeof adapter.processBatchResult !== 'function') {
            throw new Error(
                `Batch result processing is not supported by ${billerName}`
            );
        }

        return await adapter.processBatchResult(batchResult);
    }
}

module.exports = BillerIntegrationUseCases;
