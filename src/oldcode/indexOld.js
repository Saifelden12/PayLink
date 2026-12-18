
const BillerIntegrationUseCases = require('./business/use-cases/BillerIntegrationUseCases');

// Adapters
const ElectroCoAdapter = require('./business/classes/ElectroCoAdapter');
const AquaCoAdapter = require('./business/classes/AquaCoAdapter');
const TopUpNetAdapter = require('./business/classes/TopUpNetAdapter');
const NetCoAdapter = require('./business/classes/NetCoAdapter');

// Create Adapters
const electroCoAdapter = new ElectroCoAdapter();
const aquaCoAdapter = new AquaCoAdapter();
const topUpNetAdapter = new TopUpNetAdapter();
const netCoAdapter = new NetCoAdapter();

// Create Biller Integration Use Cases
let billerIntegrationUseCases = null;

// Initialize with Payment Processing Public Interface
const initialize = (paymentUseCases) => {
    if (!paymentUseCases) {
        throw new Error('Payment Use Cases are required');
    }

    billerIntegrationUseCases = new BillerIntegrationUseCases({
        electroCoAdapter,
        aquaCoAdapter,
        topUpNetAdapter,
        netCoAdapter,
        paymentUseCases
    });
};

// Ensure Initialization
const getUseCases = () => {
    if (!billerIntegrationUseCases) {
        throw new Error('Biller Integration is not initialized');
    }

    return billerIntegrationUseCases;
};

module.exports = {
    initialize,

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
        getUseCases().processBatchResult(resultData)
};
