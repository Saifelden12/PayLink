
const agentUseCases = require('../../business/use-cases/agentUseCases');
const agentDB = require('../../database/AgentDB');

// Create Agent
const createAgent = async (req, res) => {
    try {
        await agentUseCases.createAgent(
            req.body,
            agentDB
        );

        return res.status(201).json({
            message: 'Agent created successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Agent
const getAgent = async (req, res) => {
    try {
        const agent = await agentUseCases.getAgent(
            Number(req.params.agentId),
            agentDB
        );

        return res.status(200).json({
            data: agent
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Update Agent
const updateAgent = async (req, res) => {
    try {
        await agentUseCases.updateAgent(
            Number(req.params.agentId),
            req.body,
            agentDB
        );

        return res.status(200).json({
            message: 'Agent updated successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createAgent,
    getAgent,
    updateAgent
};
