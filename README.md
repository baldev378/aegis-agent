# aegis-agent
> Enterprise Autonomous Accessibility Neural Compiler & AST Remediation Agent  

---

##  Overview

**Aegis** is an enterprise-grade autonomous accessibility compiler and CI/CD agent. It executes low-level Chrome DevTools Protocol (CDP) accessibility tree traversal, maps runtime DOM failures directly to React JSX/TSX source code using a neural heuristic scoring engine, and automatically compiles self-healing Babel AST remediations into verified GitHub Pull Requests.

---

##  Agency Client Integration (5-Line Setup)

To deploy Aegis across any client repository, drop `.github/workflows/aegis.yml` into their codebase:

```yaml
name: Aegis Autonomous Accessibility
on: [push, pull_request]

jobs:
  accessibility-audit:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Run Aegis Autonomous Agent
        uses: baldev378/aegis-agent@main
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          src-dir: 'src'
          auto-fix: 'true'
          compliance-standards: 'WCAG2.2-AA,IS-5568,EAA-2025'
