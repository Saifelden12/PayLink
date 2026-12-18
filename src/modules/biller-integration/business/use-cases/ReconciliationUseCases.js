
const sql = require('mssql');

const Reconciliation = require('../classes/Reconciliation');
const ReconciliationItem = require('../classes/ReconciliationItem');

const { pool } = require('../../../../config/database');


const reconciliationUseCases = (
    reconciliationDB,
    reconciliationItemDB,
    paymentUseCases
) => {

    // Convert Amount To Cents
    const toCents = (amount) => {

        const value = Number(amount);

        if (!Number.isFinite(value) || value < 0) {
            throw new Error('Invalid settlement amount');
        }

        return Math.round(value * 100);
    };


    // Normalize Payment Status
    const normalizeStatus = (status) => {

        if (typeof status !== 'string' || !status.trim()) {
            throw new Error('Invalid payment status');
        }

        const normalized = status.trim().toUpperCase();

        if (normalized === 'SUCCESS') {
            return 'COMPLETED';
        }

        if (
            normalized === 'COMPLETED' ||
            normalized === 'FAILED'
        ) {
            return normalized;
        }

        throw new Error(`Unsupported payment status: ${status}`);
    };


    // Validate Unique References
    const validateUniqueReferences = (records, source) => {

        const references = new Set();

        for (const record of records) {

            const reference = record.billerReference;

            if (
                typeof reference !== 'string' ||
                !reference.trim()
            ) {
                throw new Error(
                    `Missing billerReference in ${source}`
                );
            }

            if (references.has(reference)) {
                throw new Error(
                    `Duplicate billerReference in ${source}: ${reference}`
                );
            }

            references.add(reference);
        }
    };


    // Create Reconciliation
    const createReconciliation = async (billerId, date, settlementData) => {

        if (!Array.isArray(settlementData)) {
            throw new Error('Settlement data must be an array');
        }

        // Create Reconciliation Record
        const reconciliation = new Reconciliation({
            billerId,
            date,
            status: 'PROCESSING'
        });

        const reconciliationId =
            await reconciliationDB.create(reconciliation);

        let transaction;
        let transactionStarted = false;

        try {

            // Get PayLink Payments
            const payments =
                await paymentUseCases.getPaymentsByBillerAndDate(
                    billerId,
                    date
                );

            // Validate Settlement References
            validateUniqueReferences(
                settlementData,
                'Settlement File'
            );

            // Validate PayLink References
            const paymentsWithReferences = payments.filter(
                payment => payment.billerReference
            );

            validateUniqueReferences(
                paymentsWithReferences,
                'PayLink Payments'
            );

            // Validate Settlement Data
            settlementData.forEach(settlement => {
                toCents(settlement.amount);
                normalizeStatus(settlement.status);
            });

            // Create Payment Map
            const paymentMap = new Map();

            paymentsWithReferences.forEach(payment => {
                paymentMap.set(
                    payment.billerReference,
                    payment
                );
            });

            const processedReferences = new Set();
            const items = [];


            // Compare Settlement Transactions
            for (const settlement of settlementData) {

                const payment = paymentMap.get(
                    settlement.billerReference
                );

                const actualAmount = Number(settlement.amount);

                if (!payment) {

                    // Exists In Biller Only
                    items.push(
                        new ReconciliationItem({
                            reconciliationId,
                            paymentId: null,
                            billerReference: settlement.billerReference,
                            expectedAmount: null,
                            actualAmount,
                            status: 'DISCREPANCY',
                            difference: null
                        })
                    );

                    continue;
                }

                processedReferences.add(
                    settlement.billerReference
                );

                const expectedAmount = Number(payment.amount);

                const amountMatched =
                    toCents(expectedAmount) ===
                    toCents(actualAmount);

                const paymentStatus =
                    normalizeStatus(payment.status);

                const settlementStatus =
                    normalizeStatus(settlement.status);

                const statusMatched =
                    paymentStatus === settlementStatus;

                const matched =
                    amountMatched && statusMatched;

                items.push(
                    new ReconciliationItem({
                        reconciliationId,
                        paymentId: payment.paymentId,
                        billerReference: settlement.billerReference,
                        expectedAmount,
                        actualAmount,
                        status: matched ? 'MATCHED' : 'DISCREPANCY',
                        difference: Number(
                            (actualAmount - expectedAmount).toFixed(2)
                        )
                    })
                );
            }


            // Find PayLink Payments Missing From Settlement
            for (const payment of payments) {

                if (!payment.billerReference) {

                    items.push(
                        new ReconciliationItem({
                            reconciliationId,
                            paymentId: payment.paymentId,
                            billerReference: null,
                            expectedAmount: Number(payment.amount),
                            actualAmount: null,
                            status: 'DISCREPANCY',
                            difference: null
                        })
                    );

                    continue;
                }

                if (
                    !processedReferences.has(
                        payment.billerReference
                    )
                ) {

                    items.push(
                        new ReconciliationItem({
                            reconciliationId,
                            paymentId: payment.paymentId,
                            billerReference: payment.billerReference,
                            expectedAmount: Number(payment.amount),
                            actualAmount: null,
                            status: 'DISCREPANCY',
                            difference: null
                        })
                    );
                }
            }


            // Start Database Transaction
            const db = await pool;

            transaction = new sql.Transaction(db);

            await transaction.begin();

            transactionStarted = true;


            // Save Reconciliation Items
            for (const item of items) {
                await reconciliationItemDB.create(
                    item,
                    transaction
                );
            }


            // Mark Reconciliation As Completed
            await reconciliationDB.updateStatus(
                reconciliationId,
                'COMPLETED',
                transaction
            );


            // Commit Transaction
            await transaction.commit();

            transactionStarted = false;


            return await getReconciliationReport(
                reconciliationId
            );

        } catch (error) {

            // Rollback Transaction
            if (transactionStarted) {
                try {
                    await transaction.rollback();
                } catch (rollbackError) {
                    error.rollbackError = rollbackError;
                }
            }

            // Mark Reconciliation As Failed
            await reconciliationDB.updateStatus(
                reconciliationId,
                'FAILED'
            );

            throw error;
        }
    };


    // Get Reconciliation Report
    const getReconciliationReport = async (reconciliationId) => {

        const reconciliation =
            await reconciliationDB.getById(reconciliationId);

        if (!reconciliation) {
            throw new Error('Reconciliation not found');
        }

        const items =
            await reconciliationItemDB.getByReconciliationId(
                reconciliationId
            );

        const matchedItems = items.filter(
            item => item.status === 'MATCHED'
        );

        const discrepancyItems = items.filter(
            item => item.status === 'DISCREPANCY'
        );

        return {
            reconciliation,
            summary: {
                totalItems: items.length,
                matchedCount: matchedItems.length,
                discrepancyCount: discrepancyItems.length
            },
            items
        };
    };


    // Get Reconciliation By ID
    const getReconciliation = async (reconciliationId) => {

        const reconciliation =
            await reconciliationDB.getById(reconciliationId);

        if (!reconciliation) {
            throw new Error('Reconciliation not found');
        }

        return reconciliation;
    };


    // Get All Reconciliations
    const getAllReconciliations = async () => {
        return await reconciliationDB.getAll();
    };


    // Get Reconciliations By Biller
    const getReconciliationsByBiller = async (billerId) => {
        return await reconciliationDB.getByBillerId(billerId);
    };


    return {
        createReconciliation,
        getReconciliationReport,
        getReconciliation,
        getAllReconciliations,
        getReconciliationsByBiller
    };
};


module.exports = reconciliationUseCases;
