
const customerUseCases = require('../../business/use-cases/customerUseCases');
const customerDB = require('../../database/CustomerDB');

// Create Customer
const createCustomer = async (req, res) => {
    try {
        await customerUseCases.createCustomer(
            req.body,
            customerDB
        );

        return res.status(201).json({
            message: 'Customer created successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


// Get Customer
const getCustomer = async (req, res) => {
    try {
        const customer = await customerUseCases.getCustomer(
            Number(req.params.customerId),
            customerDB
        );

        return res.status(200).json({
            data: customer
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};


// Update Customer
const updateCustomer = async (req, res) => {
    try {
        await customerUseCases.updateCustomer(
            Number(req.params.customerId),
            req.body,
            customerDB
        );

        return res.status(200).json({
            message: 'Customer updated successfully'
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};


module.exports = {
    createCustomer,
    getCustomer,
    updateCustomer
};
