const feeUseCases = require('./business/use-cases/feeUseCases');
const commissionUseCases = require('./business/use-cases/commissionUseCases');

const feeDB = require('./database/FeeConfigurationDB');
const commissionDB = require('./database/CommissionDB');

module.exports = {
    fee: {
        calculateFee: (serviceId, amount) =>
            feeUseCases.calculateFee(serviceId, amount, feeDB)
    },

    commission: {
        calculateCommission: commissionUseCases.calculateCommission,

        createCommission: (commissionData) =>
            commissionUseCases.createCommission(
                commissionData,
                commissionDB
            ),

        getCommissionByPayment: (paymentId) =>
            commissionUseCases.getCommissionByPayment(
                paymentId,
                commissionDB
            )
    }
};