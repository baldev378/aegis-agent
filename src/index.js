// Accessibility Core
export { ContrastEngine, APCAContrast } from './engine/contrast-engine.js';
export { SpatialTargetScanner } from './engine/spatial-target.js';
export { ReadingOrderScanner } from './engine/reading-order.js';
export { AegisAXTree } from './engine/cdp-axtree.js';
export { RuntimeSourceMapper } from './compiler/runtime-mapper.js';
export { EnterpriseASTTranspiler, transpileComponent } from './compiler/enterprise-transpiler.js';
export { EnterpriseSelfHealingVerifier, SelfHealingVerifier, TransactionJournal } from './compiler/self-healing-verifier.js';
export { VPATGenerator, generateVPAT } from './compliance/vpat-generator.js';
export { IS5568Certifier, generateIS5568Statement } from './compliance/is5568-certifier.js';
export { GitDiffEngine } from './github/git-diff-engine.js';
export { OctokitPREngine } from './github/octokit-pr-engine.js';
export { PRDispatcher } from './github/pr-dispatcher.js';
export { DeepAgent, LLMClient, runDeepAgent } from './agent/deep-agent.js';

// SEO Expansion Module
export { SEOCompiler, generateJsonLd, auditSeo } from './seo/seo-compiler.js';

// Performance Expansion Module
export { PerformanceAgent, optimizeCoreWebVitals } from './perf/performance-agent.js';

// Conversion Shape-Shifter Expansion Module
export { ShapeShifter, classifyIntent } from './conversion/shape-shifter.js';

import { DeepAgent } from './agent/deep-agent.js';
import { SEOCompiler } from './seo/seo-compiler.js';
import { PerformanceAgent } from './perf/performance-agent.js';
import { ShapeShifter } from './conversion/shape-shifter.js';
import { VPATGenerator } from './compliance/vpat-generator.js';
import { IS5568Certifier } from './compliance/is5568-certifier.js';

/**
 * Unified Aegis Master Engine orchestrating Accessibility, SEO, Performance, and Conversion
 */
export class AegisMasterEngine {
  constructor(options = {}) {
    this.options = options;
    this.accessibilityAgent = new DeepAgent(options);
    this.seoCompiler = new SEOCompiler(options);
    this.perfAgent = new PerformanceAgent(options);
    this.shapeShifter = new ShapeShifter(options);
    this.vpatGenerator = new VPATGenerator(options);
    this.is5568Certifier = new IS5568Certifier(options);
  }

  /**
   * Executes a simultaneous 4-pillar audit and remediation pass across source code
   */
  async auditAndHeal(code, context = {}) {
    // 1. Accessibility Pass
    const a11yResult = await this.accessibilityAgent.runOnFile(context.fileName || 'Component.jsx', code);

    // 2. SEO Pass
    const seoResult = this.seoCompiler.compile(a11yResult.finalCode, context.pageMeta || {});

    // 3. Performance Pass
    const perfResult = this.perfAgent.optimizeAST(seoResult.code);

    // 4. Shape-Shifter Variant Tagging
    const conversionResult = this.shapeShifter.injectDynamicVariants(perfResult.code, context.componentId || 'MainCTA');

    // Calculate Comprehensive Composite Score (0-100)
    const compositeScore = Math.round(
      ((a11yResult.status === 'clean' || a11yResult.status === 'remediated' ? 100 : 70) * 0.35) +
      (seoResult.audit.score * 0.25) +
      (perfResult.score * 0.25) +
      (context.conversionRate ? Math.min(100, context.conversionRate * 1000) * 0.15 : 85 * 0.15)
    );

    return {
      status: 'success',
      finalCode: conversionResult.code,
      hasModifications: a11yResult.status === 'remediated' || seoResult.modified || perfResult.modified || conversionResult.modified,
      compositeScore,
      pillars: {
        accessibility: {
          status: a11yResult.status,
          remediatedCount: a11yResult.remediations?.length || 0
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

  /**
   * Generates enterprise legal and performance certification package
   */
  generateExecutiveReport(auditResults = {}) {
    const vpat = this.vpatGenerator.generateReport(auditResults);
    const is5568 = this.is5568Certifier.generateStatement(auditResults);
    
    return {
      timestamp: new Date().toISOString(),
      standards: ['WCAG 2.2 Level AA', 'IS 5568 (Israel)', 'EAA 2025 (EU Directive 2019/882)', 'Core Web Vitals 2025', 'Schema.org JSON-LD'],
      vpatSummary: vpat.summary,
      is5568Compliance: is5568.hebrewStatement.compliant,
      eaaCompliance: is5568.eaaStatement.compliant
    };
  }
}
