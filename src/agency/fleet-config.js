/**
 * Aegis Multi-Tenant Fleet Configuration Manager
 */

import fs from 'node:fs';
import path from 'node:path';

export class ClientConfigManager {
  constructor(config = {}) {
    this.clients = new Map();
    this.config = typeof config === 'object' && config !== null ? config : {};

    if (typeof config === 'string') {
      this.load(config);
    } else if (Array.isArray(config)) {
      config.forEach(c => this.registerClient(c));
    } else if (config && typeof config === 'object') {
      if (Array.isArray(config.clients)) {
        config.clients.forEach(c => this.registerClient(c));
      } else if (config.clients && typeof config.clients === 'object') {
        Object.values(config.clients).forEach(c => this.registerClient(c));
      } else if (config.id || config.name) {
        this.registerClient(config);
      }
    }
  }

  registerClient(client) {
    if (!client) return null;
    const id = client.id || client.name || `client-${this.clients.size + 1}`;
    const clientObj = {
      id,
      name: client.name || id,
      repo: client.repo || client.repository || '',
      path: client.path || client.dir || '.',
      tier: client.tier || 'standard',
      retainerMonthly: Number(client.retainerMonthly || client.mrr || client.monthlyRetainer || 500),
      mrr: Number(client.mrr || client.retainerMonthly || client.monthlyRetainer || 500),
      modules: client.modules || { accessibility: true, seo: false, performance: false, conversion: false },
      ...client
    };
    this.clients.set(id, clientObj);
    return clientObj;
  }

  addClient(client) {
    return this.registerClient(client);
  }

  listClients() {
    return Array.from(this.clients.values());
  }

  getClients() {
    return this.listClients();
  }

  getClient(id) {
    return this.clients.get(id) || Array.from(this.clients.values()).find(c => c.id === id || c.name === id) || null;
  }

  calculateMRR() {
    return Array.from(this.clients.values()).reduce((sum, c) => sum + (c.retainerMonthly || c.mrr || 0), 0);
  }

  getTotalMRR() {
    return this.calculateMRR();
  }

  getMRR() {
    return this.calculateMRR();
  }

  load(filePath) {
    if (typeof filePath === 'string' && fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        this.config = parsed;
        if (Array.isArray(parsed.clients)) {
          parsed.clients.forEach(c => this.registerClient(c));
        }
      } catch (err) {
        this.config = {};
      }
    }
    return this.listClients();
  }

  validate() {
    return this.clients.size > 0;
  }
}

export class FleetConfigManager extends ClientConfigManager {}
export class FleetConfig extends ClientConfigManager {}
export default ClientConfigManager;
