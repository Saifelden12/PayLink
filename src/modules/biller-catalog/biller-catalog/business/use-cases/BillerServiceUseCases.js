const BillerService = require('../classes/BillerService');

// Validate Amount Limits
const validateAmountLimits = (minAmount, maxAmount) => {
    if (
        minAmount == null ||
        maxAmount == null ||
        !Number.isFinite(Number(minAmount)) ||
        !Number.isFinite(Number(maxAmount))
    ) {
        throw new Error('Invalid amount limits');
    }

    if (Number(minAmount) < 0 || Number(maxAmount) <= 0) {
        throw new Error('Invalid amount limits');
    }

    if (Number(minAmount) > Number(maxAmount)) {
        throw new Error('Minimum amount cannot exceed maximum amount');
    }
};

// Create Service
const createService = async (serviceData, billerServiceDB, billerDB) => {
    const biller = await billerDB.getById(serviceData.billerId);

    if (!biller) {
        throw new Error('Biller not found');
    }

    validateAmountLimits(
        serviceData.minAmount,
        serviceData.maxAmount
    );

    const service = new BillerService(serviceData);

    await billerServiceDB.create(service);
};

// Get Service
const getService = async (serviceId, billerServiceDB) => {
    const service = await billerServiceDB.getById(serviceId);

    if (!service) {
        throw new Error('Service not found');
    }

    return service;
};

// Get All Services
const getAllServices = async (billerServiceDB) => {
    return await billerServiceDB.getAll();
};

// Get Services By Biller
const getServicesByBiller = async (billerId, billerServiceDB, billerDB) => {
    const biller = await billerDB.getById(billerId);

    if (!biller) {
        throw new Error('Biller not found');
    }

    return await billerServiceDB.getByBillerId(billerId);
};

// Update Service
const updateService = async (serviceId, serviceData, billerServiceDB) => {
    await getService(serviceId, billerServiceDB);

    validateAmountLimits(
        serviceData.minAmount,
        serviceData.maxAmount
    );

    await billerServiceDB.update(serviceId, serviceData);
};

// Update Service Status
const updateServiceStatus = async (serviceId, status, billerServiceDB) => {
    await getService(serviceId, billerServiceDB);

    if (!['ACTIVE', 'DISABLED'].includes(status)) {
        throw new Error('Invalid service status');
    }

    await billerServiceDB.updateStatus(serviceId, status);
};

module.exports = {
    createService,
    getService,
    getAllServices,
    getServicesByBiller,
    updateService,
    updateServiceStatus
};