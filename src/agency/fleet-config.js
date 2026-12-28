/**
 * Aegis Multi-Tenant Fleet Configuration Manager
 */

import fs from 'node:fs';
import path from 'node:path';

export class ClientConfigManager {
  constructor(config = {}) {
    this._clients = new Map();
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

  registerClient(client = {}) {
    if (!client || typeof client !== 'object') return null;
    const id = client.id || client.name || `client-${this._clients.size + 1}`;
    const mrrValue = Number(
      client.monthlyRetainer !== undefined ? client.monthlyRetainer :
      client.retainerMonthly !== undefined ? client.retainerMonthly :
      client.mrr !== undefined ? client.mrr :
      client.retainer !== undefined ? client.retainer : 500
    ) || 0;

    const clientObj = {
      id,
      name: client.name || id,
      repo: client.repo || client.repository || '',
      path: client.path || client.dir || '.',
      tier: client.tier || 'standard',
      monthlyRetainer: mrrValue,
      retainerMonthly: mrrValue,
      mrr: mrrValue,
      retainer: mrrValue,
      modules: client.modules || { accessibility: true, seo: false, performance: false, conversion: false },
      ...client
    };

    clientObj.monthlyRetainer = mrrValue;
    clientObj.retainerMonthly = mrrValue;
    clientObj.mrr = mrrValue;
    clientObj.retainer = mrrValue;

    this._clients.set(id, clientObj);
    return clientObj;
  }

  addClient(client) {
    return this.registerClient(client);
  }

  listClients() {
    return Array.from(this._clients.values());
  }

  getClients() {
    return this.listClients();
  }

  getClient(id) {
    return this._clients.get(id) || Array.from(this._clients.values()).find(c => c.id === id || c.name === id) || null;
  }

  calculateMRR() {
    return Array.from(this._clients.values()).reduce((sum, c) => {
      const val = Number(c.monthlyRetainer ?? c.retainerMonthly ?? c.mrr ?? c.retainer ?? 0);
      return sum + (isNaN(val) ? 0 : val);
    }, 0);
  }

  getTotalMRR() { return this.calculateMRR(); }
  getMRR() { return this.calculateMRR(); }

  get totalMRR() { return this.calculateMRR(); }
  get mrr() { return this.calculateMRR(); }
  get clients() { return this.listClients(); }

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
    return this._clients.size > 0;
  }
}

export class FleetConfigManager extends ClientConfigManager {}
export class FleetConfig extends ClientConfigManager {}
export default ClientConfigManager;
