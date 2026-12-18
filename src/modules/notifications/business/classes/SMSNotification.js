
class SMSNotification {

    constructor(createAndSendNotification = null) {
        this.createAndSendNotification = createAndSendNotification;
    }

    // Default provider (replace with real SMS provider later)
    static provider = async (notification) => {
        console.log(
            `[SMS] Customer ${notification.customerId}: ${notification.message}`
        );

        return true;
    };

    // Configure SMS Provider
    static setProvider(provider) {

        if (typeof provider !== 'function') {
            throw new Error('SMS provider must be a function');
        }

        SMSNotification.provider = provider;
    }

    // Reset Provider
    static resetProvider() {

        SMSNotification.provider = async (notification) => {
            console.log(
                `[SMS] Customer ${notification.customerId}: ${notification.message}`
            );

            return true;
        };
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

        const result = await SMSNotification.provider(notification);

        if (result !== true) {
            throw new Error('SMS provider failed to send notification');
        }

        return true;
    }
}

module.exports = SMSNotification;
