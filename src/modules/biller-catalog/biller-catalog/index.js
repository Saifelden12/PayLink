const billerUseCases = require('./business/use-cases/billerUseCases');
const billerServiceUseCases = require('./business/use-cases/billerServiceUseCases');
const serviceRequiredFieldUseCases = require('./business/use-cases/serviceRequiredFieldUseCases');

module.exports = {
    biller: billerUseCases,
    billerService: billerServiceUseCases,
    serviceRequiredField: serviceRequiredFieldUseCases
};