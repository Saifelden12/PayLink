
const ElectroCoAdapter = require('./ElectroCoAdapter');
const AquaCoAdapter = require('./AquaCoAdapter');
const TopUpNetAdapter = require('./TopUpNetAdapter');
const NetCoAdapter = require('./NetCoAdapter');

const BillerRegistry = {
    ElectroCo: {
        adapter: ElectroCoAdapter,
        envPrefix: 'ELECTROCO'
    },

    AquaCo: {
        adapter: AquaCoAdapter,
        envPrefix: 'AQUACO'
    },

    TopUpNet: {
        adapter: TopUpNetAdapter,
        envPrefix: 'TOPUPNET'
    },

    NetCo: {
        adapter: NetCoAdapter,
        envPrefix: 'NETCO'
    }
};

module.exports = BillerRegistry;
