class EmailNotification {

    constructor(createAndSendNotification = null) {

        this.createAndSendNotification = createAndSendNotification;
    }


    // Observer Update
    async update(event) {

        if (!this.createAndSendNotification) {
            throw new Error('Notification use case is required');
        }

        return await this.createAndSendNotification({
            customerId: event.customerId,
            paymentId: event.paymentId,
            type: 'EMAIL',
            message: event.message
        });
    }


    // Send Email
    async send(notification) {

        if (notification.type !== 'EMAIL') {
            throw new Error('Invalid Email notification');
        }

        console.log(
            `[EMAIL] Customer ${notification.customerId}: ${notification.message}`
        );

        return true;
    }
}

module.exports = EmailNotification;