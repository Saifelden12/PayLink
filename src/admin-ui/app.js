
// ============================================================
// PAYLINK ADMIN UI - PHASE 2
// Vanilla JavaScript - No frameworks / No external libraries
// API configuration matches PayLink Phase 2 Compact API Spec
// ============================================================

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE = {
    baseUrl: "paylink_api_base_url",
    history: "paylink_request_history",
    theme: "paylink_theme"
};

const state = {
    page: "dashboard",
    history: [],
    healthTimer: null,
    lastResponse: null
};

// ============================================================
// 1. HELPERS: FIELD AND ENDPOINT CONFIGURATION
// ============================================================

function f(name, type = "text", required = false, options = [], extra = {}) {
    return { name, type, required, options, ...extra };
}

function ep(title, method, path, fields = [], params = []) {
    return { title, method, path, fields, params };
}

// ============================================================
// 2. NAVIGATION
// Only documented API modules are included.
// ============================================================

const navigation = [
    {
        title: "People",
        items: [
            ["Customers", "customers", "♧"],
            ["Agents", "agents", "♟"],
            ["Admins", "admins", "⚑"],
            ["Support Employees", "supportEmployees", "☏"]
        ]
    },
    {
        title: "Wallets & Ledger",
        items: [
            ["Wallets", "wallets", "▣"],
            ["Wallet Holds", "walletHolds", "◷"],
            ["Ledger Entries", "ledgerEntries", "≋"]
        ]
    },
    {
        title: "Billers & Services",
        items: [
            ["Billers", "billers", "▤"],
            ["Biller Services", "billerServices", "▧"],
            ["Required Fields", "requiredFields", "☷"]
        ]
    },
    {
        title: "Payments",
        items: [
            ["Payments", "payments", "⇄"],
            ["Refunds", "refunds", "↶"]
        ]
    },
    {
        title: "Integration",
        items: [
            ["Biller Integration", "integration", "⌁"],
            ["Reconciliation", "reconciliation", "⇌"]
        ]
    },
    {
        title: "Finance",
        items: [
            ["Fee Configuration", "fees", "％"],
            ["Commissions", "commissions", "◈"]
        ]
    },
    {
        title: "Support",
        items: [
            ["Notifications", "notifications", "♧"]
        ]
    },
    {
        title: "Workflow",
        items: [
            ["Payment Workflow", "workflow", "⇢"],
            ["Calculators", "calculators", "∑"]
        ]
    }
];

// ============================================================
// 3. API ENDPOINT CONFIGURATION
// Paths and request bodies follow the supplied API spec.
// ============================================================

const endpointConfig = {

    dashboard: [],

    // --------------------------------------------------------
    // CUSTOMERS
    // No GET /api/customers list endpoint exists.
    // --------------------------------------------------------

    customers: [
        ep("Create customer", "POST", "/api/customers", [
            f("name", "text", true),
            f("phone", "text", true),
            f("status", "text", true),
            f("verificationLevel")
        ]),

        ep("Get customer", "GET", "/api/customers/:customerId", [], [
            "customerId"
        ]),

        ep("Update customer", "PUT", "/api/customers/:customerId", [
            f("name"),
            f("phone"),
            f("status"),
            f("verificationLevel")
        ], ["customerId"])
    ],

    // --------------------------------------------------------
    // AGENTS
    // --------------------------------------------------------

    agents: [
        ep("Create agent", "POST", "/api/agents", [
            f("name", "text", true),
            f("shopName")
        ]),

        ep("Get agent", "GET", "/api/agents/:agentId", [], [
            "agentId"
        ]),

        ep("Update agent", "PUT", "/api/agents/:agentId", [
            f("name"),
            f("shopName")
        ], ["agentId"])
    ],

    // --------------------------------------------------------
    // ADMINS
    // --------------------------------------------------------

    admins: [
        ep("Create admin", "POST", "/api/admins", [
            f("name", "text", true)
        ]),

        ep("Get admin", "GET", "/api/admins/:adminId", [], [
            "adminId"
        ]),

        ep("Update admin", "PUT", "/api/admins/:adminId", [
            f("name")
        ], ["adminId"])
    ],

    // --------------------------------------------------------
    // SUPPORT EMPLOYEES
    // --------------------------------------------------------

    supportEmployees: [
        ep("Create support employee", "POST", "/api/support-employees", [
            f("name", "text", true)
        ]),

        ep("Get support employee", "GET", "/api/support-employees/:employeeId", [], [
            "employeeId"
        ]),

        ep("Update support employee", "PUT", "/api/support-employees/:employeeId", [
            f("name")
        ], ["employeeId"])
    ],

    // --------------------------------------------------------
    // WALLETS
    // --------------------------------------------------------

    wallets: [
        ep("Create wallet", "POST", "/api/wallets", [
            f("userId", "number", true, [], { min: 1, step: 1 }),
            f("currency", "text")
        ]),

        ep("Get wallet", "GET", "/api/wallets/:walletId", [], [
            "walletId"
        ]),

        ep("Get wallet balance", "GET", "/api/wallets/:walletId/balance", [], [
            "walletId"
        ]),

        ep("Top up wallet", "POST", "/api/wallets/top-up", [
            f("walletId", "number", true, [], { min: 1, step: 1 }),
            f("customerId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0.000001 }),
            f("idempotencyKey")
        ]),

        ep("Create wallet hold", "POST", "/api/wallets/holds", [
            f("walletId", "number", true, [], { min: 1, step: 1 }),
            f("paymentId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0.000001 })
        ])
    ],

    // --------------------------------------------------------
    // WALLET HOLDS
    // --------------------------------------------------------

    walletHolds: [
        ep("Get hold", "GET", "/api/wallets/holds/:holdId", [], [
            "holdId"
        ]),

        ep("Release hold", "PATCH", "/api/wallets/holds/:holdId/release", [], [
            "holdId"
        ]),

        ep("Update hold status", "PATCH", "/api/wallets/holds/:holdId/status", [
            f("status", "text", true)
        ], ["holdId"])
    ],

    // --------------------------------------------------------
    // LEDGER ENTRIES
    // --------------------------------------------------------

    ledgerEntries: [
        ep("Create ledger entry", "POST", "/api/ledger-entries", [
            f("walletId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0.000001 }),
            f("type", "text", true),
            f("paymentId", "number", false, [], { min: 1, step: 1 }),
            f("date", "date")
        ]),

        ep("Get wallet ledger", "GET", "/api/ledger-entries/wallet/:walletId", [], [
            "walletId"
        ]),

        ep("Get ledger entry", "GET", "/api/ledger-entries/:entryId", [], [
            "entryId"
        ])
    ],

    // --------------------------------------------------------
    // BILLERS
    // --------------------------------------------------------

    billers: [
        ep("Create biller", "POST", "/api/billers", [
            f("adminId", "number", true, [], { min: 1, step: 1 }),
            f("name", "text", true),
            f("status", "select", false, ["ACTIVE", "DISABLED"])
        ]),

        ep("List billers", "GET", "/api/billers"),

        ep("Get biller", "GET", "/api/billers/:billerId", [], [
            "billerId"
        ]),

        ep("Update biller", "PUT", "/api/billers/:billerId", [
            f("adminId", "number", false, [], { min: 1, step: 1 }),
            f("name"),
            f("status", "select", false, ["ACTIVE", "DISABLED"])
        ], ["billerId"]),

        ep("Update biller status", "PATCH", "/api/billers/:billerId/status", [
            f("status", "select", true, ["ACTIVE", "DISABLED"])
        ], ["billerId"])
    ],

    // --------------------------------------------------------
    // BILLER SERVICES
    // --------------------------------------------------------

    billerServices: [
        ep("Create service", "POST", "/api/biller-services", [
            f("billerId", "number", true, [], { min: 1, step: 1 }),
            f("adminId", "number", true, [], { min: 1, step: 1 }),
            f("name", "text", true),
            f("minAmount", "number", true, [], { min: 0 }),
            f("maxAmount", "number", true, [], { min: 0 }),
            f("status", "select", false, ["ACTIVE", "DISABLED"])
        ]),

        ep("List services", "GET", "/api/biller-services"),

        ep("Get service", "GET", "/api/biller-services/:serviceId", [], [
            "serviceId"
        ]),

        ep("Get services by biller", "GET", "/api/biller-services/biller/:billerId", [], [
            "billerId"
        ]),

        ep("Update service", "PUT", "/api/biller-services/:serviceId", [
            f("billerId", "number", false, [], { min: 1, step: 1 }),
            f("adminId", "number", false, [], { min: 1, step: 1 }),
            f("name"),
            f("minAmount", "number", false, [], { min: 0 }),
            f("maxAmount", "number", false, [], { min: 0 }),
            f("status", "select", false, ["ACTIVE", "DISABLED"])
        ], ["serviceId"]),

        ep("Update service status", "PATCH", "/api/biller-services/:serviceId/status", [
            f("status", "select", true, ["ACTIVE", "DISABLED"])
        ], ["serviceId"])
    ],

    // --------------------------------------------------------
    // REQUIRED FIELDS
    // --------------------------------------------------------

    requiredFields: [
        ep("Create required field", "POST", "/api/required-fields", [
            f("serviceId", "number", true, [], { min: 1, step: 1 }),
            f("fieldName", "text", true),
            f("fieldType", "text", true),
            f("validationRule")
        ]),

        ep("Get required fields by service", "GET", "/api/required-fields/service/:serviceId", [], [
            "serviceId"
        ]),

        ep("Get required field", "GET", "/api/required-fields/:fieldId", [], [
            "fieldId"
        ]),

        ep("Update required field", "PUT", "/api/required-fields/:fieldId", [
            f("serviceId", "number", false, [], { min: 1, step: 1 }),
            f("fieldName"),
            f("fieldType"),
            f("validationRule")
        ], ["fieldId"]),

        ep("Delete required field", "DELETE", "/api/required-fields/:fieldId", [], [
            "fieldId"
        ])
    ],

    // --------------------------------------------------------
    // PAYMENTS
    // --------------------------------------------------------

    payments: [
        ep("Create payment", "POST", "/api/payments", [
            f("customerId", "number", true, [], { min: 1, step: 1 }),
            f("walletId", "number", true, [], { min: 1, step: 1 }),
            f("type", "select", true, ["BILL_PAYMENT", "TOP_UP"]),
            f("amount", "number", true, [], { min: 0.000001 }),
            f("serviceId", "number", false, [], { min: 1, step: 1 }),
            f("agentId", "number", false, [], { min: 1, step: 1 }),
            f("idempotencyKey"),
            f("billerReference")
        ]),

        ep("List payments", "GET", "/api/payments"),

        ep("Get payment", "GET", "/api/payments/:paymentId", [], [
            "paymentId"
        ]),

        ep("Get customer payments", "GET", "/api/payments/customer/:customerId", [], [
            "customerId"
        ]),

        ep("Get wallet payments", "GET", "/api/payments/wallet/:walletId", [], [
            "walletId"
        ]),

        ep("Get payments by status", "GET", "/api/payments/status/:status", [], [
            "status"
        ]),

        ep("Transition payment", "PATCH", "/api/payments/:paymentId/transition", [
            f("action", "select", true, [
                "holdFunds",
                "reject",
                "sendToBiller",
                "complete",
                "confirmTopUp",
                "fail",
                "markUnknown",
                "refund"
            ])
        ], ["paymentId"])
    ],

    // --------------------------------------------------------
    // REFUNDS
    // --------------------------------------------------------

    refunds: [
        ep("Create refund", "POST", "/api/refunds", [
            f("paymentId", "number", true, [], { min: 1, step: 1 }),
            f("customerId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0.000001 }),
            f("reason", "text", true),
            f("employeeId", "number", false, [], { min: 1, step: 1 })
        ]),

        ep("Get refunds by payment", "GET", "/api/refunds/payment/:paymentId", [], [
            "paymentId"
        ]),

        ep("Get refund", "GET", "/api/refunds/:refundId", [], [
            "refundId"
        ]),

        ep("Complete refund", "PATCH", "/api/refunds/:refundId/complete", [], [
            "refundId"
        ]),

        ep("Fail refund", "PATCH", "/api/refunds/:refundId/fail", [], [
            "refundId"
        ]),

        ep("Assign refund employee", "PATCH", "/api/refunds/:refundId/employee", [
            f("employeeId", "number", true, [], { min: 1, step: 1 })
        ], ["refundId"])
    ],

    // --------------------------------------------------------
    // BILLER INTEGRATION
    // --------------------------------------------------------

    integration: [
        ep("Inquire bill", "POST", "/api/biller-integration/inquire/:billerName", [
            f("meterNumber"),
            f("accountNumber")
        ], ["billerName"]),

        ep("Send payment to biller", "POST", "/api/biller-integration/payments/:paymentId/send", [
            f("meterNumber"),
            f("accountNumber"),
            f("phoneNumber")
        ], ["paymentId"]),

        ep("Retry payment", "POST", "/api/biller-integration/payments/:paymentId/retry", [
            f("attemptNumber", "number", false, [], { min: 1, step: 1 }),
            f("meterNumber"),
            f("accountNumber"),
            f("phoneNumber")
        ], ["paymentId"]),

        ep("Handle biller callback", "POST", "/api/biller-integration/callbacks/:billerName", [
            f("status", "select", true, ["SUCCESS", "FAILED"])
        ], ["billerName"]),

        ep("Create NetCo batch", "POST", "/api/biller-integration/netco/batch", [
            f("payments", "json", true)
        ]),

        ep("Process NetCo batch results", "POST", "/api/biller-integration/netco/batch/results", [
            f("resultData", "textarea", true)
        ])
    ],

    // --------------------------------------------------------
    // RECONCILIATIONS
    // --------------------------------------------------------

    reconciliation: [
        ep("Create reconciliation", "POST", "/api/reconciliations", [
            f("billerId", "number", true, [], { min: 1, step: 1 }),
            f("date", "date", true),
            f("settlementData", "json", true)
        ]),

        ep("List reconciliations", "GET", "/api/reconciliations"),

        ep("Get reconciliations by biller", "GET", "/api/reconciliations/biller/:billerId", [], [
            "billerId"
        ]),

        ep("Get reconciliation report", "GET", "/api/reconciliations/:reconciliationId/report", [], [
            "reconciliationId"
        ]),

        ep("Get reconciliation", "GET", "/api/reconciliations/:reconciliationId", [], [
            "reconciliationId"
        ])
    ],

    // --------------------------------------------------------
    // FEES
    // --------------------------------------------------------

    fees: [
        ep("Create fee configuration", "POST", "/api/fees", [
            f("serviceId", "number", true, [], { min: 1, step: 1 }),
            f("feeType", "select", true, [
                "FIXED", "PERCENTAGE", "MIXED", "TIERED", "PROMOTION"
            ]),
            f("fixedAmount", "number"),
            f("percentage", "number"),
            f("minFee", "number"),
            f("maxFee", "number"),
            f("minAmount", "number"),
            f("maxAmount", "number"),
            f("discountPercentage", "number"),
            f("commissionPercentage", "number"),
            f("isActive", "checkbox"),
            f("effectiveFrom", "date"),
            f("effectiveTo", "date")
        ]),

        ep("Calculate fee", "POST", "/api/fees/calculate", [
            f("serviceId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0.000001 })
        ]),

        ep("Get fee configuration", "GET", "/api/fees/:feeConfigId", [], [
            "feeConfigId"
        ]),

        ep("Update fee configuration", "PUT", "/api/fees/:feeConfigId", [
            f("serviceId", "number", false, [], { min: 1, step: 1 }),
            f("feeType", "select", false, [
                "FIXED", "PERCENTAGE", "MIXED", "TIERED", "PROMOTION"
            ]),
            f("fixedAmount", "number"),
            f("percentage", "number"),
            f("minFee", "number"),
            f("maxFee", "number"),
            f("minAmount", "number"),
            f("maxAmount", "number"),
            f("discountPercentage", "number"),
            f("commissionPercentage", "number"),
            f("isActive", "checkbox"),
            f("effectiveFrom", "date"),
            f("effectiveTo", "date")
        ], ["feeConfigId"])
    ],

    // --------------------------------------------------------
    // COMMISSIONS
    // --------------------------------------------------------

    commissions: [
        ep("Create commission", "POST", "/api/commissions", [
            f("paymentId", "number", true, [], { min: 1, step: 1 }),
            f("agentId", "number", true, [], { min: 1, step: 1 }),
            f("amount", "number", true, [], { min: 0 })
        ]),

        ep("Calculate commission", "POST", "/api/commissions/calculate", [
            f("amount", "number", true, [], { min: 0.000001 }),
            f("commissionPercentage", "number", true, [], { min: 0 })
        ]),

        ep("Get commissions by payment", "GET", "/api/commissions/payment/:paymentId", [], [
            "paymentId"
        ]),

        ep("Get commissions by agent", "GET", "/api/commissions/agent/:agentId", [], [
            "agentId"
        ]),

        ep("Get commission", "GET", "/api/commissions/:commissionId", [], [
            "commissionId"
        ])
    ],

    // --------------------------------------------------------
    // NOTIFICATIONS
    // --------------------------------------------------------

    notifications: [
        ep("Create notification", "POST", "/api/notifications", [
            f("customerId", "number", true, [], { min: 1, step: 1 }),
            f("type", "select", true, ["SMS", "EMAIL", "PUSH"]),
            f("message", "textarea", true),
            f("paymentId", "number", false, [], { min: 1, step: 1 })
        ]),

        ep("Create and send notification", "POST", "/api/notifications/send", [
            f("customerId", "number", true, [], { min: 1, step: 1 }),
            f("type", "select", true, ["SMS", "EMAIL", "PUSH"]),
            f("message", "textarea", true),
            f("paymentId", "number", false, [], { min: 1, step: 1 })
        ]),

        ep("Get customer notifications", "GET", "/api/notifications/customer/:customerId", [], [
            "customerId"
        ]),

        ep("Get notification", "GET", "/api/notifications/:notificationId", [], [
            "notificationId"
        ]),

        ep("Send notification", "POST", "/api/notifications/:notificationId/send", [], [
            "notificationId"
        ]),

        ep("Retry notification", "POST", "/api/notifications/:notificationId/retry", [], [
            "notificationId"
        ])
    ]
};

// ============================================================
// 4. API CLIENT
// ============================================================

function getBaseUrl() {
    return (
        localStorage.getItem(STORAGE.baseUrl) ||
        "http://localhost:5000"
    ).replace(/\/+$/, "");
}

function setBaseUrl(value) {
    const normalized = String(value || "").trim().replace(/\/+$/, "");

    if (!/^https?:\/\/.+/i.test(normalized)) {
        throw new Error("Base URL must start with http:// or https://");
    }

    localStorage.setItem(STORAGE.baseUrl, normalized);
}

function getHistory() {
    try {
        const value = JSON.parse(
            localStorage.getItem(STORAGE.history) || "[]"
        );

        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}

function saveHistory(items) {
    state.history = items.slice(0, 50);
    localStorage.setItem(STORAGE.history, JSON.stringify(state.history));
}

async function apiRequest({ method = "GET", path, body, headers = {} }) {
    const url = `${getBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
    const startedAt = Date.now();

    const options = {
        method: method.toUpperCase(),
        headers: { ...headers }
    };

    if (body !== undefined && !["GET", "HEAD"].includes(options.method)) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(url, options);
        const rawText = await response.text();

        let responseData;

        try {
            responseData = rawText ? JSON.parse(rawText) : null;
        } catch {
            responseData = rawText;
        }

        const duration = Date.now() - startedAt;

        const item = {
            id: crypto.randomUUID
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random()}`,
            method: options.method,
            path,
            url,
            body: body ?? null,
            status: response.status,
            ok: response.ok,
            duration,
            time: new Date().toISOString(),
            response: responseData
        };

        saveHistory([item, ...getHistory()]);

        const result = {
            ok: response.ok,
            status: response.status,
            data: responseData,
            duration,
            url
        };

        state.lastResponse = result;
        return result;

    } catch (error) {
        const item = {
            id: `${Date.now()}-${Math.random()}`,
            method: options.method,
            path,
            url,
            body: body ?? null,
            status: "NETWORK ERROR",
            ok: false,
            duration: Date.now() - startedAt,
            time: new Date().toISOString(),
            response: { message: error.message }
        };

        saveHistory([item, ...getHistory()]);
        throw error;
    }
}

// Only /health is documented by the backend.
async function checkHealth() {
    try {
        const response = await fetch(`${getBaseUrl()}/health`, {
            method: "GET",
            signal: AbortSignal.timeout(4000)
        });

        return response.ok;
    } catch {
        return false;
    }
}

// ============================================================
// 5. UI HELPERS
// ============================================================

function el(tag, attributes = {}, children = []) {
    const node = document.createElement(tag);

    for (const [key, value] of Object.entries(attributes)) {
        if (key === "className") {
            node.className = value;
        } else if (key === "text") {
            node.textContent = value;
        } else if (key.startsWith("on") && typeof value === "function") {
            node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value !== undefined && value !== null) {
            node.setAttribute(key, String(value));
        }
    }

    for (const child of Array.isArray(children) ? children : [children]) {
        if (child === null || child === undefined) continue;

        node.append(
            child instanceof Node
                ? child
                : document.createTextNode(String(child))
        );
    }

    return node;
}

function toast(message, type = "success") {
    const container = $("#toastContainer");

    if (!container) return;

    const node = el("div", {
        className: `toast ${type === "error" ? "error" : ""}`,
        text: message
    });

    container.append(node);
    setTimeout(() => node.remove(), 3500);
}

function pretty(value) {
    if (typeof value === "string") {
        try {
            return JSON.stringify(JSON.parse(value), null, 2);
        } catch {
            return value;
        }
    }

    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

function responseMessage(data) {
    if (data === null || data === undefined) {
        return "Request completed.";
    }

    if (typeof data === "string") return data;

    return data.message || data.error || data.status || "Request completed.";
}

function showResponse(container, result, error = false) {
    const responseBox = el("div", {
        className: `response ${error || !result?.ok ? "error" : "success"}`
    });

    const header = el("div", { className: "response-header" }, [
        el("strong", {
            text: error
                ? "Request failed"
                : `HTTP ${result.status}`
        }),
        el("span", {
            text: `${result.duration ?? 0} ms`
        })
    ]);

    const responseData = error
        ? { message: result.message || String(result) }
        : result.data;

    const pre = el("pre", { text: pretty(responseData) });

    responseBox.append(header, pre);
    container.append(responseBox);
}

// ============================================================
// 6. DYNAMIC FORM GENERATOR
// ============================================================

function createField(field, initialValue = "") {
    const wrapper = el("div", { className: "field" });

    const label = el("label", { text: field.name });

    if (field.required) {
        label.append(el("span", {
            className: "required",
            text: " *"
        }));
    }

    let input;

    if (field.type === "select") {
        input = el("select");

        input.append(el("option", {
            value: "",
            text: "-- Select --"
        }));

        for (const option of field.options || []) {
            input.append(el("option", {
                value: option,
                text: option
            }));
        }

    } else if (field.type === "textarea" || field.type === "json") {
        input = el("textarea", {
            placeholder: field.type === "json"
                ? 'Example: [{"paymentId":1,"accountNumber":"123","amount":100}]'
                : `Enter ${field.name}`
        });

    } else {
        input = el("input", {
            type:
                field.type === "number" ? "number" :
                field.type === "date" ? "date" :
                field.type === "email" ? "email" :
                field.type === "checkbox" ? "checkbox" :
                field.type === "password" ? "password" : "text"
        });
    }

    input.name = field.name;
    input.dataset.fieldType = field.type;

    if (field.required) input.required = true;

    if (field.type === "number") {
        input.step = field.step ?? "any";

        if (field.min !== undefined) input.min = field.min;
    }

    if (field.type === "checkbox") {
        input.checked = Boolean(initialValue);
    } else {
        input.value = initialValue ?? "";
    }

    wrapper.append(label, input);
    return wrapper;
}

function readForm(form, fields, { partial = false } = {}) {
    const result = {};

    for (const field of fields || []) {
        const input = form.elements.namedItem(field.name);

        if (!input) continue;

        if (field.type === "checkbox") {
            if (input.checked) {
                result[field.name] = true;
            } else if (!partial) {
                result[field.name] = false;
            }

            continue;
        }

        const value = input.value.trim();

        if (!value) {
            if (field.required && !partial) {
                throw new Error(`${field.name} is required`);
            }

            continue;
        }

        if (field.type === "number") {
            const number = Number(value);

            if (!Number.isFinite(number)) {
                throw new Error(`${field.name} must be a valid number`);
            }

            if (field.min !== undefined && number < field.min) {
                throw new Error(`${field.name} must be at least ${field.min}`);
            }

            result[field.name] = number;

        } else if (field.type === "json") {
            try {
                result[field.name] = JSON.parse(value);
            } catch {
                throw new Error(`${field.name} must contain valid JSON`);
            }

        } else {
            result[field.name] = value;
        }
    }

    return result;
}

function replacePathParams(path, params) {
    let output = path;

    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === "") {
            throw new Error(`${key} is required in the URL`);
        }

        output = output.replace(
            `:${key}`,
            encodeURIComponent(value)
        );
    }

    return output;
}

// ============================================================
// 7. NAVIGATION
// ============================================================

function renderNavigation() {
    const root = $("#navigation");
    root.replaceChildren();

    for (const group of navigation) {
        const section = el("div", { className: "nav-group" });

        section.append(el("div", {
            className: "nav-group-title",
            text: group.title
        }));

        for (const [label, page, icon] of group.items) {
            section.append(el("button", {
                className: `nav-item ${state.page === page ? "active" : ""}`,
                onclick: () => navigate(page)
            }, [
                el("span", { text: icon }),
                document.createTextNode(label)
            ]));
        }

        root.append(section);
    }

    $$(".sidebar [data-page]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === state.page
        );
    });
}

function pageLabel(page) {
    if (page === "dashboard") return "Dashboard";

    for (const group of navigation) {
        const found = group.items.find(item => item[1] === page);

        if (found) return found[0];
    }

    return page;
}

function navigate(page) {
    state.page = page;

    renderNavigation();

    $("#pageTitle").textContent = pageLabel(page);
    $("#breadcrumb").textContent = pageLabel(page);

    $("#sidebar").classList.remove("open");

    if (page === "dashboard") {
        renderDashboard();
    } else if (page === "workflow") {
        renderWorkflow();
    } else if (page === "calculators") {
        renderCalculators();
    } else {
        renderResourcePage(page);
    }
}

// ============================================================
// 8. DASHBOARD
// ============================================================

function statCard(label, value, foot) {
    return el("div", { className: "card" }, [
        el("div", { className: "stat-label", text: label }),
        el("div", { className: "stat-value", text: value }),
        el("div", { className: "stat-foot", text: foot })
    ]);
}

async function renderDashboard() {
    const content = $("#content");
    content.replaceChildren();

    content.append(el("div", { className: "page-heading" }, [
        el("h2", { text: "System overview" }),
        el("p", {
            text: "PayLink Phase 2 API administration and testing dashboard."
        })
    ]));

    const stats = el("div", { className: "grid grid-4" });

    const cards = [
        ["API Base URL", getBaseUrl(), "Configured backend address"],
        ["Tracked Requests", String(getHistory().length), "Saved in this browser"],
        ["Available Modules", String(Object.keys(endpointConfig).length - 1), "Configured API modules"],
        ["API Status", "Checking...", "GET /health"]
    ];

    for (const [label, value, foot] of cards) {
        stats.append(statCard(label, value, foot));
    }

    content.append(stats);

    const quick = el("div", {
        className: "card",
        style: "margin-top:18px"
    });

    quick.append(el("h3", { text: "Quick actions" }));

    const quickGrid = el("div", { className: "grid grid-3" });

    for (const [label, page] of [
        ["Create a payment", "payments"],
        ["Manage wallets", "wallets"],
        ["Biller integration", "integration"],
        ["Manage customers", "customers"],
        ["Fee configuration", "fees"],
        ["Reconciliation", "reconciliation"]
    ]) {
        quickGrid.append(el("button", {
            className: "button secondary",
            text: label,
            onclick: () => navigate(page)
        }));
    }

    quick.append(quickGrid);
    content.append(quick);

    const recent = el("div", {
        className: "card",
        style: "margin-top:18px"
    });

    recent.append(el("h3", { text: "Recent API requests" }));
    recent.append(renderHistoryTable(getHistory().slice(0, 6)));

    content.append(recent);

    const connected = await checkHealth();

    if (state.page !== "dashboard") return;

    const apiStat = stats.children[3];

    apiStat.querySelector(".stat-value").textContent =
        connected ? "Online" : "Offline";

    apiStat.querySelector(".stat-value").className =
        `stat-value ${connected ? "text-success" : "text-danger"}`;
}

// ============================================================
// 9. KNOWN API ISSUES
// ============================================================

const knownIssues = {
    "Inquire bill":
        "Known issue: Controller forwards the entire request body. ElectroCo/AquaCo may expect a scalar meter/account number.",

    "Handle biller callback":
        "Known issue: Controller passes billerName where the use case expects a payment ID. Callback may fail.",

    "Create NetCo batch":
        "Known issue: Controller omits the NetCo biller name required by the integration service. The request is expected to fail.",

    "Process NetCo batch results":
        "Known issue: Same NetCo biller-name issue as batch creation. The request is expected to fail.",

    "Retry payment":
        "Known issue: attemptNumber is read by the controller but ignored by the use case.",

    "Create notification":
        "Known issue: Notifications router is mounted before express.json(). The request body may be undefined.",

    "Create and send notification":
        "Known issue: Notifications router is mounted before express.json(). The request body may be undefined."
};

function renderWarning(message) {
    return el("div", {
        className: "card",
        style: "margin-bottom:12px;border-left:4px solid #d69e36"
    }, [
        el("strong", { text: "Known API issue" }),
        el("p", { text: message })
    ]);
}

// ============================================================
// 10. RESOURCE PAGES
// ============================================================

function renderResourcePage(page) {
    const content = $("#content");
    content.replaceChildren();

    const title = pageLabel(page);

    content.append(el("div", { className: "page-heading" }, [
        el("h2", { text: title }),
        el("p", {
            text: `Manage ${title.toLowerCase()} using the documented PayLink API endpoints.`
        })
    ]));

    if (page === "payments") {
        content.append(renderPaymentTools());
    }

    if (page === "wallets") {
        content.append(renderWalletBalanceTool());
    }

    const endpoints = endpointConfig[page] || [];

    if (!endpoints.length) {
        content.append(el("div", {
            className: "card empty-state",
            text: "No documented endpoints are available for this section."
        }));

        return;
    }

    const list = el("div", { className: "endpoint-list" });

    for (const endpoint of endpoints) {
        list.append(renderEndpointCard(endpoint));
    }

    content.append(list);
}

function renderEndpointCard(endpoint) {
    const card = el("div", { className: "card endpoint-card" });

    const header = el("div", { className: "endpoint-header" }, [
        el("h3", { text: endpoint.title }),
        el("span", {
            className: `method method-${endpoint.method}`,
            text: endpoint.method
        })
    ]);

    card.append(header);

    card.append(el("div", {
        className: "muted",
        text: endpoint.path,
        style: "font:11px monospace;margin-bottom:14px"
    }));

    if (knownIssues[endpoint.title]) {
        card.append(renderWarning(knownIssues[endpoint.title]));
    }

    const form = el("form", { className: "form-grid" });

    for (const param of endpoint.params || []) {
        form.append(createField(f(param, "text", true)));
    }

    for (const field of endpoint.fields || []) {
        const fieldNode = createField(field);

        if (
            endpoint.title === "Create payment" &&
            field.name === "serviceId"
        ) {
            fieldNode.dataset.conditionalService = "true";
        }

        form.append(fieldNode);
    }

    if (
        endpoint.method === "GET" &&
        endpoint.fields.length === 0 &&
        endpoint.params.length === 0
    ) {
        form.append(el("div", {
            className: "muted",
            text: "No parameters required."
        }));
    }

    const buttonRow = el("div", {
        className: "button-row field full"
    });

    const submit = el("button", {
        className: "button",
        type: "submit",
        text: "Send request"
    });

    buttonRow.append(submit);
    form.append(buttonRow);

    const responseHolder = el("div");

    form.addEventListener("submit", async event => {
        event.preventDefault();
        responseHolder.replaceChildren();

        try {
            submit.disabled = true;
            submit.textContent = "Sending...";

            const params = {};

            for (const param of endpoint.params || []) {
                params[param] = form.elements.namedItem(param)?.value.trim();
            }

            const path = replacePathParams(endpoint.path, params);

            let body;

            if (endpoint.method !== "GET" && endpoint.method !== "HEAD") {
                body = readForm(form, endpoint.fields, {
                    partial: ["PUT", "PATCH"].includes(endpoint.method)
                });

                // Payment rules:
                // BILL_PAYMENT requires serviceId.
                // TOP_UP must omit serviceId.

                if (endpoint.title === "Create payment") {
                    const type = body.type;

                    if (type === "BILL_PAYMENT" && !body.serviceId) {
                        throw new Error(
                            "serviceId is required for BILL_PAYMENT"
                        );
                    }

                    if (type === "TOP_UP") {
                        delete body.serviceId;
                    }
                }
            }

            const result = await apiRequest({
                method: endpoint.method,
                path,
                body
            });

            showResponse(responseHolder, result);

            toast(
                result.ok
                    ? responseMessage(result.data)
                    : `Request failed: HTTP ${result.status}`,
                result.ok ? "success" : "error"
            );

        } catch (error) {
            showResponse(responseHolder, {
                message: error.message
            }, true);

            toast(error.message, "error");

        } finally {
            submit.disabled = false;
            submit.textContent = "Send request";
        }
    });

    // Dynamic serviceId visibility for payment type.

    if (endpoint.title === "Create payment") {
        const paymentType = form.elements.namedItem("type");

        const serviceField = form.querySelector(
            '[data-conditional-service="true"]'
        );

        const serviceInput = serviceField.querySelector("input");

        const updateServiceVisibility = () => {
            const isBillPayment = paymentType.value === "BILL_PAYMENT";

            serviceField.classList.toggle("hidden", !isBillPayment);
            serviceInput.required = isBillPayment;

            if (!isBillPayment) {
                serviceInput.value = "";
            }
        };

        paymentType.addEventListener("change", updateServiceVisibility);
        updateServiceVisibility();
    }

    card.append(form, responseHolder);

    return card;
}

// ============================================================
// 11. WALLET BALANCE TOOL
// ============================================================

function renderWalletBalanceTool() {
    const card = el("div", {
        className: "card",
        style: "margin-bottom:16px"
    });

    card.append(el("h3", { text: "Wallet balance lookup" }));

    const form = el("form", { className: "form-grid" });

    form.append(
        createField(f("walletId", "number", true, [], {
            min: 1,
            step: 1
        }))
    );

    const resultArea = el("div", { className: "field full" });

    form.append(el("div", { className: "field full" },
        el("button", {
            className: "button",
            type: "submit",
            text: "Get balance"
        })
    ));

    form.addEventListener("submit", async event => {
        event.preventDefault();
        resultArea.replaceChildren();

        try {
            const id = form.elements.walletId.value.trim();

            if (!id) throw new Error("walletId is required");

            const result = await apiRequest({
                method: "GET",
                path: `/api/wallets/${encodeURIComponent(id)}/balance`
            });

            showResponse(resultArea, result);

        } catch (error) {
            showResponse(resultArea, {
                message: error.message
            }, true);
        }
    });

    card.append(form, resultArea);

    return card;
}

// ============================================================
// 12. PAYMENT LOOKUP TOOL
// ============================================================

function renderPaymentTools() {
    const card = el("div", {
        className: "card",
        style: "margin-bottom:16px"
    });

    card.append(el("h3", { text: "Payment lookup" }));

    const form = el("form", { className: "form-grid" });

    form.append(
        createField(f("paymentId", "number", true, [], {
            min: 1,
            step: 1
        }))
    );

    const resultArea = el("div", { className: "field full" });

    form.append(el("div", { className: "field full" },
        el("button", {
            className: "button",
            type: "submit",
            text: "Find payment"
        })
    ));

    form.addEventListener("submit", async event => {
        event.preventDefault();
        resultArea.replaceChildren();

        try {
            const id = form.elements.paymentId.value.trim();

            if (!id) throw new Error("paymentId is required");

            const result = await apiRequest({
                method: "GET",
                path: `/api/payments/${encodeURIComponent(id)}`
            });

            showResponse(resultArea, result);

        } catch (error) {
            showResponse(resultArea, {
                message: error.message
            }, true);
        }
    });

    card.append(form, resultArea);

    return card;
}

// ============================================================
// 13. CALCULATORS
// These call the real API calculation endpoints.
// ============================================================

function renderCalculators() {
    const content = $("#content");
    content.replaceChildren();

    content.append(el("div", { className: "page-heading" }, [
        el("h2", { text: "Financial calculators" }),
        el("p", {
            text: "Calculate fees and commissions using the actual PayLink API."
        })
    ]));

    // Fee calculation

    const feeCard = el("div", { className: "card" });

    feeCard.append(el("h3", { text: "Payment fee calculator" }));

    const feeForm = el("form", { className: "form-grid" });

    feeForm.append(
        createField(f("serviceId", "number", true, [], {
            min: 1,
            step: 1
        })),
        createField(f("amount", "number", true, [], {
            min: 0.000001
        }))
    );

    const feeOutput = el("div", { className: "field full" });

    feeForm.append(el("div", { className: "field full" },
        el("button", {
            className: "button",
            type: "submit",
            text: "Calculate fee"
        })
    ));

    feeForm.addEventListener("submit", async event => {
        event.preventDefault();
        feeOutput.replaceChildren();

        try {
            const data = readForm(feeForm, [
                f("serviceId", "number", true, [], { min: 1, step: 1 }),
                f("amount", "number", true, [], { min: 0.000001 })
            ]);

            const result = await apiRequest({
                method: "POST",
                path: "/api/fees/calculate",
                body: data
            });

            showResponse(feeOutput, result);

        } catch (error) {
            showResponse(feeOutput, {
                message: error.message
            }, true);
        }
    });

    feeCard.append(feeForm, feeOutput);

    // Commission calculation

    const commissionCard = el("div", { className: "card" });

    commissionCard.append(
        el("h3", { text: "Agent commission calculator" })
    );

    const commissionForm = el("form", { className: "form-grid" });

    commissionForm.append(
        createField(f("amount", "number", true, [], {
            min: 0.000001
        })),
        createField(f("commissionPercentage", "number", true, [], {
            min: 0
        }))
    );

    const commissionOutput = el("div", {
        className: "field full"
    });

    commissionForm.append(el("div", { className: "field full" },
        el("button", {
            className: "button",
            type: "submit",
            text: "Calculate commission"
        })
    ));

    commissionForm.addEventListener("submit", async event => {
        event.preventDefault();
        commissionOutput.replaceChildren();

        try {
            const data = readForm(commissionForm, [
                f("amount", "number", true, [], { min: 0.000001 }),
                f("commissionPercentage", "number", true, [], { min: 0 })
            ]);

            const result = await apiRequest({
                method: "POST",
                path: "/api/commissions/calculate",
                body: data
            });

            showResponse(commissionOutput, result);

        } catch (error) {
            showResponse(commissionOutput, {
                message: error.message
            }, true);
        }
    });

    commissionCard.append(commissionForm, commissionOutput);

    content.append(
        el("div", { className: "grid grid-2" }, [
            feeCard,
            commissionCard
        ])
    );
}

// ============================================================
// 14. PAYMENT WORKFLOW GUIDE
// No automatic execution.
// ============================================================

function renderWorkflow() {
    const content = $("#content");
    content.replaceChildren();

    content.append(el("div", { className: "page-heading" }, [
        el("h2", { text: "Payment workflow" }),
        el("p", {
            text: "Follow the documented PayLink Phase 2 payment lifecycle."
        })
    ]));

    const steps = [
        ["Create Admin", "POST /api/admins"],
        ["Create Biller", "POST /api/billers"],
        ["Create Biller Service", "POST /api/biller-services"],
        ["Create Required Fields", "POST /api/required-fields"],
        ["Configure Fee", "POST /api/fees"],
        ["Create Customer", "POST /api/customers"],
        ["Create Wallet", "POST /api/wallets"],
        ["Top Up Wallet", "POST /api/wallets/top-up"],
        ["Confirm Top Up", "PATCH /api/payments/:paymentId/transition — confirmTopUp"],
        ["Create Bill Payment", "POST /api/payments — type BILL_PAYMENT"],
        ["Hold Funds", "PATCH /api/payments/:paymentId/transition — holdFunds"],
        ["Send to Biller", "POST /api/biller-integration/payments/:paymentId/send"],
        ["Complete Payment", "PATCH /api/payments/:paymentId/transition — complete"],
        ["Optional: Agent", "POST /api/agents"],
        ["Create Commission", "POST /api/commissions"],
        ["Send Notification", "POST /api/notifications/send"]
    ];

    const card = el("div", { className: "card" });

    card.append(el("h3", {
        text: "Suggested execution order"
    }));

    steps.forEach(([title, description], index) => {
        card.append(el("div", {
            className: "workflow-step"
        }, [
            el("div", {
                className: "workflow-number",
                text: String(index + 1)
            }),
            el("div", {}, [
                el("strong", { text: title }),
                el("small", { text: description })
            ])
        ]));
    });

    card.append(el("p", {
        className: "muted",
        text: "Important: This is a guide only. Some operations depend on the current payment state. Always inspect the API response before proceeding."
    }));

    content.append(card);
}

// ============================================================
// 15. REQUEST HISTORY
// ============================================================

function renderHistoryTable(items) {
    if (!items.length) {
        return el("div", {
            className: "empty-state",
            text: "No requests yet."
        });
    }

    const wrapper = el("div", { className: "table-wrap" });
    const table = el("table");

    const thead = el("thead");
    const headerRow = el("tr");

    ["Method", "Path", "Status", "Duration", "Time"].forEach(label => {
        headerRow.append(el("th", { text: label }));
    });

    thead.append(headerRow);
    table.append(thead);

    const tbody = el("tbody");

    for (const item of items) {
        const row = el("tr");

        row.append(
            el("td", {}, el("span", {
                className: `method method-${item.method}`,
                text: item.method
            })),

            el("td", { text: item.path }),

            el("td", {}, el("span", {
                className: `pill ${item.ok ? "success" : "danger"}`,
                text: String(item.status)
            })),

            el("td", { text: `${item.duration} ms` }),

            el("td", {
                text: new Date(item.time).toLocaleString()
            })
        );

        tbody.append(row);
    }

    table.append(tbody);
    wrapper.append(table);

    return wrapper;
}

function renderHistoryDrawer() {
    const list = $("#historyList");
    list.replaceChildren();

    const history = getHistory();

    if (!history.length) {
        list.append(el("div", {
            className: "empty-state",
            text: "No saved requests."
        }));

        return;
    }

    for (const item of history) {
        const node = el("div", { className: "history-item" });

        node.append(
            el("strong", {
                text: `${item.method} ${item.path}`
            }),

            el("small", {
                text: `${item.status} · ${item.duration} ms · ${new Date(item.time).toLocaleString()}`
            })
        );

        const actions = el("div", { className: "button-row" });

        actions.append(
            el("button", {
                className: "small-button",
                text: "Replay",
                onclick: async () => {
                    try {
                        const result = await apiRequest({
                            method: item.method,
                            path: item.path,
                            body: item.body ?? undefined
                        });

                        toast(
                            `Replay completed: ${result.status}`,
                            result.ok ? "success" : "error"
                        );

                        renderHistoryDrawer();

                    } catch (error) {
                        toast(error.message, "error");
                    }
                }
            }),

            el("button", {
                className: "small-button secondary",
                text: "View response",
                onclick: () => openModal(
                    "Saved response",
                    pretty(item.response)
                )
            })
        );

        node.append(actions);
        list.append(node);
    }
}

function openHistory() {
    renderHistoryDrawer();

    $("#drawerBackdrop").classList.remove("hidden");
    $("#historyDrawer").classList.add("open");
}

function closeHistory() {
    $("#drawerBackdrop").classList.add("hidden");
    $("#historyDrawer").classList.remove("open");
}

// ============================================================
// 16. SETTINGS / MODAL
// ============================================================

function openModal(title, content) {
    $("#modalTitle").textContent = title;

    const holder = $("#modalContent");
    holder.replaceChildren();

    if (content instanceof Node) {
        holder.append(content);
    } else {
        holder.append(el("pre", { text: String(content) }));
    }

    $("#modalBackdrop").classList.remove("hidden");
}

function closeModal() {
    $("#modalBackdrop").classList.add("hidden");
}

function openSettings() {
    const form = el("form", { className: "form-grid" });

    form.append(
        createField(f("baseUrl", "text", true), getBaseUrl())
    );

    form.append(el("div", { className: "field full" },
        el("button", {
            className: "button",
            type: "submit",
            text: "Save settings"
        })
    ));

    form.addEventListener("submit", async event => {
        event.preventDefault();

        try {
            setBaseUrl(form.elements.baseUrl.value);

            $("#baseUrlInput").value = getBaseUrl();

            toast("API Base URL saved");

            closeModal();

            await updateConnectionStatus();
            navigate(state.page);

        } catch (error) {
            toast(error.message, "error");
        }
    });

    openModal("API Settings", form);
}

// ============================================================
// 17. CONNECTION STATUS / THEME
// ============================================================

async function updateConnectionStatus() {
    const online = await checkHealth();

    for (const selector of [
        "#connectionDot",
        "#topConnectionDot"
    ]) {
        const dot = $(selector);

        if (!dot) continue;

        dot.classList.toggle("online", online);
        dot.classList.toggle("offline", !online);
    }

    const text = $("#connectionText");

    if (text) {
        text.textContent = online
            ? "API Connected"
            : "API Unreachable";
    }
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    localStorage.setItem(STORAGE.theme, theme);

    $("#themeButton").textContent =
        theme === "dark" ? "☀" : "☾";
}

function toggleTheme() {
    const current = localStorage.getItem(STORAGE.theme) || "light";

    applyTheme(
        current === "light" ? "dark" : "light"
    );
}

// ============================================================
// 18. INITIALIZATION
// ============================================================

function bindEvents() {
    $("#historyButton").addEventListener("click", openHistory);

    $("#closeHistory").addEventListener("click", closeHistory);

    $("#drawerBackdrop").addEventListener("click", closeHistory);

    $("#clearHistory").addEventListener("click", () => {
        if (!confirm("Clear all saved request history?")) return;

        saveHistory([]);

        renderHistoryDrawer();

        toast("History cleared");
    });

    $("#settingsButton").addEventListener("click", openSettings);

    $("#closeModal").addEventListener("click", closeModal);

    $("#modalBackdrop").addEventListener("click", event => {
        if (event.target === $("#modalBackdrop")) {
            closeModal();
        }
    });

    $("#themeButton").addEventListener("click", toggleTheme);

    $("#saveBaseUrl").addEventListener("click", async () => {
        try {
            setBaseUrl($("#baseUrlInput").value);

            $("#baseUrlInput").value = getBaseUrl();

            toast("API Base URL saved");

            await updateConnectionStatus();

            navigate(state.page);

        } catch (error) {
            toast(error.message, "error");
        }
    });

    $("#menuButton").addEventListener("click", () => {
        $("#sidebar").classList.toggle("open");
    });

    $$(".sidebar [data-page]").forEach(button => {
        button.addEventListener("click", () => {
            navigate(button.dataset.page);
        });
    });
}

function init() {
    $("#baseUrlInput").value = getBaseUrl();

    const theme = localStorage.getItem(STORAGE.theme) || "light";

    applyTheme(theme);

    state.history = getHistory();

    bindEvents();

    renderNavigation();

    renderDashboard();

    updateConnectionStatus();

    state.healthTimer = setInterval(
        updateConnectionStatus,
        15000
    );
}

init();
