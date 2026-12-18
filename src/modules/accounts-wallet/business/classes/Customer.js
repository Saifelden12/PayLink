
class Customer {
    constructor({
        customerId = null,
        userId = null,
        name,
        phone,
        verificationLevel = null,
        status
    }) {
        if (!name || !name.trim()) {
            throw new Error('Customer name is required');
        }

        if (!phone || !phone.trim()) {
            throw new Error('Customer phone is required');
        }

        if (!status || !status.trim()) {
            throw new Error('Customer status is required');
        }

        this.customerId = customerId;
        this.userId = userId;
        this.name = name;
        this.phone = phone;
        this.verificationLevel = verificationLevel;
        this.status = status;
    }
}

module.exports = Customer;
