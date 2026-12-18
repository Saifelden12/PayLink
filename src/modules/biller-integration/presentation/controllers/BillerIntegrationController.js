
const BillerIntegrationUseCases = require(
    '../../business/use-cases/BillerIntegrationUseCases'
);

const BillerAdapterFactory = require(
    '../../business/classes/BillerAdapterFactory'
);


// Create Biller Integration Controller
const createBillerIntegrationController = (paymentUseCases) => {

    if (!paymentUseCases) {
        throw new Error('Payment Use Cases are required');
    }

    // Create Adapters Using Factory
    const adapters = BillerAdapterFactory.createAll();


    // Create Biller Integration Use Cases
    const billerIntegrationUseCases = new BillerIntegrationUseCases({
        adapters,
        paymentUseCases
    });


    // Helper For Error Handling
    const handleError = (res, error) => {
        console.error(error);

        return res.status(400).json({
            success: false,
            message: error.message
        });
    };


    // 1. Inquire Bill
    const inquireBill = async (req, res) => {
        try {
            const { billerName } = req.params;

            const result = await billerIntegrationUseCases.inquireBill(
                billerName,
                req.body
            );

            return res.status(200).json(result);

        } catch (error) {
            return handleError(res, error);
        }
    };


    // 2. Send Payment
    const sendPayment = async (req, res) => {
        try {
            const { paymentId } = req.params;

            const result = await billerIntegrationUseCases.sendPayment(
                Number(paymentId),
                req.body
            );

            return res.status(200).json(result);

        } catch (error) {
            return handleError(res, error);
        }
    };


    // 3. Retry Payment
    const retryPayment = async (req, res) => {
        try {
            const { paymentId } = req.params;
            const { attemptNumber } = req.body;

            const result = await billerIntegrationUseCases.retryPayment(
                Number(paymentId),
                req.body,
                Number(attemptNumber)
            );

            return res.status(200).json(result);

        } catch (error) {
            return handleError(res, error);
        }
    };


    // 4. Handle Callback
    const handleCallback = async (req, res) => {
        try {
            const { billerName } = req.params;

            const result = await billerIntegrationUseCases.handleCallback(
                billerName,
                req.body
            );

            return res.status(200).json(result);

        } catch (error) {
            return handleError(res, error);
        }
    };


    // 5. Create NetCo Batch
    const createBatchFile = async (req, res) => {
        try {
            const { payments } = req.body;

            const result = await billerIntegrationUseCases.createBatchFile(
                payments
            );

            return res.status(200).json(result);

        } catch (error) {
            return handleError(res, error);
        }
    };


    // 6. Process NetCo Batch Result
    const processBatchResult = async (req, res) => {
        try {
            const { resultData } = req.body;

            const result = await billerIntegrationUseCases.processBatchResult(
                resultData
            );

            return res.status(200).json({
                success: true,
                results: result
            });

        } catch (error) {
            return handleError(res, error);
        }
    };


    return {
        inquireBill,
        sendPayment,
        retryPayment,
        handleCallback,
        createBatchFile,
        processBatchResult
    };
};


module.exports = createBillerIntegrationController;
