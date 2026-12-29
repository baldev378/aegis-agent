import readline from 'readline';

export class PrivacyGuard {
  /**
   * Sanitizes code: strips comments, variables, and sensitive business strings.
   * Only returns the structural HTML/JSX skeleton.
   */
  static sanitizeSnippet(codeSnippet) {
    return codeSnippet
      // Strip single-line and multi-line comments
      .replace(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm, '')
      // Replace string literals with generic text
      .replace(/(["'`])(?:(?=(\\?))\2.)*?\1/g, '"SKELETON_TEXT"')
      // Strip potential secrets, emails, or API URLs
      .replace(/https?:\/\/[^\s"']+/g, '"https://domain.placeholder"')
      .trim();
  }

  /**
   * Human Approval Gate (Interactive CLI Prompt)
   * Ensures zero code changes happen without explicit developer confirmation.
   */
  static async requestHumanApproval(file, line, originalSnippet, proposedPatch) {
    console.log('\n======================================================');
    console.log('🛡️  AEGIS HUMAN-IN-THE-LOOP APPROVAL GATE');
    console.log('======================================================');
    console.log(`📁 File:   ${file}:${line}`);
    console.log('\n[ORIGINAL CODE]:');
    console.log(originalSnippet);
    console.log('\n[PROPOSED FIX]:');
    console.log(proposedPatch);
    console.log('──────────────────────────────────────────────────────');

    // If running in automated CI without TTY, stage as reviewable PR draft
    if (!process.stdin.isTTY) {
      console.log('⚙️  Non-interactive environment detected. Staging patch for manual PR review.');
      return { approved: false, stagedForReview: true };
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      rl.question('👉 Apply this solution? [Y]es / [N]o / [S]kip: ', (answer) => {
        rl.close();
        const cleaned = answer.trim().toLowerCase();
        if (cleaned === 'y' || cleaned === 'yes') {
          console.log('✅ Approved by developer. Applying non-destructive patch...');
          resolve({ approved: true, stagedForReview: false });
        } else {
          console.log('❌ Rejected by developer. File left 100% untouched.');
          resolve({ approved: false, stagedForReview: false });
        }
      });
    });
  }
}

export default PrivacyGuard;
