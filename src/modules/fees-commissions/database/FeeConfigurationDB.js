const { sql, pool } = require('../../../config/database');

async function create(fee) {
    await pool.request()
        .input('serviceId', sql.Int, fee.serviceId)
        .input('feeType', sql.VarChar(20), fee.feeType)
        .input('fixedAmount', sql.Decimal(18, 2), fee.fixedAmount)
        .input('percentage', sql.Decimal(5, 2), fee.percentage)
        .input('minFee', sql.Decimal(18, 2), fee.minFee)
        .input('maxFee', sql.Decimal(18, 2), fee.maxFee)
        .input('minAmount', sql.Decimal(18, 2), fee.minAmount)
        .input('maxAmount', sql.Decimal(18, 2), fee.maxAmount)
        .input('discountPercentage', sql.Decimal(5, 2), fee.discountPercentage)
        .input('commissionPercentage', sql.Decimal(5, 2), fee.commissionPercentage)
        .input('isActive', sql.Bit, fee.isActive)
        .input('effectiveFrom', sql.DateTime, fee.effectiveFrom)
        .input('effectiveTo', sql.DateTime, fee.effectiveTo)
        .query(`
            INSERT INTO FeeConfiguration (
                serviceId, feeType, fixedAmount, percentage,
                minFee, maxFee, minAmount, maxAmount,
                discountPercentage, commissionPercentage,
                isActive, effectiveFrom, effectiveTo
            )
            VALUES (
                @serviceId, @feeType, @fixedAmount, @percentage,
                @minFee, @maxFee, @minAmount, @maxAmount,
                @discountPercentage, @commissionPercentage,
                @isActive, @effectiveFrom, @effectiveTo
            )
        `);
}

async function getById(feeConfigId) {
    const result = await pool.request()
        .input('feeConfigId', sql.Int, feeConfigId)
        .query(`
            SELECT *
            FROM FeeConfiguration
            WHERE feeConfigId = @feeConfigId
        `);

    return result.recordset[0];
}

async function getActiveByServiceId(serviceId) {
    const result = await pool.request()
        .input('serviceId', sql.Int, serviceId)
        .query(`
            SELECT *
            FROM FeeConfiguration
            WHERE serviceId = @serviceId
              AND isActive = 1
              AND effectiveFrom <= GETDATE()
              AND (
                  effectiveTo IS NULL
                  OR effectiveTo > GETDATE()
              )
        `);

    return result.recordset;
}

async function update(fee) {
    await pool.request()
        .input('feeConfigId', sql.Int, fee.feeConfigId)
        .input('serviceId', sql.Int, fee.serviceId)
        .input('feeType', sql.VarChar(20), fee.feeType)
        .input('fixedAmount', sql.Decimal(18, 2), fee.fixedAmount)
        .input('percentage', sql.Decimal(5, 2), fee.percentage)
        .input('minFee', sql.Decimal(18, 2), fee.minFee)
        .input('maxFee', sql.Decimal(18, 2), fee.maxFee)
        .input('minAmount', sql.Decimal(18, 2), fee.minAmount)
        .input('maxAmount', sql.Decimal(18, 2), fee.maxAmount)
        .input('discountPercentage', sql.Decimal(5, 2), fee.discountPercentage)
        .input('commissionPercentage', sql.Decimal(5, 2), fee.commissionPercentage)
        .input('isActive', sql.Bit, fee.isActive)
        .input('effectiveFrom', sql.DateTime, fee.effectiveFrom)
        .input('effectiveTo', sql.DateTime, fee.effectiveTo)
        .query(`
            UPDATE FeeConfiguration
            SET serviceId = @serviceId,
                feeType = @feeType,
                fixedAmount = @fixedAmount,
                percentage = @percentage,
                minFee = @minFee,
                maxFee = @maxFee,
                minAmount = @minAmount,
                maxAmount = @maxAmount,
                discountPercentage = @discountPercentage,
                commissionPercentage = @commissionPercentage,
                isActive = @isActive,
                effectiveFrom = @effectiveFrom,
                effectiveTo = @effectiveTo
            WHERE feeConfigId = @feeConfigId
        `);
}

module.exports = {
    create,
    getById,
    getActiveByServiceId,
    update
};