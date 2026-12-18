
const createReconciliationController = (billerIntegration) => {

    // Create Reconciliation
    const createReconciliation = async (req, res, next) => {
        try {
            const { billerId, date, settlementData } = req.body;

            if (!billerId || !date || !Array.isArray(settlementData)) {
                return res.status(400).json({
                    message: 'billerId, date and settlementData are required'
                });
            }

            const result = await billerIntegration.createReconciliation(
                billerId,
                date,
                settlementData
            );

            res.status(201).json({
                message: 'Reconciliation created successfully',
                data: result
            });

        } catch (error) {
            next(error);
        }
    };

    // Get Reconciliation Report
    const getReconciliationReport = async (req, res, next) => {
        try {
            const { reconciliationId } = req.params;

            const result = await billerIntegration.getReconciliationReport(
                Number(reconciliationId)
            );

            res.status(200).json({
                data: result
            });

        } catch (error) {
            next(error);
        }
    };

    // Get Reconciliation By ID
    const getReconciliation = async (req, res, next) => {
        try {
            const { reconciliationId } = req.params;

            const result = await billerIntegration.getReconciliation(
                Number(reconciliationId)
            );

            res.status(200).json({
                data: result
            });

        } catch (error) {
            next(error);
        }
    };

    // Get All Reconciliations
    const getAllReconciliations = async (req, res, next) => {
        try {
            const result = await billerIntegration.getAllReconciliations();

            res.status(200).json({
                data: result
            });

        } catch (error) {
            next(error);
        }
    };

    // Get Reconciliations By Biller
    const getReconciliationsByBiller = async (req, res, next) => {
        try {
            const { billerId } = req.params;

            const result = await billerIntegration.getReconciliationsByBiller(
                Number(billerId)
            );

            res.status(200).json({
                data: result
            });

        } catch (error) {
            next(error);
        }
    };

    return {
        createReconciliation,
        getReconciliationReport,
        getReconciliation,
        getAllReconciliations,
        getReconciliationsByBiller
    };
};

module.exports = createReconciliationController;
