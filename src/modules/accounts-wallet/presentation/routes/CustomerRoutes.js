
const express = require('express');
const router = express.Router();

const customerController = require('../controllers/CustomerController');

console.log('Customer Controller:', customerController);

// Create Customer
router.post('/', customerController.createCustomer);

// Get Customer
router.get('/:customerId', customerController.getCustomer);

// Update Customer
router.put('/:customerId', customerController.updateCustomer);

module.exports = router;
