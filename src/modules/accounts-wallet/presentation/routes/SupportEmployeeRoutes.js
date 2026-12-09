const express = require('express');
const router = express.Router();

const supportEmployeeController = require('../controllers/SupportEmployeeController');

router.post('/', supportEmployeeController.createSupportEmployee);
router.get('/:employeeId', supportEmployeeController.getSupportEmployee);
router.put('/:employeeId', supportEmployeeController.updateSupportEmployee);

module.exports = router;