
const SupportEmployee = require('../classes/SupportEmployee');

// Create Support Employee
const createSupportEmployee = async (employeeData, supportEmployeeDB) => {
    const employee = new SupportEmployee({
        name: employeeData.name
    });

    return await supportEmployeeDB.create(employee);
};

// Get Support Employee
const getSupportEmployee = async (employeeId, supportEmployeeDB) => {
    const employee = await supportEmployeeDB.getById(employeeId);

    if (!employee) {
        throw new Error('Support employee not found');
    }

    return employee;
};

// Update Support Employee
const updateSupportEmployee = async (employeeId, employeeData, supportEmployeeDB) => {
    const employee = await supportEmployeeDB.getById(employeeId);

    if (!employee) {
        throw new Error('Support employee not found');
    }

    return await supportEmployeeDB.update(employeeId, employeeData);
};

module.exports = {
    createSupportEmployee,
    getSupportEmployee,
    updateSupportEmployee
};
