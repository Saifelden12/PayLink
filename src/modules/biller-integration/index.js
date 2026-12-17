
const BillerAdapterFactory = require('./business/classes/BillerAdapterFactory');

const BillerIntegrationUseCases = require('./business/use-cases/BillerIntegrationUseCases');
const ReconciliationUseCases = require('./business/use-cases/ReconciliationUseCases');

// Database
const reconciliationDB = require('./database/ReconciliationDB');
const reconciliationItemDB = require('./database/ReconciliationItemDB');


// Adapters
const adapters = {
    ElectroCo: BillerAdapterFactory.create('ElectroCo'),
    AquaCo: BillerAdapterFactory.create('AquaCo'),
    TopUpNet: BillerAdapterFactory.create('TopUpNet'),
    NetCo: BillerAdapterFactory.create('NetCo')
};


// Use Cases Instances
let billerIntegrationUseCases = null;
let reconciliationUseCases = null;


// Initialize
const initialize = (paymentUseCases) => {

    if (!paymentUseCases) {
        throw new Error('Payment Use Cases are required');
    }

    // Initialize Biller Integration
    billerIntegrationUseCases = new BillerIntegrationUseCases({
        electroCoAdapter: adapters.ElectroCo,
        aquaCoAdapter: adapters.AquaCo,
        topUpNetAdapter: adapters.TopUpNet,
        netCoAdapter: adapters.NetCo,
        paymentUseCases
    });

    // Inject Biller Integration Service into Payment Processing
    paymentUseCases.initializeBillerIntegration({
        sendPayment: (paymentId, paymentData) =>
            billerIntegrationUseCases.sendPayment(
                paymentId,
                paymentData
            )
    });

    // Initialize Reconciliation
    reconciliationUseCases = ReconciliationUseCases(
        reconciliationDB,
        reconciliationItemDB,
        paymentUseCases
    );
};


// Get Biller Integration Use Cases
const getUseCases = () => {

    if (!billerIntegrationUseCases) {
        throw new Error('Biller Integration is not initialized');
    }

    return billerIntegrationUseCases;
};


// Get Reconciliation Use Cases
const getReconciliationUseCases = () => {

    if (!reconciliationUseCases) {
        throw new Error('Reconciliation is not initialized');
    }

    return reconciliationUseCases;
};


module.exports = {

    initialize,

    // Biller Integration
    inquireBill: (billerName, inputData) =>
        getUseCases().inquireBill(billerName, inputData),

    sendPayment: (paymentId, paymentData) =>
        getUseCases().sendPayment(paymentId, paymentData),

    retryPayment: (paymentId, paymentData, attemptNumber) =>
        getUseCases().retryPayment(paymentId, paymentData, attemptNumber),

    handleCallback: (billerName, callbackData) =>
        getUseCases().handleCallback(billerName, callbackData),

    createBatchFile: (payments) =>
        getUseCases().createBatchFile(payments),

    processBatchResult: (resultData) =>
        getUseCases().processBatchResult(resultData),


    // Reconciliation
    createReconciliation: (billerId, date, settlementData) =>
        getReconciliationUseCases().createReconciliation(
            billerId,
            date,
            settlementData
        ),

    getReconciliationReport: (reconciliationId) =>
        getReconciliationUseCases().getReconciliationReport(
            reconciliationId
        ),

    getReconciliation: (reconciliationId) =>
        getReconciliationUseCases().getReconciliation(
            reconciliationId
        ),

    getAllReconciliations: () =>
        getReconciliationUseCases().getAllReconciliations(),

    getReconciliationsByBiller: (billerId) =>
        getReconciliationUseCases().getReconciliationsByBiller(billerId)

};
