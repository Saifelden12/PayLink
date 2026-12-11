const feeUseCases = require('../../business/use-cases/feeUseCases');
const feeDB = require('../../database/FeeConfigurationDB');

async function createFeeConfiguration(req, res) {
    try {
        await feeUseCases.createFeeConfiguration(req.body, feeDB);

        res.status(201).json({
            message: 'Fee configuration created successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

async function getFeeConfiguration(req, res) {
    try {
        const fee = await feeUseCases.getFeeConfiguration(
            Number(req.params.feeConfigId),
            feeDB
        );

        res.status(200).json(fee);
    } catch (error) {
        res.status(404).json({ message: error.message });
    }
}

async function updateFeeConfiguration(req, res) {
    try {
        await feeUseCases.updateFeeConfiguration(
            Number(req.params.feeConfigId),
            req.body,
            feeDB
        );

        res.status(200).json({
            message: 'Fee configuration updated successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

async function calculateFee(req, res) {
    try {
        const { serviceId, amount } = req.body;

        const fee = await feeUseCases.calculateFee(
            Number(serviceId),
            Number(amount),
            feeDB
        );

        res.status(200).json({ fee });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

module.exports = {
    createFeeConfiguration,
    getFeeConfiguration,
    updateFeeConfiguration,
    calculateFee
};