
const billerUseCases = require('../../business/use-cases/BillerUseCases');
const billerDB = require('../../database/BillerDB');

// Create Biller
const createBiller = async (req, res) => {
    try {
        const biller = await billerUseCases.createBiller(req.body, billerDB);

        return res.status(201).json({
            message: 'Biller created successfully',
            data: biller
        });
    } catch (error) {
        return res.status(400).json({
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

        return res.status(200).json({
            data: biller
        });
    } catch (error) {
        return res.status(404).json({
            message: error.message
        });
    }
};

// Get All Billers
const getAllBillers = async (req, res) => {
    try {
        const billers = await billerUseCases.getAllBillers(billerDB);

        return res.status(200).json({
            data: billers
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Update Biller
const updateBiller = async (req, res) => {
    try {
        const biller = await billerUseCases.updateBiller(
            req.params.billerId,
            req.body,
            billerDB
        );

        return res.status(200).json({
            message: 'Biller updated successfully',
            data: biller
        });
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
};

// Update Biller Status
const updateBillerStatus = async (req, res) => {
    try {
        const biller = await billerUseCases.updateBillerStatus(
            req.params.billerId,
            req.body.status,
            billerDB
        );

        return res.status(200).json({
            message: 'Biller status updated successfully',
            data: biller
        });
    } catch (error) {
        return res.status(400).json({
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
