const ServiceRequiredField = require('../classes/ServiceRequiredField');

// Create Required Field
const createRequiredField = async (
    fieldData,
    serviceRequiredFieldDB,
    billerServiceDB
) => {
    const service = await billerServiceDB.getById(
        fieldData.serviceId
    );

    if (!service) {
        throw new Error('Service not found');
    }

    const field = new ServiceRequiredField(fieldData);

    await serviceRequiredFieldDB.create(field);
};

// Get Required Field
const getRequiredField = async (fieldId, serviceRequiredFieldDB) => {
    const field = await serviceRequiredFieldDB.getById(fieldId);

    if (!field) {
        throw new Error('Required field not found');
    }

    return field;
};

// Get Required Fields By Service
const getRequiredFieldsByService = async (
    serviceId,
    serviceRequiredFieldDB,
    billerServiceDB
) => {
    const service = await billerServiceDB.getById(serviceId);

    if (!service) {
        throw new Error('Service not found');
    }

    return await serviceRequiredFieldDB.getByServiceId(serviceId);
};

// Update Required Field
const updateRequiredField = async (
    fieldId,
    fieldData,
    serviceRequiredFieldDB
) => {
    await getRequiredField(fieldId, serviceRequiredFieldDB);

    await serviceRequiredFieldDB.update(fieldId, fieldData);
};

// Delete Required Field
const deleteRequiredField = async (
    fieldId,
    serviceRequiredFieldDB
) => {
    await getRequiredField(fieldId, serviceRequiredFieldDB);

    await serviceRequiredFieldDB.delete(fieldId);
};

module.exports = {
    createRequiredField,
    getRequiredField,
    getRequiredFieldsByService,
    updateRequiredField,
    deleteRequiredField
};