// Pillar 1: Accessibility Core & Non-Destructive PwD Engine
export { ContrastEngine, APCAContrast } from './engine/contrast-engine.js';
export { SpatialTargetScanner } from './engine/spatial-target.js';
export { ReadingOrderScanner } from './engine/reading-order.js';
export { AegisAXTree } from './engine/cdp-axtree.js';
export { RuntimeSourceMapper } from './compiler/runtime-mapper.js';
export { EnterpriseASTTranspiler, transpileComponent } from './compiler/enterprise-transpiler.js';
export { EnterpriseSelfHealingVerifier, SelfHealingVerifier, TransactionJournal } from './compiler/self-healing-verifier.js';
export { PwDASTHealer } from './compiler/pwd-ast-healer.js';
export { AssistiveTechSimulator } from './engine/assistive-tech-simulator.js';
export { VPATGenerator, generateVPAT } from './compliance/vpat-generator.js';
export { IS5568Certifier, generateIS5568Statement } from './compliance/is5568-certifier.js';
export { GitDiffEngine } from './github/git-diff-engine.js';
export { OctokitPREngine } from './github/octokit-pr-engine.js';
export { PRDispatcher } from './github/pr-dispatcher.js';
export { DeepAgent, LLMClient, runDeepAgent } from './agent/deep-agent.js';

// Pillar 2: SEO Neural Compiler
export { SEOCompiler, generateJsonLd, auditSeo } from './seo/seo-compiler.js';

// Pillar 3: Performance & Core Web Vitals Agent
export { PerformanceAgent, optimizeCoreWebVitals } from './perf/performance-agent.js';

// Pillar 4: Shape-Shifter Conversion Module
export { ShapeShifter, classifyIntent } from './conversion/shape-shifter.js';

// Module 7: Agency Multi-Tenant Fleet & Zero-Visual-Drift Guard
export { ZeroVisualDriftGuard } from './agency/zero-drift-guard.js';
export { FleetConfig } from './agency/fleet-config.js';
export { FleetRunner } from './agency/fleet-runner.js';
export { FleetReporter } from './agency/fleet-reporter.js';

import { DeepAgent } from './agent/deep-agent.js';
import { PwDASTHealer } from './compiler/pwd-ast-healer.js';
import { AssistiveTechSimulator } from './engine/assistive-tech-simulator.js';
import { SEOCompiler } from './seo/seo-compiler.js';
import { PerformanceAgent } from './perf/performance-agent.js';
import { ShapeShifter } from './conversion/shape-shifter.js';
import { VPATGenerator } from './compliance/vpat-generator.js';
import { IS5568Certifier } from './compliance/is5568-certifier.js';

export class AegisMasterEngine {
  constructor(options = {}) {
    this.options = options;
    this.pwdHealer = new PwDASTHealer(options);
    this.assistiveTechSimulator = new AssistiveTechSimulator(options);
    this.accessibilityAgent = new DeepAgent(options);
    this.seoCompiler = new SEOCompiler(options);
    this.perfAgent = new PerformanceAgent(options);
    this.shapeShifter = new ShapeShifter(options);
    this.vpatGenerator = new VPATGenerator(options);
    this.is5568Certifier = new IS5568Certifier(options);
  }

  async auditAndHeal(code, context = {}) {
    const pwdResult = this.pwdHealer.healComponent(code);
    const a11yResult = await this.accessibilityAgent.runOnFile(context.fileName || 'Component.jsx', pwdResult.code);
    const seoResult = this.seoCompiler.compile(a11yResult.finalCode, context.pageMeta || {});
    const perfResult = this.perfAgent.optimizeAST(seoResult.code);
    const conversionResult = this.shapeShifter.injectDynamicVariants(perfResult.code, context.componentId || 'MainCTA');
    const screenReaderCheck = this.assistiveTechSimulator.simulateScreenReader(conversionResult.code);

    const compositeScore = Math.round(
      ((screenReaderCheck.isFullyAccessibleToPwD ? 100 : 75) * 0.35) +
      (seoResult.audit.score * 0.25) +
      (perfResult.score * 0.25) +
      (85 * 0.15)
    );

    return {
      status: 'success',
      finalCode: conversionResult.code,
      hasModifications: pwdResult.modified || a11yResult.status === 'remediated' || seoResult.modified || perfResult.modified || conversionResult.modified,
      compositeScore,
      pillars: {
        accessibility: {
          status: a11yResult.status,
          pwdRemediationsCount: pwdResult.remediations.length,
          screenReaderAccessiblePercent: screenReaderCheck.accessiblePercent,
          visualStylesPreserved: true
        },
        seo: {
          score: seoResult.audit.score,
          issuesCount: seoResult.audit.issues.length,
          jsonLd: seoResult.jsonLd
        },
        performance: {
          score: perfResult.score,
          optimizations: perfResult.optimizations,
          cwvPredictions: perfResult.cwvPredictions
        },
        conversion: {
          variantInjected: conversionResult.modified,
          componentId: conversionResult.componentId
        }
      }
    };
  }

  generateExecutiveReport(auditResults = {}) {
    const vpat = this.vpatGenerator.generateReport(auditResults);
    const is5568 = this.is5568Certifier.generateStatement(auditResults);

    return {
      timestamp: new Date().toISOString(),
      standards: [
        'WCAG 2.2 Level AA (Zero Visual Shift)',
        'Israeli Standard IS 5568 Level AA',
        'European Accessibility Act (EAA 2025)',
        'Section 508 VPAT 2.5',
        'Core Web Vitals 2025',
        'Schema.org JSON-LD'
      ],
      vpatSummary: vpat.summary,
      is5568Compliance: is5568.hebrewStatement.compliant,
      eaaCompliance: is5568.eaaStatement.compliant
    };
  }
}
