const { URL } = require('node:url');

const BillerAdapter = require('./BillerAdapter');
const crypto = require('crypto');

class ElectroCoAdapter extends BillerAdapter {
    constructor(baseURL, apiKey, secretKey) {
        super();

        this.baseURL = baseURL || 'http://localhost:5001/electroco';
        this.apiKey = apiKey || 'mock-key';
        this.secretKey =
            secretKey ||
            process.env.ELECTROCO_API_SECRET ||
            'mock-secret';
    }

    // Generate HMAC-SHA256 signature
    generateSignature(method, path, body = '') {
        const payload = `${method}\n${path}\n${body}`;

        return crypto
            .createHmac('sha256', this.secretKey)
            .update(payload)
            .digest('hex');
    }

    // Generate headers for every request
    getHeaders(method, path, body = '') {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
            'X-ElectroCo-Signature': this.generateSignature(
                method,
                path,
                body
            )
        };
    }

    // Include the base URL path in the signature
    getSignaturePath(endpoint) {
        const basePath = new URL(this.baseURL).pathname
            .replace(/\/$/, '');

        return `${basePath}${endpoint}`;
    }

    async inquireBill(meterNumber) {
        try {
            const path =
                `/bills/${encodeURIComponent(meterNumber)}`;

            const signaturePath = this.getSignaturePath(path);

            const response = await fetch(
                `${this.baseURL}${path}`,
                {
                    method: 'GET',
                    headers: this.getHeaders(
                        'GET',
                        signaturePath
                    ),
                    signal: AbortSignal.timeout(1000)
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
                    errorCode: data.error_code || 'INQUIRY_FAILED'
                };
            }

            // Convert piasters to pounds
            const amountInPounds =
                Number(data.amount_in_piasters) / 100;

            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: null,
                billerReference: data.bill_reference,
                amount: amountInPounds,
                customerName: data.customer_name,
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
            const path = '/payments';

            const signaturePath = this.getSignaturePath(path);

            // Convert pounds to piasters
            const amountInPiasters = Math.round(
                Number(paymentData.amount) * 100
            );

            const requestBody = JSON.stringify({
                meter_id: paymentData.meterNumber,
                amount_in_piasters: amountInPiasters,
                reference_id: paymentData.paymentId
            });

            const response = await fetch(
                `${this.baseURL}${path}`,
                {
                    method: 'POST',
                    headers: this.getHeaders(
                        'POST',
                        signaturePath,
                        requestBody
                    ),
                    body: requestBody,
                    signal: AbortSignal.timeout(12000)
                }
            );

            const data = await response.json();

            if (
                !response.ok ||
                data.status !== 'success'
            ) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: data.transaction_id || null,
                    message:
                        data.message ||
                        'ElectroCo rejected payment',
                    errorCode:
                        data.error_code ||
                        'PAYMENT_REJECTED'
                };
            }

            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: paymentData.paymentId,
                billerReference: data.transaction_id,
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
