/**
 * AEGIS Enterprise Octokit GitHub REST API Git Database Client
 * Lightweight native fetch-based client for creating Git refs, blobs, trees,
 * commits, and pull requests with inline review comments.
 */

export class OctokitPREngine {
  /**
   * @param {string|object} tokenOrOptions
   * @param {object} [options]
   */
  constructor(tokenOrOptions = '', options = {}) {
    let token = '';
    let opts = {};

    if (typeof tokenOrOptions === 'object' && tokenOrOptions !== null) {
      opts = tokenOrOptions;
      token = opts.token || opts.githubToken || '';
    } else {
      token = tokenOrOptions || '';
      opts = options || {};
    }

    this.token = token;
    this.owner = opts.owner || '';
    this.repo = opts.repo || '';
    const rawBaseUrl = typeof opts.baseUrl === 'string' ? opts.baseUrl : 'https://api.github.com';
    this.baseUrl = rawBaseUrl.replace(/\/+$/, '');
    this.fetch = opts.customFetch || opts.fetch || globalThis.fetch.bind(globalThis);
  }

  /**
   * Performs an authenticated HTTP request to the GitHub REST API.
   * @param {string} endpoint 
   * @param {object} [options]
   * @returns {Promise<any>}
   */
  async request(endpoint, options = {}) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = cleanEndpoint.startsWith('http') ? cleanEndpoint : `${this.baseUrl}${cleanEndpoint}`;
    const method = (options.method || 'GET').toUpperCase();

    const headers = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Aegis-Accessibility-Agent/1.0.0',
      ...(this.token ? { 'Authorization': `Bearer ${this.token}` } : {}),
      ...(options.headers || {})
    };

    let body = options.body;
    if (body && typeof body === 'object' && !(body instanceof Uint8Array) && !(body instanceof ArrayBuffer)) {
      body = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }

    const response = await this.fetch(url, {
      method,
      headers,
      body
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`GitHub API Error [${response.status}] ${endpoint}: ${errText}`);
    }

    const contentType = response.headers?.get ? response.headers.get('content-type') : 'application/json';
    if (contentType && contentType.includes('application/json')) {
      return response.json();
    }
    return response.text();
  }

  /**
   * Gets the commit SHA of a branch head.
   * @param {string} branch 
   * @returns {Promise<string>}
   */
  async getBranchHeadSha(branch = 'main') {
    const data = await this.request(`/repos/${this.owner}/${this.repo}/git/ref/heads/${branch}`);
    return data.object.sha;
  }

  /**
   * Gets the tree SHA of a commit.
   * @param {string} commitSha 
   * @returns {Promise<string>}
   */
  async getCommitTreeSha(commitSha) {
    const data = await this.request(`/repos/${this.owner}/${this.repo}/git/commits/${commitSha}`);
    return data.tree.sha;
  }

  /**
   * Creates a Git blob.
   * @param {string} content 
   * @param {string} [encoding]
   * @returns {Promise<string>} Blob SHA
   */
  async createBlob(content, encoding = 'utf-8') {
    const data = await this.request(`/repos/${this.owner}/${this.repo}/git/blobs`, {
      method: 'POST',
      body: { content, encoding }
    });
    return data.sha;
  }

  /**
   * Creates a Git tree.
   * @param {Array<{path: string, mode: string, type: string, sha: string}>} tree 
   * @param {string} [baseTreeSha]
   * @returns {Promise<string>} Tree SHA
   */
  async createTree(tree, baseTreeSha) {
    const payload = { tree };
    if (baseTreeSha) payload.base_tree = baseTreeSha;

    const data = await this.request(`/repos/${this.owner}/${this.repo}/git/trees`, {
      method: 'POST',
      body: payload
    });
    return data.sha;
  }

  /**
   * Creates a Git commit.
   * @param {string} message 
   * @param {string} treeSha 
   * @param {string[]} parents 
   * @returns {Promise<string>} Commit SHA
   */
  async createCommit(message, treeSha, parents = []) {
    const data = await this.request(`/repos/${this.owner}/${this.repo}/git/commits`, {
      method: 'POST',
      body: { message, tree: treeSha, parents }
    });
    return data.sha;
  }

  /**
   * Creates or updates a Git reference (branch).
   * @param {string} branchName 
   * @param {string} commitSha 
   * @returns {Promise<object>}
   */
  async createBranch(branchName, commitSha) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/refs`, {
      method: 'POST',
      body: {
        ref: `refs/heads/${branchName.replace(/^refs\/heads\//, '')}`,
        sha: commitSha
      }
    });
  }

  /**
   * Creates a GitHub Pull Request.
   * @param {object} payload 
   * @returns {Promise<object>}
   */
  async createPullRequest(payload = {}) {
    return this.request(`/repos/${this.owner}/${this.repo}/pulls`, {
      method: 'POST',
      body: {
        title: payload.title || '🛡️ [AEGIS] Autonomous Accessibility Remediation',
        body: payload.body || 'Automated PR by AEGIS Agent',
        head: payload.head || payload.branch,
        base: payload.base || 'main'
      }
    });
  }

  /**
   * Creates inline review comments on a pull request.
   * @param {number} pullNumber 
   * @param {Array<object>} comments 
   * @returns {Promise<object>}
   */
  async createReviewComments(pullNumber, comments = []) {
    if (!comments || comments.length === 0) return { commentsCount: 0 };

    return this.request(`/repos/${this.owner}/${this.repo}/pulls/${pullNumber}/reviews`, {
      method: 'POST',
      body: {
        event: 'COMMENT',
        body: '### 🛡️ AEGIS Line-Level Accessibility Remediation Feedback',
        comments: comments.map(c => ({
          path: c.path || c.filePath,
          line: c.line || 1,
          side: c.side || 'RIGHT',
          body: c.body || c.message
        }))
      }
    });
  }
}

export const createOctokitClient = (token, options) => new OctokitPREngine(token, options);
