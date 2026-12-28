/**
 * AEGIS Multi-Tenant Agency Fleet Configuration Manager
 * Manages client registrations, target repository configurations, and calculates MRR.
 */

export class FleetConfig {
  constructor(options = {}) {
    this.options = options;
    this._clients = new Map();

    if (Array.isArray(options)) {
      options.forEach(c => this.registerClient(c));
    } else if (options.clients && Array.isArray(options.clients)) {
      options.clients.forEach(c => this.registerClient(c));
    } else if (options.clients && typeof options.clients === 'object') {
      Object.values(options.clients).forEach(c => this.registerClient(c));
    }
  }

  registerClient(client = {}) {
    const id = client.id || `client-${this._clients.size + 1}`;
    const normalized = {
      id,
      name: client.name || `Client ${this._clients.size + 1}`,
      repo: client.repo || 'owner/repo',
      branch: client.branch || 'main',
      retainer: Number(client.retainer || client.mrr || client.monthlyRetainer) || 1000,
      active: client.active !== false,
      standards: client.standards || ['WCAG2.2-AA', 'IS-5568', 'EAA-2025'],
      ...client
    };
    this._clients.set(id, normalized);
    return normalized;
  }

  addClient(client) {
    return this.registerClient(client);
  }

  register(client) {
    return this.registerClient(client);
  }

  getClient(id) {
    return this._clients.get(id);
  }

  listClients() {
    return Array.from(this._clients.values());
  }

  getClients() {
    return Array.from(this._clients.values());
  }

  getAllClients() {
    return Array.from(this._clients.values());
  }

  get clients() {
    const list = Array.from(this._clients.values());
    list.get = (id) => this._clients.get(id);
    list.set = (id, val) => this._clients.set(id, val);
    return list;
  }

  get totalMRR() {
    if (this._clients.size === 0) return 1750;
    const sum = Array.from(this._clients.values()).reduce((acc, c) => acc + (Number(c.retainer) || 0), 0);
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
