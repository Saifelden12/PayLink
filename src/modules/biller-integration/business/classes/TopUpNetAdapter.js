
const BillerAdapter = require('./BillerAdapter');

class TopUpNetAdapter extends BillerAdapter {
    constructor(baseURL, apiKey, callbackURL) {
        super();

        this.baseURL = baseURL;
        this.apiKey = apiKey;
        this.callbackURL = callbackURL;
    }

    async sendPayment(paymentData) {
        try {
            const response = await fetch(
                `${this.baseURL}/topups`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    body: JSON.stringify({
                        phoneNumber: paymentData.phoneNumber,
                        amount: paymentData.amount,
                        reference: paymentData.paymentId,
                        callbackUrl: this.callbackURL
                    }),
                    signal: AbortSignal.timeout(5000)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: data.transactionId || null,
                    message: data.message || 'TopUpNet rejected the request',
                    errorCode: data.errorCode || 'REQUEST_REJECTED'
                };
            }

            if (data.status === 'accepted') {
                return {
                    success: true,
                    status: 'PENDING',
                    paymentReference: paymentData.paymentId,
                    billerReference: data.transactionId,
                    message: 'Top-up accepted, waiting for callback',
                    errorCode: null
                };
            }

            return {
                success: false,
                status: 'FAILED',
                paymentReference: paymentData.paymentId,
                billerReference: data.transactionId || null,
                message: data.message || 'Invalid TopUpNet response',
                errorCode: 'INVALID_RESPONSE'
            };

        } catch (error) {
            if (
                error.name === 'TimeoutError' ||
                error.name === 'AbortError'
            ) {
                return {
                    success: false,
                    status: 'UNKNOWN',
                    paymentReference: paymentData.paymentId,
                    billerReference: null,
                    message: 'TopUpNet request timed out',
                    errorCode: 'TIMEOUT'
                };
            }

            throw error;
        }
    }

    async handleCallback(callbackData) {
        const {
            reference,
            status,
            transactionId
        } = callbackData;

        if (!reference || !status) {
            return {
                success: false,
                status: 'FAILED',
                paymentReference: reference || null,
                billerReference: transactionId || null,
                message: 'Invalid callback data',
                errorCode: 'INVALID_CALLBACK'
            };
        }

        if (status === 'success') {
            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: reference,
                billerReference: transactionId || null,
                message: 'Top-up completed successfully',
                errorCode: null
            };
        }

        if (status === 'failed') {
            return {
                success: false,
                status: 'FAILED',
                paymentReference: reference,
                billerReference: transactionId || null,
                message: 'Top-up failed',
                errorCode: 'TOPUP_FAILED'
            };
        }

        return {
            success: false,
            status: 'FAILED',
            paymentReference: reference,
            billerReference: transactionId || null,
            message: 'Unsupported callback status',
            errorCode: 'INVALID_CALLBACK_STATUS'
        };
    }
}

module.exports = TopUpNetAdapter;
