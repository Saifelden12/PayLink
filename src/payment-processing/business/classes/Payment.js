
const InitiatedState = require('../states/InitiatedState');
const FundsHeldState = require('../states/FundsHeldState');
const SentToBillerState = require('../states/SentToBillerState');
const UnknownState = require('../states/UnknownState');
const CompletedState = require('../states/CompletedState');
const RejectedState = require('../states/RejectedState');
const FailedState = require('../states/FailedState');
const RefundedState = require('../states/RefundedState');

const states = {
    Initiated: InitiatedState,
    FundsHeld: FundsHeldState,
    SentToBiller: SentToBillerState,
    Unknown: UnknownState,
    Completed: CompletedState,
    Rejected: RejectedState,
    Failed: FailedState,
    Refunded: RefundedState
};

class Payment {
    constructor({
        paymentId = null,
        customerId,
        walletId,
        serviceId = null,
        agentId = null,
        fee = 0,
        type,
        idempotencyKey = null,
        billerReference = null,
        amount,
        totalAmount,
        status = 'Initiated',
        date = new Date()
    }) {
        if (!customerId || !walletId) {
            throw new Error('Customer ID and Wallet ID are required');
        }

        if (!['BILL_PAYMENT', 'TOP_UP'].includes(type)) {
            throw new Error('Invalid payment type');
        }

        if (type === 'BILL_PAYMENT' && !serviceId) {
            throw new Error('Service ID is required for bill payment');
        }

        if (type === 'TOP_UP' && serviceId !== null) {
            throw new Error('Top-up cannot have a service ID');
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            throw new Error('Payment amount must be greater than zero');
        }

        if (!Number.isFinite(Number(fee)) || Number(fee) < 0) {
            throw new Error('Payment fee cannot be negative');
        }

        this.paymentId = paymentId;
        this.customerId = customerId;
        this.walletId = walletId;
        this.serviceId = serviceId;
        this.agentId = agentId;
        this.fee = Number(fee);
        this.type = type;
        this.idempotencyKey = idempotencyKey;
        this.billerReference = billerReference;
        this.amount = Number(amount);
        this.totalAmount = totalAmount === undefined
            ? this.amount + this.fee
            : Number(totalAmount);
        this.date = date;

        this.setStateByStatus(status);
    }

    setState(state) {
        this.state = state;
    }

    setStateByStatus(status) {
        const StateClass = states[status];

        if (!StateClass) {
            throw new Error(`Invalid payment status: ${status}`);
        }

        this.state = new StateClass(this);
    }

    get status() {
        return this.state.getStatus();
    }

    holdFunds() {
        this.state.holdFunds();
    }

    reject() {
        this.state.reject();
    }

    sendToBiller() {
        this.state.sendToBiller();
    }

    complete() {
        this.state.complete();
    }

    fail() {
        this.state.fail();
    }

    markUnknown() {
        this.state.markUnknown();
    }

    refund() {
        this.state.refund();
    }
}

module.exports = Payment;
