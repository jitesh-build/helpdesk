const crypto = require('crypto');
const logger = require('../utils/logger');

/**
 * Minimal in-process event bus.
 *
 * - Services publish domain events ("ticket.created", ...) and know nothing about
 *   what reacts to them. Handlers subscribe independently.
 * - publish() awaits every handler but isolates failures with Promise.allSettled:
 *   a failing handler is logged and NEVER fails the user's request.
 * - Subscribe to '*' to receive every event (used by the activity log).
 *
 * To scale out, replace the body of publish() with a push to a durable queue
 * (BullMQ / SQS / Kafka) - services and handlers stay unchanged.
 */
class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  subscribe(type, fn, name = fn.name || 'anonymous') {
    const list = this.handlers.get(type) || [];
    list.push({ name, fn });
    this.handlers.set(type, list);
    return () => this.handlers.set(type, (this.handlers.get(type) || []).filter((h) => h.fn !== fn));
  }

  async publish(type, payload) {
    const event = { id: crypto.randomUUID(), type, payload, occurredAt: new Date() };
    const targets = [...(this.handlers.get(type) || []), ...(this.handlers.get('*') || [])];

    const results = await Promise.allSettled(
      targets.map(async (h) => {
        await h.fn(event);
      })
    );

    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        logger.error(`Event handler "${targets[i].name}" failed for ${type}:`, result.reason);
      }
    });

    return event;
  }

  clear() {
    this.handlers.clear();
  }
}

const eventBus = new EventBus();

module.exports = eventBus;
module.exports.EventBus = EventBus;
