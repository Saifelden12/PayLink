
const BillerRegistry = require('./BillerRegistry');

class BillerAdapterFactory {

    static create(billerName) {

        const config = BillerRegistry[billerName];

        if (!config) {
            throw new Error(`Unsupported Biller: ${billerName}`);
        }

        const { adapter: Adapter, envPrefix } = config;

        const baseURL = process.env[`${envPrefix}_BASE_URL`];
        const apiKey = process.env[`${envPrefix}_API_KEY`];

        return new Adapter(baseURL, apiKey);
    }

    // Create All Registered Biller Adapters
    static createAll() {

        const adapters = {};

        for (const billerName of Object.keys(BillerRegistry)) {
            adapters[billerName] = this.create(billerName);
        }

        return adapters;
    }
}

module.exports = BillerAdapterFactory;
