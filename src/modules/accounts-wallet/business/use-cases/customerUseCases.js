
const Customer = require('../classes/Customer');

// Create Customer
const createCustomer = async (customerData, customerDB) => {

    // Check if phone already exists
    const existingCustomer =
        await customerDB.getByPhone(customerData.phone);

    if (existingCustomer) {
        throw new Error('Phone number already exists');
    }

    // Create User
    const userId = await customerDB.createUser();

    // Create Customer object
    const customer = new Customer({
        userId,
        name: customerData.name,
        phone: customerData.phone,
        verificationLevel: customerData.verificationLevel,
        status: customerData.status
    });

    // Save Customer
    const createdCustomer =
        await customerDB.createCustomer(customer);

    return createdCustomer;
};


// Get Customer
const getCustomer = async (customerId, customerDB) => {

    const customer = await customerDB.getById(customerId);

    if (!customer) {
        throw new Error('Customer not found');
    }

    return customer;
};


// Update Customer
const updateCustomer = async (customerId, customerData, customerDB) => {

    const existingCustomer =
        await customerDB.getById(customerId);

    if (!existingCustomer) {
        throw new Error('Customer not found');
    }

    return await customerDB.update(customerId, customerData);
};

// Get Customer By UserId 
const getCustomerByUserId = async (userId, customerDB) => {
    const customer = await customerDB.getByUserId(userId);
    if (!customer) throw new Error('Customer not found');
    return customer;
};

//Update CustomerBlock Status
const updateCustomerBlockStatus = async (
    customerId, status, blockedUntil, customerDB
) => {
    const customer = await customerDB.getById(customerId);
    if (!customer) throw new Error('Customer not found');

    return await customerDB.updateBlockStatus(
        customerId,
        status,
        blockedUntil
    );
};


module.exports = {
    createCustomer,
    getCustomer,
    updateCustomer,
    getCustomerByUserId,
    updateCustomerBlockStatus
};
