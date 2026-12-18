const commissionUseCases = require('../../business/use-cases/commissionUseCases');
const commissionDB = require('../../database/CommissionDB');

async function createCommission(req, res) {
    try {
        await commissionUseCases.createCommission(
            req.body,
            commissionDB
        );

        res.status(201).json({
            message: 'Commission created successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

async function getCommission(req, res) {
    try {
        const commission = await commissionUseCases.getCommission(
            Number(req.params.commissionId),
            commissionDB
        );

        res.status(200).json(commission);
    } catch (error) {
        res.status(404).json({ message: error.message });
    }
}

async function getCommissionByPayment(req, res) {
    try {
        const commission = await commissionUseCases.getCommissionByPayment(
            Number(req.params.paymentId),
            commissionDB
        );

        if (!commission) {
            return res.status(404).json({
                message: 'Commission not found'
            });
        }

        res.status(200).json(commission);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

async function getAgentCommissions(req, res) {
    try {
        const commissions = await commissionUseCases.getAgentCommissions(
            Number(req.params.agentId),
            commissionDB
        );

        res.status(200).json(commissions);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

async function calculateCommission(req, res) {
    try {
        const { amount, commissionPercentage } = req.body;

        const commission = commissionUseCases.calculateCommission(
            Number(amount),
            Number(commissionPercentage)
        );

        res.status(200).json({ commission });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
}

module.exports = {
    createCommission,
    getCommission,
    getCommissionByPayment,
    getAgentCommissions,
    calculateCommission
};