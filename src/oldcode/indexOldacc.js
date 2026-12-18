
const customerUseCases = require('./business/use-cases/customerUseCases');
const agentUseCases = require('./business/use-cases/agentUseCases');
const walletUseCases = require('./business/use-cases/walletUseCases');
const ledgerUseCases = require('./business/use-cases/ledgerUseCases');
const refundUseCases = require('./business/use-cases/refundUseCases');
const adminUseCases = require('./business/use-cases/adminUseCases');
const supportEmployeeUseCases = require('./business/use-cases/supportEmployeeUseCases');

const agentDB = require('./database/AgentDB');
const walletDB = require('./database/WalletDB');

module.exports = {
    customer: customerUseCases,

    agent: {
        ...agentUseCases,

        getAgent: (agentId) =>
            agentUseCases.getAgent(agentId, agentDB)
    },

    wallet: {
        ...walletUseCases,

        getWalletByUserId: (userId) =>
            walletUseCases.getWalletByUserId(userId, walletDB)
    },

    ledger: ledgerUseCases,
    refund: refundUseCases,
    admin: adminUseCases,
    supportEmployee: supportEmployeeUseCases
};