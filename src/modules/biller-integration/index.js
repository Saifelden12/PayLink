const BillerAdapterFactory = require('./business/classes/BillerAdapterFactory');

const BillerIntegrationUseCases = require('./business/use-cases/BillerIntegrationUseCases');

const adapters = {
    ElectroCo: BillerAdapterFactory.create('ElectroCo'),
    AquaCo: BillerAdapterFactory.create('AquaCo'),
    TopUpNet: BillerAdapterFactory.create('TopUpNet'),
    NetCo: BillerAdapterFactory.create('NetCo')
};

let billerIntegrationUseCases = null;

const initialize = (paymentUseCases) => {

    if (!paymentUseCases) {
        throw new Error('Payment Use Cases are required');
    }

    billerIntegrationUseCases = new BillerIntegrationUseCases({
        electroCoAdapter: adapters.ElectroCo,
        aquaCoAdapter: adapters.AquaCo,
        topUpNetAdapter: adapters.TopUpNet,
        netCoAdapter: adapters.NetCo,
        paymentUseCases
    });
};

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