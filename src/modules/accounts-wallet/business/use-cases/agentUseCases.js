
const Agent = require('../classes/Agent');

// Create Agent
const createAgent = async (agentData, agentDB) => {

    // Create User
    const userId = await agentDB.createUser();

    // Create Agent object
    const agent = new Agent({
        userId,
        name: agentData.name,
        shopName: agentData.shopName
    });

    // Save Agent
    const createdAgent = await agentDB.createAgent(agent);

    return createdAgent;
};


// Get Agent
const getAgent = async (agentId, agentDB) => {

    const agent = await agentDB.getById(agentId);

    if (!agent) {
        throw new Error('Agent not found');
    }

    return agent;
};


// Update Agent
const updateAgent = async (agentId, agentData, agentDB) => {

    const existingAgent = await agentDB.getById(agentId);

    if (!existingAgent) {
        throw new Error('Agent not found');
    }

    return await agentDB.update(agentId, agentData);
};


module.exports = {
    createAgent,
    getAgent,
    updateAgent
};
