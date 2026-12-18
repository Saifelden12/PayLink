
const supportEmployeeUseCases = require('../../business/use-cases/supportEmployeeUseCases');
const supportEmployeeDB = require('../../database/SupportEmployeeDB');

// Create Support Employee
const createSupportEmployee = async (req, res) => {
    try {
        const employee = await supportEmployeeUseCases.createSupportEmployee(
            req.body,
            supportEmployeeDB
        );

        return res.status(201).json({
            message: 'Support employee created successfully',
            data: employee
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Support Employee
const getSupportEmployee = async (req, res) => {
    try {
        const employee = await supportEmployeeUseCases.getSupportEmployee(
            Number(req.params.employeeId),
            supportEmployeeDB
        );

        return res.status(200).json({
            data: employee
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Update Support Employee
const updateSupportEmployee = async (req, res) => {
    try {
        const employee = await supportEmployeeUseCases.updateSupportEmployee(
            Number(req.params.employeeId),
            req.body,
            supportEmployeeDB
        );

        return res.status(200).json({
            message: 'Support employee updated successfully',
            data: employee
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createSupportEmployee,
    getSupportEmployee,
    updateSupportEmployee
};
