const serviceRequiredFieldUseCases = require('../../business/use-cases/serviceRequiredFieldUseCases');
const serviceRequiredFieldDB = require('../../database/ServiceRequiredFieldDB');
const billerServiceDB = require('../../database/BillerServiceDB');

// Create Required Field
const createRequiredField = async (req, res) => {
    try {
        await serviceRequiredFieldUseCases.createRequiredField(
            req.body,
            serviceRequiredFieldDB,
            billerServiceDB
        );

        res.status(201).json({
            message: 'Required field created successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Get Required Field
const getRequiredField = async (req, res) => {
    try {
        const field = await serviceRequiredFieldUseCases.getRequiredField(
            req.params.fieldId,
            serviceRequiredFieldDB
        );

        res.status(200).json({
            data: field
        });
    } catch (error) {
        res.status(404).json({
            message: error.message
        });
    }
};

// Get Required Fields By Service
const getRequiredFieldsByService = async (req, res) => {
    try {
        const fields = await serviceRequiredFieldUseCases.getRequiredFieldsByService(
            req.params.serviceId,
            serviceRequiredFieldDB,
            billerServiceDB
        );

        res.status(200).json({
            data: fields
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Update Required Field
const updateRequiredField = async (req, res) => {
    try {
        await serviceRequiredFieldUseCases.updateRequiredField(
            req.params.fieldId,
            req.body,
            serviceRequiredFieldDB
        );

        res.status(200).json({
            message: 'Required field updated successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Delete Required Field
const deleteRequiredField = async (req, res) => {
    try {
        await serviceRequiredFieldUseCases.deleteRequiredField(
            req.params.fieldId,
            serviceRequiredFieldDB
        );

        res.status(200).json({
            message: 'Required field deleted successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

module.exports = {
    createRequiredField,
    getRequiredField,
    getRequiredFieldsByService,
    updateRequiredField,
    deleteRequiredField
};