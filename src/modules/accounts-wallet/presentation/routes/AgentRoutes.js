
const express = require('express');
const router = express.Router();

const agentController = require('../controllers/AgentController');

console.log('Agent Controller:', agentController);

// Create Agent
router.post('/', agentController.createAgent);

// Get Agent
router.get('/:agentId', agentController.getAgent);

// Update Agent
router.put('/:agentId', agentController.updateAgent);

module.exports = router;
