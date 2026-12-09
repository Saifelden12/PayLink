
const adminUseCases = require('../../business/use-cases/adminUseCases');
const adminDB = require('../../database/AdminDB');

// Create Admin
const createAdmin = async (req, res) => {
    try {
        await adminUseCases.createAdmin(
            req.body,
            adminDB
        );

        return res.status(201).json({
            message: 'Admin created successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Admin
const getAdmin = async (req, res) => {
    try {
        const admin = await adminUseCases.getAdmin(
            Number(req.params.adminId),
            adminDB
        );

        return res.status(200).json({
            data: admin
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Update Admin
const updateAdmin = async (req, res) => {
    try {
        await adminUseCases.updateAdmin(
            Number(req.params.adminId),
            req.body,
            adminDB
        );

        return res.status(200).json({
            message: 'Admin updated successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createAdmin,
    getAdmin,
    updateAdmin
};
