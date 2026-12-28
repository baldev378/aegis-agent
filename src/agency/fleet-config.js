/**
 * Aegis Multi-Tenant Fleet Configuration Manager
 */

import fs from 'node:fs';
import path from 'node:path';

export class ClientConfigManager {
  constructor(config = {}) {
    this.config = typeof config === 'object' && config !== null ? config : {};
  }

  load(filePath) {
    if (typeof filePath === 'string' && fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        this.config = JSON.parse(raw);
      } catch (err) {
        this.config = {};
      }
    }
    return this.config;
  }

  getClients() {
    return Array.isArray(this.config.clients) ? this.config.clients : [];
  }

  getClient(id) {
    return this.getClients().find(c => c.id === id || c.name === id) || null;
  }

  validate() {
    const clients = this.getClients();
    return Array.isArray(clients) && clients.length > 0;
  }
}

export class FleetConfigManager extends ClientConfigManager {}
export class FleetConfig extends ClientConfigManager {}
export default ClientConfigManager;
