
// Knex supplies the transaction and selects the configured SQL Server database.
exports.up = async function (knex) {
    await knex.raw(`
        -- Track generated IDs for safe rollback.
        CREATE TABLE PayLinkSeedRows (
            tableName VARCHAR(40) NOT NULL,
            rowId INT NOT NULL,
            PRIMARY KEY (tableName, rowId)
        );

        -- 1. USERS

        DECLARE @SaifUserId INT;
        DECLARE @OmarUserId INT;
        DECLARE @MohamedUserId INT;

        DECLARE @SaifCustomerId INT;
        DECLARE @OmarCustomerId INT;
        DECLARE @MohamedAgentId INT;
        DECLARE @KhaledAdminId INT;
        DECLARE @AhmedEmployeeId INT;

        INSERT INTO Users (userType)
        OUTPUT 'Users', INSERTED.userId INTO PayLinkSeedRows (tableName, rowId)
        VALUES ('Customer');
        SET @SaifUserId = SCOPE_IDENTITY();

        INSERT INTO Users (userType)
        OUTPUT 'Users', INSERTED.userId INTO PayLinkSeedRows (tableName, rowId)
        VALUES ('Customer');
        SET @OmarUserId = SCOPE_IDENTITY();

        INSERT INTO Users (userType)
        OUTPUT 'Users', INSERTED.userId INTO PayLinkSeedRows (tableName, rowId)
        VALUES ('Agent');
        SET @MohamedUserId = SCOPE_IDENTITY();


        -- 2. CUSTOMERS

        INSERT INTO Customer (userId, name, phone, verificationLevel, status)
        OUTPUT 'Customer', INSERTED.customerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifUserId, 'Saif', '01000000001', 'Verified', 'Active');
        SET @SaifCustomerId = SCOPE_IDENTITY();

        INSERT INTO Customer (userId, name, phone, verificationLevel, status)
        OUTPUT 'Customer', INSERTED.customerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@OmarUserId, 'Omar', '01000000002', 'Verified', 'Active');
        SET @OmarCustomerId = SCOPE_IDENTITY();


        -- 3. ADMIN

        INSERT INTO Admin (name)
        OUTPUT 'Admin', INSERTED.adminId INTO PayLinkSeedRows (tableName, rowId)
        VALUES ('Khaled');
        SET @KhaledAdminId = SCOPE_IDENTITY();


        -- 4. SUPPORT EMPLOYEE

        INSERT INTO SupportEmployee (name)
        OUTPUT 'SupportEmployee', INSERTED.employeeId INTO PayLinkSeedRows (tableName, rowId)
        VALUES ('Ahmed');
        SET @AhmedEmployeeId = SCOPE_IDENTITY();


        -- 5. AGENT

        INSERT INTO Agent (userId, name, shopName)
        OUTPUT 'Agent', INSERTED.agentId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@MohamedUserId, 'Mohamed', 'Mohamed Shop');
        SET @MohamedAgentId = SCOPE_IDENTITY();


        -- 6. WALLETS

        DECLARE @SaifWalletId INT;
        DECLARE @OmarWalletId INT;
        DECLARE @MohamedWalletId INT;

        INSERT INTO Wallet (userId, currency)
        OUTPUT 'Wallet', INSERTED.walletId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifUserId, 'EGP');
        SET @SaifWalletId = SCOPE_IDENTITY();

        INSERT INTO Wallet (userId, currency)
        OUTPUT 'Wallet', INSERTED.walletId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@OmarUserId, 'EGP');
        SET @OmarWalletId = SCOPE_IDENTITY();

        INSERT INTO Wallet (userId, currency)
        OUTPUT 'Wallet', INSERTED.walletId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@MohamedUserId, 'EGP');
        SET @MohamedWalletId = SCOPE_IDENTITY();


        -- 7. BILLERS

        DECLARE @ElectroBillerId INT;
        DECLARE @AquaBillerId INT;
        DECLARE @TopUpBillerId INT;
        DECLARE @NetBillerId INT;

        INSERT INTO Biller (adminId, name, status)
        OUTPUT 'Biller', INSERTED.billerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@KhaledAdminId, 'ElectroCo', 'Active');
        SET @ElectroBillerId = SCOPE_IDENTITY();

        INSERT INTO Biller (adminId, name, status)
        OUTPUT 'Biller', INSERTED.billerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@KhaledAdminId, 'AquaCo', 'Active');
        SET @AquaBillerId = SCOPE_IDENTITY();

        INSERT INTO Biller (adminId, name, status)
        OUTPUT 'Biller', INSERTED.billerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@KhaledAdminId, 'TopUpNet', 'Active');
        SET @TopUpBillerId = SCOPE_IDENTITY();

        INSERT INTO Biller (adminId, name, status)
        OUTPUT 'Biller', INSERTED.billerId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@KhaledAdminId, 'NetCo', 'Active');
        SET @NetBillerId = SCOPE_IDENTITY();


        -- 8. BILLER SERVICES

        DECLARE @ElectricityServiceId INT;
        DECLARE @WaterServiceId INT;
        DECLARE @MobileServiceId INT;
        DECLARE @InternetServiceId INT;

        INSERT INTO BillerService (billerId, adminId, name, minAmount, maxAmount, status)
        OUTPUT 'BillerService', INSERTED.serviceId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@ElectroBillerId, @KhaledAdminId, 'Electricity bills', 1, 10000, 'Active');
        SET @ElectricityServiceId = SCOPE_IDENTITY();

        INSERT INTO BillerService (billerId, adminId, name, minAmount, maxAmount, status)
        OUTPUT 'BillerService', INSERTED.serviceId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@AquaBillerId, @KhaledAdminId, 'Water bills', 1, 10000, 'Active');
        SET @WaterServiceId = SCOPE_IDENTITY();

        INSERT INTO BillerService (billerId, adminId, name, minAmount, maxAmount, status)
        OUTPUT 'BillerService', INSERTED.serviceId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@TopUpBillerId, @KhaledAdminId, 'Mobile top-up', 1, 5000, 'Active');
        SET @MobileServiceId = SCOPE_IDENTITY();

        INSERT INTO BillerService (billerId, adminId, name, minAmount, maxAmount, status)
        OUTPUT 'BillerService', INSERTED.serviceId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@NetBillerId, @KhaledAdminId, 'Internet bills', 1, 10000, 'Active');
        SET @InternetServiceId = SCOPE_IDENTITY();


        -- 9. FEE CONFIGURATION

        DECLARE @EffectiveFrom DATETIME2 = GETDATE();

        INSERT INTO FeeConfiguration (serviceId, feeType, fixedAmount, isActive, effectiveFrom)
        OUTPUT 'FeeConfiguration', INSERTED.feeConfigId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@ElectricityServiceId, 'FIXED', 2.50, 1, @EffectiveFrom);

        INSERT INTO FeeConfiguration (serviceId, feeType, fixedAmount, isActive, effectiveFrom)
        OUTPUT 'FeeConfiguration', INSERTED.feeConfigId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@WaterServiceId, 'FIXED', 2.50, 1, @EffectiveFrom);

        INSERT INTO FeeConfiguration (serviceId, feeType, percentage, minFee, isActive, effectiveFrom)
        OUTPUT 'FeeConfiguration', INSERTED.feeConfigId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@MobileServiceId, 'PERCENTAGE', 1.5, 1, 1, @EffectiveFrom);

        INSERT INTO FeeConfiguration (serviceId, feeType, fixedAmount, minAmount, maxAmount, isActive, effectiveFrom)
        OUTPUT 'FeeConfiguration', INSERTED.feeConfigId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@InternetServiceId, 'TIERED', 2, 0, 200, 1, @EffectiveFrom);

        INSERT INTO FeeConfiguration (serviceId, feeType, fixedAmount, minAmount, maxAmount, isActive, effectiveFrom)
        OUTPUT 'FeeConfiguration', INSERTED.feeConfigId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@InternetServiceId, 'TIERED', 4, 200, NULL, 1, @EffectiveFrom);


        -- 10. TOP-UP PAYMENTS

        DECLARE @SaifTopUpPaymentId INT;
        DECLARE @OmarTopUpPaymentId INT;

        INSERT INTO Payment (customerId, walletId, serviceId, agentId, fee, [type],
                             idempotencyKey, amount, totalAmount, status)
        OUTPUT 'Payment', INSERTED.paymentId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifCustomerId, @SaifWalletId, NULL, NULL, 0, 'TOP_UP',
                'SEED-SAIF-TOPUP-001', 1000, 1000, 'Completed');
        SET @SaifTopUpPaymentId = SCOPE_IDENTITY();

        INSERT INTO Payment (customerId, walletId, serviceId, agentId, fee, [type],
                             idempotencyKey, amount, totalAmount, status)
        OUTPUT 'Payment', INSERTED.paymentId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@OmarCustomerId, @OmarWalletId, NULL, NULL, 0, 'TOP_UP',
                'SEED-OMAR-TOPUP-001', 1000, 1000, 'Completed');
        SET @OmarTopUpPaymentId = SCOPE_IDENTITY();


        -- 11. SAIF BILL PAYMENT

        DECLARE @SaifBillPaymentId INT;

        INSERT INTO Payment (customerId, walletId, serviceId, agentId, fee, [type],
                             idempotencyKey, billerReference, amount, totalAmount, status)
        OUTPUT 'Payment', INSERTED.paymentId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifCustomerId, @SaifWalletId, @ElectricityServiceId, NULL, 2.50, 'BILL_PAYMENT',
                'SEED-SAIF-ELEC-001', 'ELEC-SF-001', 97.50, 100, 'Completed');
        SET @SaifBillPaymentId = SCOPE_IDENTITY();


        -- 12. LEDGER ENTRIES

        INSERT INTO LedgerEntry (walletId, paymentId, amount, [type])
        OUTPUT 'LedgerEntry', INSERTED.entryId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifWalletId, @SaifTopUpPaymentId, 1000, 'CREDIT');

        INSERT INTO LedgerEntry (walletId, paymentId, amount, [type])
        OUTPUT 'LedgerEntry', INSERTED.entryId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@OmarWalletId, @OmarTopUpPaymentId, 1000, 'CREDIT');

        INSERT INTO LedgerEntry (walletId, paymentId, amount, [type])
        OUTPUT 'LedgerEntry', INSERTED.entryId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifWalletId, @SaifBillPaymentId, 100, 'DEBIT');


        -- 13. WALLET HOLD

        INSERT INTO WalletHold (walletId, paymentId, amount, status, createdAt, releasedAt)
        OUTPUT 'WalletHold', INSERTED.holdId INTO PayLinkSeedRows (tableName, rowId)
        VALUES (@SaifWalletId, @SaifBillPaymentId, 100, 'Released', GETDATE(), GETDATE());
    `);
};


exports.down = async function (knex) {
    const tables = [
        ['WalletHold', 'holdId'],
        ['LedgerEntry', 'entryId'],
        ['Payment', 'paymentId'],
        ['FeeConfiguration', 'feeConfigId'],
        ['BillerService', 'serviceId'],
        ['Biller', 'billerId'],
        ['Wallet', 'walletId'],
        ['Agent', 'agentId'],
        ['SupportEmployee', 'employeeId'],
        ['Admin', 'adminId'],
        ['Customer', 'customerId'],
        ['Users', 'userId']
    ];

    for (const [table, key] of tables) {
        const ids = knex('PayLinkSeedRows')
            .select('rowId')
            .where('tableName', table);

        await knex(table)
            .whereIn(key, ids)
            .del();
    }

    await knex.schema.dropTable('PayLinkSeedRows');
};
