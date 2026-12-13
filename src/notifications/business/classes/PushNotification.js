class PushNotification {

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
            type: 'PUSH',
            message: event.message
        });
    }


    // Send Push Notification
    async send(notification) {

        if (notification.type !== 'PUSH') {
            throw new Error('Invalid Push notification');
        }

        console.log(
            `[PUSH] Customer ${notification.customerId}: ${notification.message}`
        );

        return true;
    }
}

module.exports = PushNotification;