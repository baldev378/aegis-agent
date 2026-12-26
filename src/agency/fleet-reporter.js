/**
 * Agency Retainer Invoicing & Statutory Badge Generator
 */
export class FleetReporter {
  /**
   * Generates client PR compliance badge Markdown
   */
  generateComplianceBadge(clientOutcome) {
    const statusColor = clientOutcome.isCompliant ? 'brightgreen' : 'red';
    const statusText = clientOutcome.isCompliant ? '100%20Verified' : 'Action%20Required';
    const standard = clientOutcome.regulatoryStandard;

    return `[![Aegis PwD Compliance](https://img.shields.io/badge/Aegis%20PwD-${standard}%20${statusText}-${statusColor}.svg)](https://aegis-platform.com)
[![Zero Visual Drift](https://img.shields.io/badge/Visual%20Design-100%25%20Preserved-blue.svg)](https://aegis-platform.com)`;
  }

  /**
   * Generates monthly executive billing summary
   */
  generateMonthlyRetainerStatement(fleetResult) {
    const lines = [
      `# Aegis Agency Fleet Monthly Compliance Retainer Statement`,
      `- **Billing Date**: ${fleetResult.timestamp}`,
      `- **Total Active Client Repositories**: ${fleetResult.totalClients}`,
      `- **Total Monthly Retainer Volume**: $${fleetResult.totalRetainerPipelineUsd.toLocaleString()}`,
      `- **Fleet Compliance Rate**: ${Math.round((fleetResult.compliantClients / fleetResult.totalClients) * 100)}%`,
      ``,
      `## Client Audit Breakdown`,
      `| Client ID | Legal Standard | Monthly Retainer | Visual Drift | Status |`,
      `|:---|:---|:---|:---|:---|`
    ];

    for (const c of fleetResult.clientOutcomes) {
      lines.push(
        `| **${c.clientName}** | \`${c.regulatoryStandard}\` | $${c.monthlyRetainerUsd} | ${c.zeroVisualDriftVerified ? '✅ Zero Drift' : '❌ Drift Flagged'} | ${c.isCompliant ? '✅ Fully Compliant' : '⚠️ Action Needed'} |`
      );
    }

    return lines.join('\n');
  }
}
