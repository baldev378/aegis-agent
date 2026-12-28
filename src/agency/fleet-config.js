export class FleetConfig {
  constructor(clients = []) {
    this.clients = new Map();
    for (const c of clients) {
      this.registerClient(c);
    }
  }

  registerClient(client) {
    const record = {
      strictVisualLock: true,
      ...client
    };
    this.clients.set(record.clientId, record);
    return record;
  }

  getClient(clientId) {
    return this.clients.get(clientId);
  }

  listClients() {
    return Array.from(this.clients.values());
  }

  get totalMonthlyRetainerValue() {
    let total = 0;
    for (const client of this.clients.values()) {
      total += (client.monthlyRetainerUsd || 0);
    }
    return total;
  }
}

export default FleetConfig;
