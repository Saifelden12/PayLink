
const Biller = require('../classes/Biller');

// Create Biller
const createBiller = async (billerData, billerDB) => {
    const biller = new Biller(billerData);

    return await billerDB.create(biller);
};

// Get Biller
const getBiller = async (billerId, billerDB) => {
    const biller = await billerDB.getById(billerId);

    if (!biller) {
        throw new Error('Biller not found');
    }

    return biller;
};

// Get All Billers
const getAllBillers = async (billerDB) => {
    return await billerDB.getAll();
};

// Update Biller
const updateBiller = async (billerId, billerData, billerDB) => {
    await getBiller(billerId, billerDB);

    return await billerDB.update(billerId, billerData);
};

// Update Biller Status
const updateBillerStatus = async (billerId, status, billerDB) => {
    await getBiller(billerId, billerDB);

    if (!['ACTIVE', 'DISABLED'].includes(status)) {
        throw new Error('Invalid biller status');
    }

    return await billerDB.updateStatus(billerId, status);
};

module.exports = {
    createBiller,
    getBiller,
    getAllBillers,
    updateBiller,
    updateBillerStatus
};
