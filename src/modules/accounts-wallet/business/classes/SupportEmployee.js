
class SupportEmployee {
    constructor({
        employeeId = null,
        name
    }) {
        if (!name || !name.trim()) {
            throw new Error('Support employee name is required');
        }

        this.employeeId = employeeId;
        this.name = name;
    }
}

module.exports = SupportEmployee;
