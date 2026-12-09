const express = require('express');
const router = express.Router();

const billerController = require('../controllers/BillerController');

// Create Biller
router.post('/', billerController.createBiller);

// Get All Billers
router.get('/', billerController.getAllBillers);

// Get Biller By ID
router.get('/:billerId', billerController.getBiller);

// Update Biller
router.put('/:billerId', billerController.updateBiller);

// Update Biller Status
router.patch('/:billerId/status', billerController.updateBillerStatus);

module.exports = router;