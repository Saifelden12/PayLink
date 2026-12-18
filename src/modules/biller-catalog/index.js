
const billerUseCases = require('./business/use-cases/BillerUseCases');
const billerServiceUseCases = require('./business/use-cases/BillerServiceUseCases');
const serviceRequiredFieldUseCases = require('./business/use-cases/ServiceRequiredFieldUseCases');

// Database Dependencies
const billerDB = require('./database/BillerDB');
const billerServiceDB = require('./database/BillerServiceDB');
const serviceRequiredFieldDB = require('./database/ServiceRequiredFieldDB');

module.exports = {

    // Biller Public Interface
    biller: {
        createBiller: (billerData) =>
            billerUseCases.createBiller(billerData, billerDB),

        getBiller: (billerId) =>
            billerUseCases.getBiller(billerId, billerDB),

        getAllBillers: () =>
            billerUseCases.getAllBillers(billerDB),

        updateBiller: (billerId, billerData) =>
            billerUseCases.updateBiller(billerId, billerData, billerDB),

        updateBillerStatus: (billerId, status) =>
            billerUseCases.updateBillerStatus(billerId, status, billerDB)
    },

    // Biller Service Public Interface
    billerService: {
        createService: (serviceData) =>
            billerServiceUseCases.createService(
                serviceData,
                billerServiceDB,
                billerDB
            ),

        getService: (serviceId) =>
            billerServiceUseCases.getService(serviceId, billerServiceDB),

        getAllServices: () =>
            billerServiceUseCases.getAllServices(billerServiceDB),

        getServicesByBiller: (billerId) =>
            billerServiceUseCases.getServicesByBiller(
                billerId,
                billerServiceDB,
                billerDB
            ),

        updateService: (serviceId, serviceData) =>
            billerServiceUseCases.updateService(
                serviceId,
                serviceData,
                billerServiceDB
            ),

        updateServiceStatus: (serviceId, status) =>
            billerServiceUseCases.updateServiceStatus(
                serviceId,
                status,
                billerServiceDB
            )
    },

    // Service Required Field Public Interface
    serviceRequiredField: {
        createRequiredField: (fieldData) =>
            serviceRequiredFieldUseCases.createRequiredField(
                fieldData,
                serviceRequiredFieldDB,
                billerServiceDB
            ),

        getRequiredField: (fieldId) =>
            serviceRequiredFieldUseCases.getRequiredField(
                fieldId,
                serviceRequiredFieldDB
            ),

        getRequiredFieldsByService: (serviceId) =>
            serviceRequiredFieldUseCases.getRequiredFieldsByService(
                serviceId,
                serviceRequiredFieldDB,
                billerServiceDB
            ),

        updateRequiredField: (fieldId, fieldData) =>
            serviceRequiredFieldUseCases.updateRequiredField(
                fieldId,
                fieldData,
                serviceRequiredFieldDB
            ),

        deleteRequiredField: (fieldId) =>
            serviceRequiredFieldUseCases.deleteRequiredField(
                fieldId,
                serviceRequiredFieldDB
            )
    }
};
