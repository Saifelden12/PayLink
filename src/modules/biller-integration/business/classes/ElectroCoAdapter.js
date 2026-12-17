
const BillerAdapter = require('./BillerAdapter');

class ElectroCoAdapter extends BillerAdapter {
constructor(baseURL, apiKey) {
    super();

    this.baseURL = baseURL || 'http://localhost:5001/electroco';
    this.apiKey = apiKey || 'mock-key';
}

    async inquireBill(meterNumber) {
        try {
            const response = await fetch(
                `${this.baseURL}/bills/${encodeURIComponent(meterNumber)}`,
                {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    signal: AbortSignal.timeout(12000)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: null,
                    billerReference: null,
                    message: data.message || 'Bill inquiry failed',
                    errorCode: data.errorCode || 'INQUIRY_FAILED'
                };
            }

            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: null,
                billerReference: data.billReference,
                amount: Number(data.amount),
                customerName: data.customerName,
                message: 'Bill retrieved successfully',
                errorCode: null
            };

        } catch (error) {
            if (
                error.name === 'TimeoutError' ||
                error.name === 'AbortError'
            ) {
                return {
                    success: false,
                    status: 'UNKNOWN',
                    paymentReference: null,
                    billerReference: null,
                    message: 'ElectroCo inquiry timed out',
                    errorCode: 'TIMEOUT'
                };
            }

            throw error;
        }
    }

    async sendPayment(paymentData) {
        try {
            const response = await fetch(
                `${this.baseURL}/payments`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    body: JSON.stringify({
                        meterNumber: paymentData.meterNumber,
                        amount: paymentData.amount,
                        reference: paymentData.paymentId
                    }),
                    signal: AbortSignal.timeout(12000)
                }
            );

            const data = await response.json();

            if (!response.ok || data.status !== 'success') {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: data.transactionId || null,
                    message: data.message || 'ElectroCo rejected payment',
                    errorCode: data.errorCode || 'PAYMENT_REJECTED'
                };
            }

            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: paymentData.paymentId,
                billerReference: data.transactionId,
                message: 'Payment confirmed by ElectroCo',
                errorCode: null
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
                    message: 'ElectroCo payment timed out',
                    errorCode: 'TIMEOUT'
                };
            }

            throw error;
        }
    }
}

module.exports = ElectroCoAdapter;
