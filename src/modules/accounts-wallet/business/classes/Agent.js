
class Agent {
    constructor({
        agentId = null,
        userId = null,
        name,
        shopName = null
    }) {
        if (!name || !name.trim()) {
            throw new Error('Agent name is required');
        }

        this.agentId = agentId;
        this.userId = userId;
        this.name = name;
        this.shopName = shopName;
    }
}

module.exports = Agent;
