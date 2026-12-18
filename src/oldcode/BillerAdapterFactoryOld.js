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

        const envPrefix = {
            ElectroCo: 'ELECTROCO',
            AquaCo: 'AQUACO',
            TopUpNet: 'TOPUPNET',
            NetCo: 'NETCO'
        }[billerName];

        const baseURL = process.env[`${envPrefix}_BASE_URL`];
        const apiKey = process.env[`${envPrefix}_API_KEY`];

        return new Adapter(baseURL, apiKey);
    }
}

module.exports = BillerAdapterFactory;