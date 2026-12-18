const express = require('express');
const router = express.Router();

const feeController = require('../controllers/FeeController');

router.post('/', feeController.createFeeConfiguration);

router.post('/calculate', feeController.calculateFee);

router.get('/:feeConfigId', feeController.getFeeConfiguration);

router.put('/:feeConfigId', feeController.updateFeeConfiguration);

module.exports = router;