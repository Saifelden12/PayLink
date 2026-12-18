
exports.up = async function (knex) {
    await knex.raw(`

        -- 1. USERS
        CREATE TABLE Users (
            userId INT IDENTITY(1,1) PRIMARY KEY,
            userType VARCHAR(20) NOT NULL,

            CONSTRAINT CK_Users_Type
                CHECK (userType IN ('Customer', 'Agent')),

            CONSTRAINT UQ_Users_Id_Type
                UNIQUE (userId, userType)
        );

        -- 2. CUSTOMER
        CREATE TABLE Customer (
            customerId INT IDENTITY(1,1) PRIMARY KEY,
            userId INT NOT NULL UNIQUE,
            userType VARCHAR(20) NOT NULL DEFAULT 'Customer',
            name VARCHAR(100) NOT NULL,
            phone VARCHAR(20) NOT NULL UNIQUE,
            verificationLevel VARCHAR(30),
            status VARCHAR(20) NOT NULL,

            CONSTRAINT CK_Customer_UserType
                CHECK (userType = 'Customer'),

            FOREIGN KEY (userId, userType)
                REFERENCES Users(userId, userType)
        );

        -- 3. AGENT
        CREATE TABLE Agent (
            agentId INT IDENTITY(1,1) PRIMARY KEY,
            userId INT NOT NULL UNIQUE,
            userType VARCHAR(20) NOT NULL DEFAULT 'Agent',
            name VARCHAR(100) NOT NULL,
            shopName VARCHAR(100),

            CONSTRAINT CK_Agent_UserType
                CHECK (userType = 'Agent'),

            FOREIGN KEY (userId, userType)
                REFERENCES Users(userId, userType)
        );

        -- 4. ADMIN
        CREATE TABLE Admin (
            adminId INT IDENTITY(1,1) PRIMARY KEY,
            name VARCHAR(100) NOT NULL
        );

        -- 5. SUPPORT EMPLOYEE
        CREATE TABLE SupportEmployee (
            employeeId INT IDENTITY(1,1) PRIMARY KEY,
            name VARCHAR(100) NOT NULL
        );

        -- 6. WALLET
        CREATE TABLE Wallet (
            walletId INT IDENTITY(1,1) PRIMARY KEY,
            userId INT NOT NULL UNIQUE,
            currency VARCHAR(10) NOT NULL DEFAULT 'EGP',

            FOREIGN KEY (userId) REFERENCES Users(userId)
        );

        -- 7. BILLER
        CREATE TABLE Biller (
            billerId INT IDENTITY(1,1) PRIMARY KEY,
            adminId INT NOT NULL,
            name VARCHAR(100) NOT NULL,
            status VARCHAR(20) NOT NULL,

            FOREIGN KEY (adminId) REFERENCES Admin(adminId)
        );

        -- 8. BILLER SERVICE
        CREATE TABLE BillerService (
            serviceId INT IDENTITY(1,1) PRIMARY KEY,
            billerId INT NOT NULL,
            adminId INT NOT NULL,
            name VARCHAR(100) NOT NULL,
            minAmount DECIMAL(18,2),
            maxAmount DECIMAL(18,2),
            status VARCHAR(20) NOT NULL,

            FOREIGN KEY (billerId) REFERENCES Biller(billerId),
            FOREIGN KEY (adminId) REFERENCES Admin(adminId),

            CONSTRAINT CK_Service_Amount
                CHECK (
                    minAmount IS NULL
                    OR maxAmount IS NULL
                    OR minAmount <= maxAmount
                )
        );

        -- 9. SERVICE REQUIRED FIELD
        CREATE TABLE ServiceRequiredField (
            fieldId INT IDENTITY(1,1) PRIMARY KEY,
            serviceId INT NOT NULL,
            fieldName VARCHAR(100) NOT NULL,
            fieldType VARCHAR(30),
            validationRule VARCHAR(255),

            FOREIGN KEY (serviceId)
                REFERENCES BillerService(serviceId)
        );

        -- 10. PAYMENT
        CREATE TABLE Payment (
            paymentId INT IDENTITY(1,1) PRIMARY KEY,
            customerId INT NOT NULL,
            walletId INT NOT NULL,
            serviceId INT NULL,
            agentId INT NULL,
            fee DECIMAL(18,2) NOT NULL DEFAULT 0,

            [type] VARCHAR(20) NOT NULL,
            idempotencyKey VARCHAR(100) NULL,

            billerReference VARCHAR(150),
            amount DECIMAL(18,2) NOT NULL,
            totalAmount DECIMAL(18,2) NOT NULL,

            status VARCHAR(30) NOT NULL,
            [date] DATETIME2 NOT NULL DEFAULT GETDATE(),

            FOREIGN KEY (customerId) REFERENCES Customer(customerId),
            FOREIGN KEY (walletId) REFERENCES Wallet(walletId),
            FOREIGN KEY (serviceId) REFERENCES BillerService(serviceId),
            FOREIGN KEY (agentId) REFERENCES Agent(agentId),

            CONSTRAINT CK_Payment_Type
                CHECK ([type] IN ('BILL_PAYMENT', 'TOP_UP')),

            CONSTRAINT CK_Payment_Amount
                CHECK (amount > 0 AND totalAmount >= 0),

            CONSTRAINT CK_Payment_Service
                CHECK (
                    ([type] = 'BILL_PAYMENT' AND serviceId IS NOT NULL)
                    OR
                    ([type] = 'TOP_UP' AND serviceId IS NULL)
                )
        );

        CREATE UNIQUE INDEX UX_Payment_IdempotencyKey
        ON Payment(idempotencyKey)
        WHERE idempotencyKey IS NOT NULL;

        -- 11. WALLET HOLD
        CREATE TABLE WalletHold (
            holdId INT IDENTITY(1,1) PRIMARY KEY,
            walletId INT NOT NULL,
            paymentId INT NOT NULL,
            amount DECIMAL(18,2) NOT NULL,
            status VARCHAR(20) NOT NULL,
            createdAt DATETIME2 NOT NULL DEFAULT GETDATE(),
            releasedAt DATETIME2 NULL,

            FOREIGN KEY (walletId) REFERENCES Wallet(walletId),
            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId),

            CONSTRAINT CK_WalletHold_Amount
                CHECK (amount > 0)
        );

        -- 12. LEDGER ENTRY
        CREATE TABLE LedgerEntry (
            entryId INT IDENTITY(1,1) PRIMARY KEY,
            walletId INT NOT NULL,
            paymentId INT NULL,
            amount DECIMAL(18,2) NOT NULL,
            [type] VARCHAR(30) NOT NULL,
            [date] DATETIME2 NOT NULL DEFAULT GETDATE(),

            FOREIGN KEY (walletId) REFERENCES Wallet(walletId),
            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId)
        );

        -- 13. REFUND
        CREATE TABLE Refund (
            refundId INT IDENTITY(1,1) PRIMARY KEY,
            paymentId INT NOT NULL,
            customerId INT NOT NULL,
            employeeId INT NULL,
            amount DECIMAL(18,2) NOT NULL,
            reason VARCHAR(MAX),
            status VARCHAR(30) NOT NULL,

            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId),
            FOREIGN KEY (customerId) REFERENCES Customer(customerId),
            FOREIGN KEY (employeeId) REFERENCES SupportEmployee(employeeId),

            CONSTRAINT CK_Refund_Amount
                CHECK (amount > 0)
        );

        -- 14. COMMISSION
        CREATE TABLE Commission (
            commissionId INT IDENTITY(1,1) PRIMARY KEY,
            paymentId INT NOT NULL UNIQUE,
            agentId INT NOT NULL,
            amount DECIMAL(18,2) NOT NULL,

            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId),
            FOREIGN KEY (agentId) REFERENCES Agent(agentId)
        );

        -- 15. FEE CONFIGURATION
        CREATE TABLE FeeConfiguration (
            feeConfigId INT IDENTITY(1,1) PRIMARY KEY,
            serviceId INT NOT NULL,
            feeType VARCHAR(20) NOT NULL,
            fixedAmount DECIMAL(18,2) NULL,
            percentage DECIMAL(8,4) NULL,
            minFee DECIMAL(18,2) NULL,
            maxFee DECIMAL(18,2) NULL,
            isActive BIT NOT NULL DEFAULT 1,
            effectiveFrom DATETIME2 NOT NULL,
            effectiveTo DATETIME2 NULL,

            FOREIGN KEY (serviceId)
                REFERENCES BillerService(serviceId),

            CONSTRAINT CK_FeeConfiguration_Type
                CHECK (feeType IN ('FIXED', 'PERCENTAGE', 'MIXED'))
        );

        -- 16. NOTIFICATION
        CREATE TABLE Notification (
            notificationId INT IDENTITY(1,1) PRIMARY KEY,
            customerId INT NOT NULL,
            paymentId INT NULL,
            [type] VARCHAR(30) NOT NULL,
            message VARCHAR(MAX) NOT NULL,
            status VARCHAR(20) NOT NULL,
            retryCount INT NOT NULL DEFAULT 0,
            createdAt DATETIME2 NOT NULL DEFAULT GETDATE(),
            sentAt DATETIME2 NULL,

            FOREIGN KEY (customerId) REFERENCES Customer(customerId),
            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId)
        );

        -- 17. RECONCILIATION
        CREATE TABLE Reconciliation (
            reconciliationId INT IDENTITY(1,1) PRIMARY KEY,
            billerId INT NOT NULL,
            [date] DATE NOT NULL,
            status VARCHAR(30) NOT NULL,

            FOREIGN KEY (billerId) REFERENCES Biller(billerId)
        );

        -- 18. RECONCILIATION ITEM
        CREATE TABLE ReconciliationItem (
            itemId INT IDENTITY(1,1) PRIMARY KEY,
            reconciliationId INT NOT NULL,
            paymentId INT NULL,
            billerReference VARCHAR(150),
            expectedAmount DECIMAL(18,2) NULL,
            actualAmount DECIMAL(18,2) NULL,
            status VARCHAR(30) NOT NULL,
            difference DECIMAL(18,2) NULL,

            FOREIGN KEY (reconciliationId)
                REFERENCES Reconciliation(reconciliationId),

            FOREIGN KEY (paymentId)
                REFERENCES Payment(paymentId)
        );

        -- 19. AUDIT LOG
        CREATE TABLE AuditLog (
            logId INT IDENTITY(1,1) PRIMARY KEY,
            paymentId INT NULL,
            adminId INT NULL,
            employeeId INT NULL,
            customerId INT NULL,
            action VARCHAR(100) NOT NULL,
            [date] DATETIME2 NOT NULL DEFAULT GETDATE(),

            FOREIGN KEY (paymentId) REFERENCES Payment(paymentId),
            FOREIGN KEY (adminId) REFERENCES Admin(adminId),
            FOREIGN KEY (employeeId) REFERENCES SupportEmployee(employeeId),
            FOREIGN KEY (customerId) REFERENCES Customer(customerId)
        );

        -- 20. CUSTOMER STATUS ACTION
        CREATE TABLE CustomerStatusAction (
            statusActionId INT IDENTITY(1,1) PRIMARY KEY,
            customerId INT NOT NULL,
            employeeId INT NOT NULL,
            action VARCHAR(50) NOT NULL,
            [date] DATETIME2 NOT NULL DEFAULT GETDATE(),

            FOREIGN KEY (customerId) REFERENCES Customer(customerId),
            FOREIGN KEY (employeeId) REFERENCES SupportEmployee(employeeId)
        );

    `);
};


exports.down = async function (knex) {
    await knex.raw(`

        DROP TABLE IF EXISTS CustomerStatusAction;
        DROP TABLE IF EXISTS AuditLog;
        DROP TABLE IF EXISTS ReconciliationItem;
        DROP TABLE IF EXISTS Notification;
        DROP TABLE IF EXISTS FeeConfiguration;
        DROP TABLE IF EXISTS Commission;
        DROP TABLE IF EXISTS Refund;
        DROP TABLE IF EXISTS LedgerEntry;
        DROP TABLE IF EXISTS WalletHold;
        DROP TABLE IF EXISTS Payment;
        DROP TABLE IF EXISTS ServiceRequiredField;
        DROP TABLE IF EXISTS Reconciliation;
        DROP TABLE IF EXISTS BillerService;
        DROP TABLE IF EXISTS Biller;
        DROP TABLE IF EXISTS Wallet;
        DROP TABLE IF EXISTS SupportEmployee;
        DROP TABLE IF EXISTS Agent;
        DROP TABLE IF EXISTS Customer;
        DROP TABLE IF EXISTS Admin;
        DROP TABLE IF EXISTS Users;

    `);
};
