
const customerUseCases = require('./business/use-cases/customerUseCases');
const agentUseCases = require('./business/use-cases/agentUseCases');
const walletUseCases = require('./business/use-cases/walletUseCases');
const ledgerUseCases = require('./business/use-cases/ledgerUseCases');
const refundUseCases = require('./business/use-cases/refundUseCases');
const adminUseCases = require('./business/use-cases/adminUseCases');
const supportEmployeeUseCases = require('./business/use-cases/supportEmployeeUseCases');

module.exports = {
    customer: customerUseCases,
    agent: agentUseCases,
    wallet: walletUseCases,
    ledger: ledgerUseCases,
    refund: refundUseCases,
    admin: adminUseCases,
    supportEmployee: supportEmployeeUseCases
};
