
const BillerAdapter = require('./BillerAdapter');

class NetCoAdapter extends BillerAdapter {
    async createBatch(payments) {
        if (!Array.isArray(payments) || payments.length === 0) {
            throw new Error('Payments list is required');
        }

        const headers = [
            'PaymentReference',
            'AccountNumber',
            'Amount'
        ];

        const escapeCSV = value => {
            const text = String(value);

            if (/[",\n\r]/.test(text)) {
                return `"${text.replace(/"/g, '""')}"`;
            }

            return text;
        };

        const rows = payments.map(payment => {
            if (
                !payment.paymentId ||
                !payment.accountNumber ||
                !Number.isFinite(Number(payment.amount)) ||
                Number(payment.amount) <= 0
            ) {
                throw new Error('Invalid payment data');
            }

            return [
                payment.paymentId,
                payment.accountNumber,
                payment.amount
            ];
        });

        const csvContent = [
            headers,
            ...rows
        ]
            .map(row => row.map(escapeCSV).join(','))
            .join('\n');

        return {
            success: true,
            status: 'READY',
            paymentReference: null,
            billerReference: null,
            message: 'NetCo batch file created successfully',
            errorCode: null,
            fileName: `netco-batch-${Date.now()}.csv`,
            content: csvContent,
            paymentCount: payments.length
        };
    }

    async processBatchResult(resultData) {
        if (typeof resultData !== 'string' || !resultData.trim()) {
            throw new Error('Invalid NetCo result file');
        }

        const lines = resultData.trim().split(/\r?\n/);

        const headers = lines[0].split(',').map(header => header.trim());

        const referenceIndex = headers.indexOf('PaymentReference');
        const statusIndex = headers.indexOf('Status');
        const transactionIndex = headers.indexOf('TransactionReference');

        if (referenceIndex === -1 || statusIndex === -1) {
            throw new Error('Invalid NetCo CSV format');
        }

        return lines.slice(1).map(line => {
            const columns = line.split(',').map(value => value.trim());

            const paymentReference = columns[referenceIndex] || null;
            const status = columns[statusIndex];

            const billerReference =
                transactionIndex !== -1
                    ? columns[transactionIndex] || null
                    : null;

            if (
                !paymentReference ||
                !['SUCCESS', 'FAILED'].includes(status)
            ) {
                return {
                    success: false,
                    status: 'UNKNOWN',
                    paymentReference,
                    billerReference,
                    message: 'Invalid batch result row',
                    errorCode: 'INVALID_BATCH_RESULT'
                };
            }

            return {
                success: status === 'SUCCESS',
                status,
                paymentReference,
                billerReference,
                message: `NetCo payment ${status.toLowerCase()}`,
                errorCode: status === 'FAILED' ? 'PAYMENT_FAILED' : null
            };
        });
    }
}

module.exports = NetCoAdapter;
