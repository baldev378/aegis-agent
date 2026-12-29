// src/security/secret-scrubber.js
export class SecretScrubber {
  static PATTERNS = [
    // AWS Access Key ID & Secret Key
    { name: 'AWS_KEY', regex: /(A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/g },
    { name: 'AWS_SECRET', regex: /(?i)aws_secret_access_key["']?\s*[:=]\s*["']?([a-zA-Z0-9/+=]{40})["']?/g },
    // GitHub Personal Access Token
    { name: 'GITHUB_TOKEN', regex: /(ghp|gho|ghu|ghs|ghr)_[a-zA-Z0-9]{36,255}/g },
    // Stripe Secret & Publishable Keys
    { name: 'STRIPE_KEY', regex: /(sk|pk)_(test|live)_[0-9a-zA-Z]{24,99}/g },
    // Generic Bearer Tokens / JWT
    { name: 'JWT_TOKEN', regex: /eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/g },
    // Generic Passwords or API Keys in code
    { name: 'GENERIC_SECRET', regex: /(api[_-]?key|secret|password|passwd|auth[_-]?token)["']?\s*[:=]\s*["'][^"']{8,}["']/gi }
  ];

  /**
   * Scrubs any hardcoded secrets from source code before any external processing.
   */
  static scrub(code) {
    let sanitized = code;
    let detections = 0;

    for (const { name, regex } of this.PATTERNS) {
      sanitized = sanitized.replace(regex, (match) => {
        detections++;
        return `"[REDACTED_${name}]"`;
      });
    }

    return {
      sanitized,
      secretsScrubbed: detections,
      isClean: detections === 0
    };
  }
}

export default SecretScrubber;
