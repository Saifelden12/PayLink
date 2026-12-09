class ServiceRequiredField {
    constructor({
        fieldId = null,
        serviceId,
        fieldName,
        fieldType,
        validationRule = null
    }) {
        if (!serviceId) {
            throw new Error('Service ID is required');
        }

        if (
            typeof fieldName !== 'string' ||
            !fieldName.trim()
        ) {
            throw new Error('Field name is required');
        }

        if (
            typeof fieldType !== 'string' ||
            !fieldType.trim()
        ) {
            throw new Error('Field type is required');
        }

        if (
            validationRule !== null &&
            typeof validationRule !== 'string'
        ) {
            throw new Error('Invalid validation rule');
        }

        this.fieldId = fieldId;
        this.serviceId = serviceId;
        this.fieldName = fieldName;
        this.fieldType = fieldType;
        this.validationRule = validationRule;
    }
}

module.exports = ServiceRequiredField;