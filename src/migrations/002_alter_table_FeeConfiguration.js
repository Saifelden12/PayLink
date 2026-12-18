exports.up = async function (knex) {

await knex.raw(`
    DECLARE @constraintName NVARCHAR(128);
    DECLARE @sql NVARCHAR(MAX);

    SELECT @constraintName = name
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.FeeConfiguration')
      AND definition LIKE '%feeType%';

    IF @constraintName IS NOT NULL
    BEGIN
        SET @sql = N'ALTER TABLE dbo.FeeConfiguration DROP CONSTRAINT '
                   + QUOTENAME(@constraintName);

        EXEC sp_executesql @sql;
    END;

    ALTER TABLE dbo.FeeConfiguration
    ADD CONSTRAINT CK_FeeConfiguration_FeeType
    CHECK (
        feeType IN (
            'FIXED',
            'PERCENTAGE',
            'MIXED',
            'TIERED',
            'PROMOTION'
        )
    );
`);

    await knex.schema.alterTable('FeeConfiguration', table => {
        table.decimal('minAmount', 18, 2).nullable();
        table.decimal('maxAmount', 18, 2).nullable();
        table.decimal('discountPercentage', 5, 2).nullable();
        table.decimal('commissionPercentage', 5, 2)
            .notNullable().defaultTo(0);
    });

    await knex.raw(`
        ALTER TABLE dbo.FeeConfiguration
        ADD CONSTRAINT CK_FeeConfiguration_Amounts
        CHECK (
            (minAmount IS NULL OR minAmount >= 0)
            AND (maxAmount IS NULL OR maxAmount >= 0)
            AND (
                maxAmount IS NULL
                OR minAmount IS NULL
                OR maxAmount > minAmount
            )
        );

        ALTER TABLE dbo.FeeConfiguration
        ADD CONSTRAINT CK_FeeConfiguration_Percentages
        CHECK (
            discountPercentage BETWEEN 0 AND 100
            AND commissionPercentage BETWEEN 0 AND 100
        );
    `);
};

exports.down = async function (knex) {

    await knex.raw(`
        IF EXISTS (
            SELECT 1 FROM dbo.FeeConfiguration
            WHERE feeType IN ('TIERED', 'PROMOTION')
        )
        THROW 50001, 'Cannot rollback while new fee types exist.', 1;

        ALTER TABLE dbo.FeeConfiguration
        DROP CONSTRAINT CK_FeeConfiguration_Amounts;

        ALTER TABLE dbo.FeeConfiguration
        DROP CONSTRAINT CK_FeeConfiguration_Percentages;

        ALTER TABLE dbo.FeeConfiguration
        DROP CONSTRAINT CK_FeeConfiguration_FeeType;
    `);

    await knex.schema.alterTable('FeeConfiguration', table => {
        table.dropColumn(
            'minAmount',
            'maxAmount',
            'discountPercentage',
            'commissionPercentage'
        );
    });

    await knex.raw(`
        ALTER TABLE dbo.FeeConfiguration
        ADD CONSTRAINT CK_FeeConfiguration_FeeType
        CHECK (
            feeType IN ('FIXED', 'PERCENTAGE', 'MIXED')
        );
    `);
};