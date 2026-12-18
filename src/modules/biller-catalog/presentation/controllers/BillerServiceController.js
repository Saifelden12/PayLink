
const billerServiceUseCases = require('../../business/use-cases/BillerServiceUseCases');
const billerServiceDB = require('../../database/BillerServiceDB');
const billerDB = require('../../database/BillerDB');

// Create Service
const createService = async (req, res) => {
    try {
        const service = await billerServiceUseCases.createService(
            req.body,
            billerServiceDB,
            billerDB
        );

        return res.status(201).json({
            message: 'Service created successfully',
            data: service
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Get Service
const getService = async (req, res) => {
    try {
        const service = await billerServiceUseCases.getService(
            req.params.serviceId,
            billerServiceDB
        );

        return res.status(200).json({
            data: service
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};

// Get All Services
const getAllServices = async (req, res) => {
    try {
        const services = await billerServiceUseCases.getAllServices(
            billerServiceDB
        );

        return res.status(200).json({
            data: services
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Get Services By Biller
const getServicesByBiller = async (req, res) => {
    try {
        const services = await billerServiceUseCases.getServicesByBiller(
            req.params.billerId,
            billerServiceDB,
            billerDB
        );

        return res.status(200).json({
            data: services
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Update Service
const updateService = async (req, res) => {
    try {
        const service = await billerServiceUseCases.updateService(
            req.params.serviceId,
            req.body,
            billerServiceDB
        );

        return res.status(200).json({
            message: 'Service updated successfully',
            data: service
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Update Service Status
const updateServiceStatus = async (req, res) => {
    try {
        const service = await billerServiceUseCases.updateServiceStatus(
            req.params.serviceId,
            req.body.status,
            billerServiceDB
        );

        return res.status(200).json({
            message: 'Service status updated successfully',
            data: service
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

module.exports = {
    createService,
    getService,
    getAllServices,
    getServicesByBiller,
    updateService,
    updateServiceStatus
};
