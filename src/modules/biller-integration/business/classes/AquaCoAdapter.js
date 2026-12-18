
const BillerAdapter = require('./BillerAdapter');

class AquaCoAdapter extends BillerAdapter {
    constructor(baseURL, apiKey) {
        super();

        this.baseURL = baseURL;
        this.apiKey = apiKey;
    }

    async inquireBill(accountNumber) {
        try {
            if (!accountNumber) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: null,
                    billerReference: null,
                    message: 'Account number is required',
                    errorCode: 'MISSING_ACCOUNT_NUMBER'
                };
            }

            const xmlRequest = `
                <?xml version="1.0" encoding="UTF-8"?>
                <soap:Envelope>
                    <soap:Body>
                        <GetBill>
                            <AccountNumber>${accountNumber}</AccountNumber>
                        </GetBill>
                    </soap:Body>
                </soap:Envelope>
            `;

            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'text/xml',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: xmlRequest,
                signal: AbortSignal.timeout(5000)
            });

            const responseText = await response.text();

            if (!response.ok) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: null,
                    billerReference: null,
                    message: 'AquaCo inquiry request failed',
                    errorCode: 'INQUIRY_FAILED'
                };
            }

            if (responseText.includes('<BillNotFound>')) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: null,
                    billerReference: null,
                    message: 'Water bill not found',
                    errorCode: 'BILL_NOT_FOUND'
                };
            }

            const amountMatch = responseText.match(
                /<Amount>(.*?)<\/Amount>/
            );

            const referenceMatch = responseText.match(
                /<BillReference>(.*?)<\/BillReference>/
            );

            if (!amountMatch || !referenceMatch) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: null,
                    billerReference: null,
                    message: 'Invalid AquaCo response',
                    errorCode: 'INVALID_RESPONSE'
                };
            }

            return {
                success: true,
                status: 'SUCCESS',
                paymentReference: null,
                billerReference: referenceMatch[1],
                amount: Number(amountMatch[1]),
                message: 'Water bill retrieved successfully',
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
                    message: 'AquaCo inquiry timed out',
                    errorCode: 'TIMEOUT'
                };
            }

            throw error;
        }
    }

    async sendPayment(paymentData) {
        try {
            if (!paymentData.accountNumber) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: paymentData.billerReference,
                    message: 'Account number is required',
                    errorCode: 'MISSING_ACCOUNT_NUMBER'
                };
            }

            if (paymentData.amount > paymentData.billAmount) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: paymentData.billerReference,
                    message: 'Payment amount exceeds bill amount',
                    errorCode: 'AMOUNT_EXCEEDS_BILL'
                };
            }

            const xmlRequest = `
                <?xml version="1.0" encoding="UTF-8"?>
                <soap:Envelope>
                    <soap:Body>
                        <PayBill>
                            <AccountNumber>${paymentData.accountNumber}</AccountNumber>
                            <BillReference>${paymentData.billerReference}</BillReference>
                            <PaymentAmount>${paymentData.amount}</PaymentAmount>
                            <TransactionReference>${paymentData.paymentId}</TransactionReference>
                        </PayBill>
                    </soap:Body>
                </soap:Envelope>
            `;

            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'text/xml',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: xmlRequest,
                signal: AbortSignal.timeout(5000)
            });

            const responseText = await response.text();

            if (!response.ok) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: paymentData.billerReference,
                    message: 'AquaCo payment request failed',
                    errorCode: 'PAYMENT_REQUEST_FAILED'
                };
            }

            if (responseText.includes('<ErrorCode>INSUFFICIENT_BILL</ErrorCode>')) {
                return {
                    success: false,
                    status: 'FAILED',
                    paymentReference: paymentData.paymentId,
                    billerReference: paymentData.billerReference,
                    message: 'Payment amount exceeds bill amount',
                    errorCode: 'AMOUNT_EXCEEDS_BILL'
                };
            }

            if (responseText.includes('<Status>SUCCESS</Status>')) {
                return {
                    success: true,
                    status: 'SUCCESS',
                    paymentReference: paymentData.paymentId,
                    billerReference: paymentData.billerReference,
                    message: 'Water bill payment completed',
                    errorCode: null
                };
            }

            return {
                success: false,
                status: 'FAILED',
                paymentReference: paymentData.paymentId,
                billerReference: paymentData.billerReference,
                message: 'AquaCo rejected the payment',
                errorCode: 'PAYMENT_REJECTED'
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
                    billerReference: paymentData.billerReference,
                    message: 'AquaCo payment timed out',
                    errorCode: 'TIMEOUT'
                };
            }

            throw error;
        }
    }
}

module.exports = AquaCoAdapter;
