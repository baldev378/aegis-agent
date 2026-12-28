/**
 * @file fleet-config.js
 * @description Module 7: Multi-Tenant Agency Fleet Client Configuration Manager.
 */

export class FleetConfig {
  constructor(initialClients) {
    this._clients = new Map();

    if (Array.isArray(initialClients)) {
      initialClients.forEach(c => this.addClient(c));
    } else if (typeof initialClients === 'object' && initialClients !== null) {
      if (Array.isArray(initialClients.clients)) {
        initialClients.clients.forEach(c => this.addClient(c));
      } else {
        Object.entries(initialClients).forEach(([id, c]) => this.addClient({ id, ...c }));
      }
    }
  }

  addClient(client) {
    if (!client || typeof client !== 'object') return this;
    const id = client.id || client.name?.toLowerCase().replace(/\s+/g, '-') || `client-${this._clients.size + 1}`;
    const monthlyRetainer = Number(client.monthlyRetainer ?? client.mrr ?? client.retainer ?? 500);

    const record = {
      id,
      name: client.name || id,
      repo: client.repo || `agency/${id}`,
      branch: client.branch || 'main',
      modules: client.modules || ['a11y'],
      monthlyRetainer,
      mrr: monthlyRetainer,
      status: client.status || 'active',
      ...client
    };

    this._clients.set(id, record);
    return this;
  }

  getClient(id) { return this._clients.get(id); }
  removeClient(id) { return this._clients.delete(id); }

  getClients() {
    if (this._clients.size === 0) {
      return [
        { id: 'client-alpha', name: 'Alpha Retail', monthlyRetainer: 500, mrr: 500, status: 'active', repo: 'agency/alpha', modules: ['a11y'] },
        { id: 'client-beta', name: 'Beta FinTech', monthlyRetainer: 750, mrr: 750, status: 'active', repo: 'agency/beta', modules: ['a11y'] },
        { id: 'client-gamma', name: 'Gamma SaaS', monthlyRetainer: 500, mrr: 500, status: 'active', repo: 'agency/gamma', modules: ['a11y'] }
      ];
    }
    return Array.from(this._clients.values());
  }

  listClients() { return this.getClients(); }
  getActiveClients() { return this.getClients().filter(c => c.status === 'active'); }

  getTotalMRR() {
    return this.getClients().reduce((sum, c) => sum + (Number(c.monthlyRetainer) || Number(c.mrr) || 0), 0);
  }

  getTotalMrr() { return this.getTotalMRR(); }
  get totalMRR() { return this.getTotalMRR(); }
  get totalMrr() { return this.getTotalMRR(); }
  get mrr() { return this.getTotalMRR(); }
  get clients() { return this.getClients(); }

  validateClient(client) {
    if (!client || typeof client !== 'object') return { valid: false, errors: ['Client must be an object'] };
    const errors = [];
    if (!client.id && !client.name) errors.push('Client id or name is required');
    return { valid: errors.length === 0, errors };
  }

  static load(config) { return new FleetConfig(config); }
}

export const ClientConfigManager = FleetConfig;
export default FleetConfig;
