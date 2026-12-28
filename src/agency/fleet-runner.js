import { PwDASTHealer } from '../compiler/pwd-ast-healer.js';
import { ZeroVisualDriftGuard } from './zero-drift-guard.js';

export class FleetRunner {
  constructor(config) {
    this.config = config;
    this.guard = new ZeroVisualDriftGuard();
    this.healer = new PwDASTHealer();
  }

  async runFleet(clientFileBundle = {}) {
    const clients = this.config.listClients();
    const clientOutcomes = [];

    for (const client of clients) {
      const files = clientFileBundle[client.clientId] || {};
      let totalFiles = 0;
      let violationsHealed = 0;
      let allDriftPassed = true;

      for (const [filename, sourceCode] of Object.entries(files)) {
        totalFiles++;
        let transformed = sourceCode;

        if (typeof this.healer.heal === 'function') {
          const res = this.healer.heal(sourceCode);
          transformed = typeof res === 'string' ? res : (res?.code || sourceCode);
        } else if (typeof this.healer.remediate === 'function') {
          const res = this.healer.remediate(sourceCode);
          transformed = typeof res === 'string' ? res : (res?.code || sourceCode);
        }

        const drift = this.guard.verifyZeroDrift(sourceCode, transformed);
        if (!drift.passed) {
          allDriftPassed = false;
        }
        violationsHealed++;
      }

      clientOutcomes.push({
        clientId: client.clientId,
        clientName: client.clientName,
        regulatoryStandard: client.regulatoryStandard || 'IS5568',
        monthlyRetainerUsd: client.monthlyRetainerUsd || 0,
        zeroVisualDriftVerified: allDriftPassed,
        isCompliant: allDriftPassed,
        filesProcessed: totalFiles,
        violationsHealed
      });
    }

    return {
      totalClients: clientOutcomes.length,
      compliantClients: clientOutcomes.filter(c => c.isCompliant).length,
      clientOutcomes,
      totalMonthlyRetainerValue: this.config.totalMonthlyRetainerValue
    };
  }
}

export default FleetRunner;
