class NotificationSubject {

    constructor() {
        this.observers = [];
    }


    // Subscribe Observer
    subscribe(observer) {

        if (!observer || typeof observer.update !== 'function') {
            throw new Error('Invalid notification observer');
        }

        if (!this.observers.includes(observer)) {
            this.observers.push(observer);
        }
    }


    // Unsubscribe Observer
    unsubscribe(observer) {

        this.observers = this.observers.filter(
            item => item !== observer
        );
    }


    // Notify All Observers
    async notify(event) {

        const results = await Promise.allSettled(
            this.observers.map(async observer =>
                observer.update(event)
            )
        );

        return results;
    }
}

module.exports = NotificationSubject;