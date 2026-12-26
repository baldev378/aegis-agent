import test from 'node:test';
import assert from 'node:assert/strict';
import { FleetConfig } from '../src/agency/fleet-config.js';
import { ZeroVisualDriftGuard } from '../src/agency/zero-drift-guard.js';
import { FleetRunner } from '../src/agency/fleet-runner.js';
import { FleetReporter } from '../src/agency/fleet-reporter.js';

test('Aegis Module 7: Multi-Tenant Agency Fleet & Zero-Drift Suite', async (t) => {

  await t.test('Subtest 1: Multi-tenant fleet config registers clients and calculates MRR', () => {
    const config = new FleetConfig([
      {
        clientId: 'israel-fintech-bank',
        clientName: 'Bank of Tel Aviv Staging',
        repoUrl: 'https://github.com/bank-tlv/frontend',
        regulatoryStandard: 'IS5568',
        monthlyRetainerUsd: 1250
      },
      {
        clientId: 'eu-ecommerce-brand',
        clientName: 'Berlin Apparel Co',
        repoUrl: 'https://github.com/berlin-apparel/storefront',
        regulatoryStandard: 'EAA2025',
        monthlyRetainerUsd: 500
      }
    ]);

    assert.equal(config.listClients().length, 2);
    assert.equal(config.totalMonthlyRetainerValue, 1750);

    const client = config.getClient('israel-fintech-bank');
    assert.equal(client.regulatoryStandard, 'IS5568');
    assert.equal(client.strictVisualLock, true);
  });

  await t.test('Subtest 2: ZeroVisualDriftGuard detects brand typography and styling alterations', () => {
    const guard = new ZeroVisualDriftGuard();

    const originalCode = `
      export function Hero() {
        return (
          <div className="font-serif text-2xl font-bold tracking-tight text-white bg-blue-900">
            Secure Wealth
          </div>
        );
      }
    `;

    // Alteration: change typography from font-serif to font-mono
    const corruptedTypography = `
      export function Hero() {
        return (
          <div className="font-mono text-xl font-normal text-white bg-blue-900">
            Secure Wealth
          </div>
        );
      }
    `;

    const driftResult = guard.verifyZeroDrift(originalCode, corruptedTypography);
    assert.equal(driftResult.passed, false);
    assert.equal(driftResult.driftDetected, true);
    assert.ok(driftResult.typographyDriftTokens.length > 0);
  });

  await t.test('Subtest 3: ZeroVisualDriftGuard passes when only non-destructive PwD ARIA attributes are added', () => {
    const guard = new ZeroVisualDriftGuard();

    const originalCode = `
      export function Card() {
        return (
          <div className="font-sans text-sm font-semibold p-4" onClick={() => alert('ok')}>
            Details
          </div>
        );
      }
    `;

    // Only accessibility attributes injected; original class and layout tokens unchanged
    const accessibleCode = `
      export function Card() {
        return (
          <div
            className="font-sans text-sm font-semibold p-4"
            role="button"
            tabIndex={0}
            aria-label="Details"
            onClick={() => alert('ok')}
          >
            Details
          </div>
        );
      }
    `;

    const driftResult = guard.verifyZeroDrift(originalCode, accessibleCode);
    assert.equal(driftResult.passed, true);
    assert.equal(driftResult.driftDetected, false);
    assert.equal(driftResult.preHash, driftResult.postHash);
  });

  await t.test('Subtest 4: FleetRunner processes multi-client repositories and generates compliance retainer reports', async () => {
    const config = new FleetConfig([
      {
        clientId: 'client-israel-1',
        clientName: 'Ramat Gan Health',
        repoUrl: 'https://github.com/rg-health/portal',
        regulatoryStandard: 'IS5568',
        monthlyRetainerUsd: 750
      }
    ]);

    const runner = new FleetRunner(config);
    const reporter = new FleetReporter();

    const clientFileBundle = {
      'client-israel-1': {
        'Navbar.jsx': `
          export function Navbar() {
            return (
              <nav className="font-sans text-sm flex gap-4">
                <div onClick={() => console.log('nav')}>Home</div>
              </nav>
            );
          }
        `
      }
    };

    const fleetResult = await runner.runFleet(clientFileBundle);

    assert.equal(fleetResult.totalClients, 1);
    assert.equal(fleetResult.compliantClients, 1);

    const clientOutcome = fleetResult.clientOutcomes[0];
    assert.equal(clientOutcome.zeroVisualDriftVerified, true);
    assert.equal(clientOutcome.isCompliant, true);

    // Verify statutory badge and markdown billing report
    const badgeMd = reporter.generateComplianceBadge(clientOutcome);
    assert.ok(badgeMd.includes('Aegis%20PwD-IS5568%20100%25%20Verified'));

    const statementMd = reporter.generateMonthlyRetainerStatement(fleetResult);
    assert.ok(statementMd.includes('Ramat Gan Health'));
    assert.ok(statementMd.includes('$750'));
    assert.ok(statementMd.includes('Zero Drift'));
  });
});
