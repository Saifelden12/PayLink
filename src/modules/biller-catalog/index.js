const billerUseCases = require('./business/use-cases/BillerUseCases');
const billerServiceUseCases = require('./business/use-cases/BillerServiceUseCases');
const serviceRequiredFieldUseCases = require('./business/use-cases/ServiceRequiredFieldUseCases');

module.exports = {
    biller: billerUseCases,
    billerService: billerServiceUseCases,
    serviceRequiredField: serviceRequiredFieldUseCases
};