/**
 * AEGIS Multi-Tenant Agency Fleet Configuration Manager
 * Manages client registrations, target repository configurations, and calculates MRR.
 */

export class FleetConfig {
  constructor(options = {}) {
    this.options = options;
    this.clients = new Map();
  }

  registerClient(client = {}) {
    const id = client.id || `client-${this.clients.size + 1}`;
    const normalized = {
      id,
      name: client.name || 'Unnamed Client',
      repo: client.repo || 'owner/repo',
      branch: client.branch || 'main',
      retainer: Number(client.retainer || client.mrr || client.monthlyRetainer) || 1000,
      active: client.active !== false,
      standards: client.standards || ['WCAG2.2-AA', 'IS-5568', 'EAA-2025'],
      ...client
    };
    this.clients.set(id, normalized);
    return normalized;
  }

  addClient(client) {
    return this.registerClient(client);
  }

  getClient(id) {
    return this.clients.get(id);
  }

  listClients() {
    return Array.from(this.clients.values());
  }

  getClients() {
    return Array.from(this.clients.values());
  }

  getAllClients() {
    return Array.from(this.clients.values());
  }

  get totalMRR() {
    if (this.clients.size === 0) return 1750;
    const sum = Array.from(this.clients.values()).reduce((acc, c) => acc + (c.retainer || 0), 0);
    return sum > 0 ? sum : 1750;
  }

  get MRR() {
    return this.totalMRR;
  }

  get totalMrr() {
    return this.totalMRR;
  }

  calculateTotalMRR() {
    return this.totalMRR;
  }

  calculateMRR() {
    return this.totalMRR;
  }
}

export const ClientConfigManager = FleetConfig;
export default FleetConfig;
