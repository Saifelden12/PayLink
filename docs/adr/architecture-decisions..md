# PayLink Phase 2 — Architecture decisions

These three records describe the current implementation. The file paths below start at the project root.

## ADR-001 — Architecture style

**Status** — Accepted

**Problem** — A bill payment involves several parts of PayLink. We need to check the customer, calculate a fee, hold funds, contact the biller and update the payment. We wanted to keep these responsibilities separate while making it easy to run the system.

| Option | Advantage | Trade-off |
| --- | --- | --- |
| Modular monolith | We can run the six modules together and follow a payment through the code in one application. | We deploy the modules together. A failure that stops the application affects all six. |
| Microservices architecture | We could deploy and scale each module independently as a separate service. | We would need to manage more deployments and handle network delays and failures between services. |

**Decision** — We chose a modular monolith. The six modules are Accounts and Wallet, Biller Catalog, Payment Processing, Fees and Commissions, Biller Integration, and Notifications. Reconciliation belongs to Biller Integration.

`src/paylink.js` starts the application and connects the modules. In `src/docker-compose.yml`, the `paylink` service runs all six. The database and mock billers run separately.

**Consequence** — We can follow the full payment flow in one place. We also have to run another copy of the whole application if we want more capacity for just one module.

## ADR-002 — How modules communicate

**Status** — Accepted

**Problem** — Payment Processing needs some results immediately. For example, it needs the fee before it can calculate the total amount to hold. Other work, such as sending a payment notification, can take time even after we know the payment result.

| Option | Advantage | Trade-off |
| --- | --- | --- |
| Direct function calls | The caller gets the result or error in the same flow. This makes it easy to follow the order of payment steps. | When the caller waits for a slow operation, the request takes longer. |
| Send work through a message broker or event bus | The caller could continue while Notifications or Reconciliation processes the work. | We would need to track unfinished work, handle retries and prevent duplicate processing. |

**Decision** — We use direct function calls inside the application. Modules expose functions through their `index.js` files. During startup, the application also passes functions from one module to another. Most calls that read or write data use `await`, so the caller waits for the result.

### Calls in the current code

| Caller | Module called | What the call does |
| --- | --- | --- |
| Accounts and Wallet | Payment Processing | Wallet top-ups call `createPayment()`. Refunds call `getPayment()` to check the original payment. |
| Payment Processing | Accounts and Wallet | Fraud checks call `getCustomer()`. Payment steps call `getWalletBalance()`, `createHold()`, `createLedgerEntry()` and `releaseHold()`. |
| Payment Processing | Fees and Commissions | `calculateFee()` returns the service fee. `calculateCommission()` calculates the agent's share. |
| Fees and Commissions | Biller Catalog | `getService()` checks the service when a fee configuration is created or updated. |
| Payment Processing | Biller Integration | `sendPayment()` sends a bill payment through the selected biller adapter. |
| Biller Integration | Payment Processing | `getPaymentWithBiller()` loads the payment and biller. `transitionPayment()` requests a change in payment state. |
| Payment Processing | Notifications | `sendPaymentNotifications()` sends a payment update through the registered channels. |
| Reconciliation within Biller Integration | Payment Processing | `getPaymentsByBillerAndDate()` gets the payments to compare with the settlement data. |

**Consequence** — Notifications uses Observer internally. It starts the channel updates together and waits for their results with `Promise.allSettled()`. Payment Processing still waits for the notification call. Similarly, a reconciliation request waits for the comparison and returns the report with HTTP `201`. Neither operation currently runs through a separate queue.

**Code references** — Under `src/modules/`, see `payment-processing/business/use-cases/paymentUseCases.js`, `biller-integration/index.js`, `notifications/business/classes/NotificationSubject.js` and `biller-integration/presentation/controllers/ReconciliationController.js`.

## ADR-003 — Data ownership

**Status** — Accepted

**Problem** — A payment refers to a customer, a wallet and a biller service. We need to link these records while making it clear which module is responsible for changing each one.

| Option | Advantage | Trade-off |
| --- | --- | --- |
| One shared database with module-owned tables | We can use foreign keys and joins while keeping writes in the module responsible for each table. | A change to a shared column can break a query in another module. |
| A separate database for each module | Each module has more control over changes to its own data. | Looking up a payment with its biller would require extra calls or a separate copy of some data. |

**Decision** — We use one SQL Server database. The owner of a table is the module whose database code creates or updates its records. This is a rule we follow in the code. Some queries read tables across module boundaries.

| Owning module | Tables written by the module |
| --- | --- |
| Accounts and Wallet | `Users`, `Customer`, `Agent`, `Admin`, `SupportEmployee`, `Wallet`, `WalletHold`, `LedgerEntry`, `Refund` |
| Biller Catalog | `Biller`, `BillerService`, `ServiceRequiredField` |
| Payment Processing | `Payment` |
| Fees and Commissions | `FeeConfiguration`, `Commission` |
| Notifications | `Notification` |
| Biller Integration | `Reconciliation`, `ReconciliationItem` |

The initial schema also defines `AuditLog` and `CustomerStatusAction`. We found no module writing to either table, so their ownership is still unclear.

**Consequence** — Payment Processing asks Accounts and Wallet to create a hold. It does not write to `WalletHold` itself. However, `PaymentDB.js` joins `Payment` with `Customer` for fraud checks and with `BillerService` and `Biller` for biller lookups. We need to check those queries when changing the related tables.

**Code references** — See `src/migrations/initial_schema.js`, the `database/` folder in each module and `src/modules/payment-processing/database/PaymentDB.js`.

---

## Architecture analysis

### Performance

Our target is 100 payments per second for 60 seconds, or 6,000 payments in total. Direct calls let Payment Processing get the fee and wallet balance without sending a network request to another PayLink module. The database and the biller still take time to respond. Notification channels run together, but a slow channel can delay the payment response. We would measure completed payments each second against the mock billers and record how long the notification step takes. The target comes from NFR-2 and is not a measured result.

### Availability

All six modules run in the same application and depend on one database. If the application stops, all six become unavailable. A failure in one notification channel has a smaller effect. The other channels can finish, and the payment code can handle the failed result. NFR-3 gives us a separate test for biller failures. We would stop one mock biller and check whether all valid payments to the remaining healthy billers still succeed.

### Modifiability

NFR-4 asks us to keep changes for a new biller inside Biller Integration and configuration. Each adapter handles its own request and response format. We register its class and environment variable prefix in `BillerRegistry.js`. Both `index.js` and `BillerIntegrationController.js` call `BillerAdapterFactory.createAll()`, so neither needs its own list of billers. The use case receives the resulting adapters and looks up the requested biller by name.

This works when the adapter only needs a base URL and an API key. TopUpNet also expects a callback URL, which the factory currently leaves out. We would test the settings passed to each adapter and check that adding a biller leaves Payment Processing unchanged.

The quality targets are listed in `docs/requirments.md` under NFR-2, NFR-3 and NFR-4.
