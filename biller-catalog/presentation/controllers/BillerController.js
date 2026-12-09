const billerUseCases = require('../../business/use-cases/billerUseCases');
const billerDB = require('../../database/BillerDB');

// Create Biller
const createBiller = async (req, res) => {
    try {
        await billerUseCases.createBiller(req.body, billerDB);

        res.status(201).json({
            message: 'Biller created successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Get Biller
const getBiller = async (req, res) => {
    try {
        const biller = await billerUseCases.getBiller(
            req.params.billerId,
            billerDB
        );

        res.status(200).json({
            data: biller
        });
    } catch (error) {
        res.status(404).json({
            message: error.message
        });
    }
};

// Get All Billers
const getAllBillers = async (req, res) => {
    try {
        const billers = await billerUseCases.getAllBillers(billerDB);

        res.status(200).json({
            data: billers
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Update Biller
const updateBiller = async (req, res) => {
    try {
        await billerUseCases.updateBiller(
            req.params.billerId,
            req.body,
            billerDB
        );

        res.status(200).json({
            message: 'Biller updated successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

// Update Biller Status
const updateBillerStatus = async (req, res) => {
    try {
        await billerUseCases.updateBillerStatus(
            req.params.billerId,
            req.body.status,
            billerDB
        );

        res.status(200).json({
            message: 'Biller status updated successfully'
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};

module.exports = {
    createBiller,
    getBiller,
    getAllBillers,
    updateBiller,
    updateBillerStatus
};