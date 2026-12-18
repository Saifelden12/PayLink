const express = require('express');
const router = express.Router();

const adminController = require('../controllers/AdminController');

router.post('/', adminController.createAdmin);
router.get('/:adminId', adminController.getAdmin);
router.put('/:adminId', adminController.updateAdmin);

module.exports = router;