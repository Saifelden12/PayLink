const express = require('express');
const router = express.Router();

const billerServiceController = require('../controllers/BillerServiceController');

// Create Service
router.post('/', billerServiceController.createService);

// Get All Services
router.get('/', billerServiceController.getAllServices);

// Get Services By Biller
router.get('/biller/:billerId', billerServiceController.getServicesByBiller);

// Get Service By ID
router.get('/:serviceId', billerServiceController.getService);

// Update Service
router.put('/:serviceId', billerServiceController.updateService);

// Update Service Status
router.patch('/:serviceId/status', billerServiceController.updateServiceStatus);

module.exports = router;