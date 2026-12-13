class SMSNotification {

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
            type: 'SMS',
            message: event.message
        });
    }


    // Send SMS
    async send(notification) {

        if (notification.type !== 'SMS') {
            throw new Error('Invalid SMS notification');
        }

        console.log(
            `[SMS] Customer ${notification.customerId}: ${notification.message}`
        );

        return true;
    }
}

module.exports = SMSNotification;