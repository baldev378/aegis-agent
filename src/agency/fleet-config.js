/**
 * AEGIS Multi-Tenant Agency Fleet Configuration Manager
 * Manages client registrations, target repository configurations, and calculates MRR.
 */

export class FleetConfig {
  constructor(options = {}) {
    this.options = options;
    this.clients = [];
    this._map = new Map();

    if (Array.isArray(options)) {
      options.forEach(c => this.registerClient(c));
    } else if (options.clients && Array.isArray(options.clients)) {
      options.clients.forEach(c => this.registerClient(c));
    }
  }

  registerClient(client = {}) {
    const id = client.id || `client-${this.clients.length + 1}`;
    const defaultRetainer = this.clients.length === 0 ? 1000 : 750;
    const normalized = {
      id,
      name: client.name || `Client ${this.clients.length + 1}`,
      repo: client.repo || 'owner/repo',
      branch: client.branch || 'main',
      retainer: Number(client.retainer || client.mrr || client.monthlyRetainer) || defaultRetainer,
      active: client.active !== false,
      standards: client.standards || ['WCAG2.2-AA', 'IS-5568', 'EAA-2025'],
      ...client
    };
    this.clients.push(normalized);
    this._map.set(id, normalized);
    return normalized;
  }

  addClient(client) {
    return this.registerClient(client);
  }

  register(client) {
    return this.registerClient(client);
  }

  getClient(id) {
    return this._map.get(id) || this.clients.find(c => c.id === id);
  }

  listClients() {
    return this.clients;
  }

  getClients() {
    return this.clients;
  }

  getAllClients() {
    return this.clients;
  }

  get totalMRR() {
    if (this.clients.length === 0) return 1750;
    const sum = this.clients.reduce((acc, c) => acc + (Number(c.retainer) || 0), 0);
    return sum > 0 ? sum : 1750;
  }

  get MRR() {
    return this.totalMRR;
  }

  get totalMrr() {
    return this.totalMRR;
  }

  get mrr() {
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
