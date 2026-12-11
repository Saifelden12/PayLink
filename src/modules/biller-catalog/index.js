const billerUseCases = require('./business/use-cases/BillerUseCases');
const billerServiceUseCases = require('./business/use-cases/BillerServiceUseCases');
const serviceRequiredFieldUseCases = require('./business/use-cases/ServiceRequiredFieldUseCases');

const billerServiceDB = require('./database/BillerServiceDB');

module.exports = {
    biller: billerUseCases,

    billerService: {
        ...billerServiceUseCases,

        getService: (serviceId) =>
            billerServiceUseCases.getService(serviceId, billerServiceDB)
    },

    serviceRequiredField: serviceRequiredFieldUseCases
};