/**
 * @file fleet-runner.js
 * @description Module 7: Multi-Tenant Agency Fleet Audit and Healing Runner.
 */

import { ClientConfigManager } from './fleet-config.js';
import { ZeroVisualDriftGuard } from './zero-drift-guard.js';
import { FleetReporter } from './fleet-reporter.js';
import { PwDASTHealer } from '../compiler/pwd-ast-healer.js';

export class FleetRunner {
  constructor(options = {}) {
    this.options = options;
    this.configManager = options.configManager || new ClientConfigManager();
    this.guard = options.guard || new ZeroVisualDriftGuard();
    this.reporter = options.reporter || new FleetReporter();

    // Ensure healer has unified .heal() method mapping
    const rawHealer = options.healer || new PwDASTHealer();
    this.healer = {
      heal: (code, opts) => {
        if (typeof rawHealer.heal === 'function') return rawHealer.heal(code, opts);
        if (typeof rawHealer.transpileComponent === 'function') return rawHealer.transpileComponent(code, opts);
        if (typeof rawHealer.transpile === 'function') return rawHealer.transpile(code, opts);
        return { code, modified: false, violationsHealed: [] };
      }
    };
  }

  /**
   * Run audit & healing for a single client
   */
  async runClient(clientOrId, codeSnippet) {
    const client = typeof clientOrId === 'string' 
      ? this.configManager.getClient(clientOrId) 
      : clientOrId;

    if (!client) {
      throw new Error(`Client not found: ${clientOrId}`);
    }

    const inputCode = codeSnippet || '<button onClick={() => {}}>Click Me</button>';
    const healResult = this.healer.heal(inputCode, { clientId: client.id });
    const transformedCode = healResult.code || inputCode;

    const driftCheck = this.guard.verifyZeroDrift(inputCode, transformedCode);

    return {
      clientId: client.id,
      clientName: client.name,
      status: driftCheck.passed ? 'success' : 'drift_detected',
      violationsHealed: healResult.violationsHealed?.length ?? (healResult.modified ? 1 : 0),
      zeroDriftVerified: driftCheck.passed,
      originalHash: driftCheck.originalHash,
      transformedHash: driftCheck.transformedHash,
      mrr: client.monthlyRetainer || client.mrr || 500,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Run fleet-wide audit & healing across all active clients
   */
  async runAll(options = {}) {
    const clients = this.configManager.getActiveClients();
    const results = [];

    for (const client of clients) {
      const res = await this.runClient(client, options.codeByClient?.[client.id]);
      results.push(res);
    }

    const totalHealed = results.reduce((sum, r) => sum + r.violationsHealed, 0);
    const totalMRR = this.configManager.getTotalMRR();
    const allPassed = results.every(r => r.zeroDriftVerified);

    return {
      results,
      totalHealed,
      totalMRR,
      totalClients: clients.length,
      allPassed,
      summary: {
        totalMRR,
        totalHealed,
        allZeroDriftVerified: allPassed
      }
    };
  }

  async runFleet(options) {
    return this.runAll(options);
  }
}

export default FleetRunner;
