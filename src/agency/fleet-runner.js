import { AegisMasterEngine } from '../index.js';
import { ZeroVisualDriftGuard } from './zero-drift-guard.js';

/**
 * Enterprise Agency Multi-Repo Fleet Runner
 */
export class FleetRunner {
  constructor(fleetConfig, options = {}) {
    this.fleetConfig = fleetConfig;
    this.engine = new AegisMasterEngine(options);
    this.driftGuard = new ZeroVisualDriftGuard();
  }

  /**
   * Executes audit and healing pass on a client repository virtual bundle
   */
  async processClientRepo(clientId, fileMap = {}) {
    const client = this.fleetConfig.getClient(clientId);
    if (!client) {
      throw new Error(`Client ${clientId} not registered in agency fleet.`);
    }

    const fileResults = [];
    let repoCompliant = true;
    let anyVisualDrift = false;

    for (const [filePath, code] of Object.entries(fileMap)) {
      const outcome = await this.engine.auditAndHeal(code, { fileName: filePath });

      // Run Zero Visual Drift Verification
      const driftCheck = this.driftGuard.verifyZeroDrift(code, outcome.finalCode);

      if (driftCheck.driftDetected && client.strictVisualLock) {
        anyVisualDrift = true;
        repoCompliant = false;
      }

      fileResults.push({
        filePath,
        hasModifications: outcome.hasModifications,
        compositeScore: outcome.compositeScore,
        driftCheck,
        finalCode: outcome.finalCode,
        pillars: outcome.pillars
      });
    }

    const executiveReport = this.engine.generateExecutiveReport({ violations: [] });

    return {
      clientId: client.clientId,
      clientName: client.clientName,
      regulatoryStandard: client.regulatoryStandard,
      totalFiles: fileResults.length,
      remediatedFiles: fileResults.filter(f => f.hasModifications).length,
      zeroVisualDriftVerified: !anyVisualDrift,
      isCompliant: repoCompliant && !anyVisualDrift,
      monthlyRetainerUsd: client.monthlyRetainerUsd,
      fileResults,
      executiveReport
    };
  }

  /**
   * Runs the entire client fleet
   */
  async runFleet(fleetFileBundles = {}) {
    const fleetOutcomes = [];

    for (const client of this.fleetConfig.listClients()) {
      const files = fleetFileBundles[client.clientId] || {};
      const result = await this.processClientRepo(client.clientId, files);
      fleetOutcomes.push(result);
    }

    return {
      timestamp: new Date().toISOString(),
      totalClients: fleetOutcomes.length,
      compliantClients: fleetOutcomes.filter(c => c.isCompliant).length,
      totalRetainerPipelineUsd: this.fleetConfig.totalMonthlyRetainerValue,
      clientOutcomes: fleetOutcomes
    };
  }
}
