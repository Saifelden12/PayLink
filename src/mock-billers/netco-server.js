const express = require('express');

const app = express();
const PORT = 5004;

const API_KEY = 'mock-key';
const BASE_PATH = '/netco';

app.use(express.text({
    type: ['text/csv', 'application/csv', '*/*'],
    limit: '10mb'
}));

// Authentication
app.use((req, res, next) => {
    if (req.path === '/health') return next();

    if (req.headers.authorization !== `Bearer ${API_KEY}`) {
        return res.status(401).json({
            status: 'failed',
            errorCode: 'UNAUTHORIZED',
            message: 'Invalid API key'
        });
    }

    next();
});

// CSV Parser
function parseCSVLine(line) {
    const columns = [];
    let current = '';
    let insideQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];

        if (char === '"') {
            if (insideQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (char === ',' && !insideQuotes) {
            columns.push(current);
            current = '';
        } else {
            current += char;
        }
    }

    columns.push(current);

    return columns;
}

// CSV Escape
function escapeCSV(value) {
    const text = String(value ?? '');

    if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
}

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        biller: 'NetCo'
    });
});

// Daily Batch Processing
app.post(`${BASE_PATH}/batch`, async (req, res) => {
    const csvContent = req.body;

    console.log('\n========== NETCO DAILY BATCH ==========');
    console.log(csvContent);

    if (typeof csvContent !== 'string' || !csvContent.trim()) {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'EMPTY_BATCH_FILE',
            message: 'CSV batch file is required'
        });
    }

    const lines = csvContent.trim().split(/\r?\n/);

    const headers = parseCSVLine(lines[0]).map(
        header => header.trim()
    );

    const referenceIndex = headers.indexOf('PaymentReference');
    const accountIndex = headers.indexOf('AccountNumber');
    const amountIndex = headers.indexOf('Amount');

    if (
        referenceIndex === -1 ||
        accountIndex === -1 ||
        amountIndex === -1
    ) {
        return res.status(400).json({
            status: 'failed',
            errorCode: 'INVALID_CSV_HEADERS',
            message: 'Invalid CSV headers'
        });
    }

    const resultRows = [
        ['PaymentReference', 'Status', 'TransactionReference']
    ];

    for (const line of lines.slice(1)) {
        if (!line.trim()) continue;

        const columns = parseCSVLine(line);

        const paymentReference = columns[referenceIndex]?.trim();
        const accountNumber = columns[accountIndex]?.trim();
        const amount = Number(columns[amountIndex]);

        if (
            !paymentReference ||
            !accountNumber ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            continue;
        }

        const status =
            accountNumber === '000000'
                ? 'FAILED'
                : 'SUCCESS';

        const transactionReference =
            status === 'SUCCESS'
                ? `NETCO-TXN-${paymentReference}`
                : '';

        resultRows.push([
            paymentReference,
            status,
            transactionReference
        ]);
    }

    await new Promise(resolve => setTimeout(resolve, 2000));

    const resultCSV = resultRows
        .map(row => row.map(escapeCSV).join(','))
        .join('\n');

    return res
        .status(200)
        .setHeader('Content-Type', 'text/csv')
        .setHeader(
            'Content-Disposition',
            'attachment; filename="netco-batch-results.csv"'
        )
        .send(resultCSV);
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`NetCo Mock Server running on port ${PORT}`);
});