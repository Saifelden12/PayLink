
const serviceRequiredFieldUseCases = require('../../business/use-cases/ServiceRequiredFieldUseCases');
const serviceRequiredFieldDB = require('../../database/ServiceRequiredFieldDB');
const billerServiceDB = require('../../database/BillerServiceDB');

// Create Required Field
const createRequiredField = async (req, res) => {
    try {
        const field = await serviceRequiredFieldUseCases.createRequiredField(
            req.body,
            serviceRequiredFieldDB,
            billerServiceDB
        );

        return res.status(201).json({
            message: 'Required field created successfully',
            data: field
        });
    } catch (error) {
        return res.status(400).json({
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

        return res.status(200).json({
            data: field
        });
    } catch (error) {
        return res.status(404).json({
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

        return res.status(200).json({
            data: fields
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Update Required Field
const updateRequiredField = async (req, res) => {
    try {
        const field = await serviceRequiredFieldUseCases.updateRequiredField(
            req.params.fieldId,
            req.body,
            serviceRequiredFieldDB
        );

        return res.status(200).json({
            message: 'Required field updated successfully',
            data: field
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Delete Required Field
const deleteRequiredField = async (req, res) => {
    try {
        const deleted = await serviceRequiredFieldUseCases.deleteRequiredField(
            req.params.fieldId,
            serviceRequiredFieldDB
        );

        return res.status(200).json({
            message: 'Required field deleted successfully',
            data: { deleted }
        });
    } catch (error) {
        return res.status(400).json({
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
