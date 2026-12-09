const express = require('express');
const router = express.Router();

const serviceRequiredFieldController = require('../controllers/ServiceRequiredFieldController');

// Create Required Field
router.post('/', serviceRequiredFieldController.createRequiredField);

// Get Required Fields By Service
router.get('/service/:serviceId', serviceRequiredFieldController.getRequiredFieldsByService);

// Get Required Field By ID
router.get('/:fieldId', serviceRequiredFieldController.getRequiredField);

// Update Required Field
router.put('/:fieldId', serviceRequiredFieldController.updateRequiredField);

// Delete Required Field
router.delete('/:fieldId', serviceRequiredFieldController.deleteRequiredField);

module.exports = router;