const paymentUseCases = require('./business/use-cases/paymentUseCases');
const fraudCheckUseCases = require('./business/use-cases/fraudCheckUseCases');

module.exports = {
    payment: paymentUseCases,
    fraudCheck: fraudCheckUseCases
};