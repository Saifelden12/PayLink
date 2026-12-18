
exports.up = async function (knex) {
    await knex.schema.alterTable('Customer', function (table) {
        table.dateTime('blockedUntil').nullable();
    });
};

exports.down = async function (knex) {
    await knex.schema.alterTable('Customer', function (table) {
        table.dropColumn('blockedUntil');
    });
};
