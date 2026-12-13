class Notification {

    constructor({
        notificationId = null,
        customerId,
        paymentId = null,
        type,
        message,
        status = 'PENDING',
        retryCount = 0,
        createdAt = new Date(),
        sentAt = null
    }) {

        if (!customerId) {
            throw new Error('Customer ID is required');
        }

        if (!['SMS', 'EMAIL', 'PUSH'].includes(type)) {
            throw new Error('Invalid notification type');
        }

        if (!message || typeof message !== 'string' || !message.trim()) {
            throw new Error('Notification message is required');
        }

        if (!['PENDING', 'SENT', 'FAILED'].includes(status)) {
            throw new Error('Invalid notification status');
        }

        if (!Number.isInteger(retryCount) || retryCount < 0) {
            throw new Error('Invalid retry count');
        }

        this.notificationId = notificationId;
        this.customerId = customerId;
        this.paymentId = paymentId;
        this.type = type;
        this.message = message;
        this.status = status;
        this.retryCount = retryCount;
        this.createdAt = createdAt;
        this.sentAt = sentAt;
    }


    // Mark Notification As Sent
    markAsSent() {

        if (this.status !== 'PENDING') {
            throw new Error('Notification is not pending');
        }

        this.status = 'SENT';
        this.sentAt = new Date();
    }


    // Mark Notification As Failed
    markAsFailed() {

        if (this.status !== 'PENDING') {
            throw new Error('Notification is not pending');
        }

        this.status = 'FAILED';
    }


    // Check If Notification Can Be Retried
    canRetry() {

        return this.status === 'FAILED' &&
               this.retryCount < 3;
    }


    // Retry Notification
    retry() {

        if (!this.canRetry()) {
            throw new Error('Notification cannot be retried');
        }

        this.retryCount++;
        this.status = 'PENDING';
    }
}

module.exports = Notification;