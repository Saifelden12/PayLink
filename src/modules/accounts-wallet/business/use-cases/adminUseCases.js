
const Admin = require('../classes/Admin');

// Create Admin
const createAdmin = async (adminData, adminDB) => {
    // Create Admin object
    const admin = new Admin({
        name: adminData.name
    });

    // Save Admin
    const createdAdmin = await adminDB.create(admin);

    return createdAdmin;
};

// Get Admin
const getAdmin = async (adminId, adminDB) => {
    const admin = await adminDB.getById(adminId);

    if (!admin) {
        throw new Error('Admin not found');
    }

    return admin;
};

// Update Admin
const updateAdmin = async (adminId, adminData, adminDB) => {
    const admin = await adminDB.getById(adminId);

    if (!admin) {
        throw new Error('Admin not found');
    }

    const updatedAdmin = await adminDB.update(adminId, adminData);

    return updatedAdmin;
};

module.exports = {
    createAdmin,
    getAdmin,
    updateAdmin
};
