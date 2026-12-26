/**
 * Agency Multi-Tenant Client Fleet Configuration
 */
export class FleetConfig {
  constructor(clients = []) {
    this.clients = new Map();
    for (const client of clients) {
      this.registerClient(client);
    }
  }

  registerClient(client) {
    if (!client.clientId || !client.repoUrl) {
      throw new Error('Agency client requires clientId and repoUrl');
    }

    const standard = client.regulatoryStandard || 'IS5568';
    const validStandards = ['IS5568', 'EAA2025', 'SECTION508', 'WCAG22'];

    if (!validStandards.includes(standard)) {
      throw new Error(`Unsupported standard: ${standard}. Must be one of ${validStandards.join(', ')}`);
    }

    this.clients.set(client.clientId, {
      clientId: client.clientId,
      clientName: client.clientName || client.clientId,
      repoUrl: client.repoUrl,
      branch: client.branch || 'main',
      regulatoryStandard: standard,
      strictVisualLock: client.strictVisualLock !== false,
      monthlyRetainerUsd: client.monthlyRetainerUsd || 500,
      contactEmail: client.contactEmail || null,
      autoOpenPR: client.autoOpenPR !== false
    });
  }

  getClient(clientId) {
    return this.clients.get(clientId);
  }

  listClients() {
    return Array.from(this.clients.values());
  }

  get totalMonthlyRetainerValue() {
    return Array.from(this.clients.values()).reduce((sum, c) => sum + c.monthlyRetainerUsd, 0);
  }
}
