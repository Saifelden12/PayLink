const billerServiceUseCases = require('../../business/use-cases/billerServiceUseCases');
const billerServiceDB = require('../../database/BillerServiceDB');
const billerDB = require('../../database/BillerDB');

// Create Service
const createService = async (req, res) => {
    try {
        await billerServiceUseCases.createService(
            req.body,
            billerServiceDB,
            billerDB
        );

        res.status(201).json({
            message: 'Service created successfully'
        });
    } catch (error) {
        res.status(400).json({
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

        res.status(200).json({
            data: service
        });
    } catch (error) {
        res.status(404).json({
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

        res.status(200).json({
            data: services
        });
    } catch (error) {
        res.status(400).json({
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

        res.status(200).json({
            data: services
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Update Service
const updateService = async (req, res) => {
    try {
        await billerServiceUseCases.updateService(
            req.params.serviceId,
            req.body,
            billerServiceDB
        );

        res.status(200).json({
            message: 'Service updated successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Update Service Status
const updateServiceStatus = async (req, res) => {
    try {
        await billerServiceUseCases.updateServiceStatus(
            req.params.serviceId,
            req.body.status,
            billerServiceDB
        );

        res.status(200).json({
            message: 'Service status updated successfully'
        });
    } catch (error) {
        res.status(400).json({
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