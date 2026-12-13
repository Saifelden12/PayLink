const ElectroCoAdapter = require('./ElectroCoAdapter');
const AquaCoAdapter = require('./AquaCoAdapter');
const TopUpNetAdapter = require('./TopUpNetAdapter');
const NetCoAdapter = require('./NetCoAdapter');

class BillerAdapterFactory {

    static create(billerName) {

        const adapters = {
            ElectroCo: ElectroCoAdapter,
            AquaCo: AquaCoAdapter,
            TopUpNet: TopUpNetAdapter,
            NetCo: NetCoAdapter
        };

        const Adapter = adapters[billerName];

        if (!Adapter) {
            throw new Error(`Unsupported Biller: ${billerName}`);
        }

        return new Adapter();
    }
}

module.exports = BillerAdapterFactory;