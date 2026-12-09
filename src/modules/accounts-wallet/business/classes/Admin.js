
class Admin {
    constructor({
        adminId = null,
        name
    }) {
        if (!name || !name.trim()) {
            throw new Error('Admin name is required');
        }

        this.adminId = adminId;
        this.name = name;
    }
}

module.exports = Admin;
