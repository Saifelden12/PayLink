class Biller {
    constructor({
        billerId = null,
        adminId,
        name,
        status = 'ACTIVE'
    }) {
        if (!adminId) {
            throw new Error('Admin ID is required');
        }

        if (typeof name !== 'string' || !name.trim()) {
            throw new Error('Biller name is required');
        }

        if (!['ACTIVE', 'DISABLED'].includes(status)) {
            throw new Error('Invalid biller status');
        }

        this.billerId = billerId;
        this.adminId = adminId;
        this.name = name;
        this.status = status;
    }
}

module.exports = Biller;