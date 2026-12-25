/**
 * src/github/octokit-pr-engine.js
 * ------------------------------------------------------------------
 * Enterprise GitHub REST API Git Database & Pull Request Client.
 * Uses native fetch (zero third-party dependencies).
 * ------------------------------------------------------------------
 */

export class OctokitPREngine {
  constructor(token = '', optionsOrBaseUrl = 'https://api.github.com') {
    this.token = token;
    let baseUrl = 'https://api.github.com';
    let owner = 'unknown-owner';
    let repo = 'unknown-repo';

    if (typeof optionsOrBaseUrl === 'string') {
      baseUrl = optionsOrBaseUrl;
    } else if (typeof optionsOrBaseUrl === 'object' && optionsOrBaseUrl !== null) {
      baseUrl = optionsOrBaseUrl.baseUrl || 'https://api.github.com';
      owner = optionsOrBaseUrl.owner || owner;
      repo = optionsOrBaseUrl.repo || repo;
    }

    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.owner = owner;
    this.repo = repo;
  }

  async request(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Aegis-Autonomous-Accessibility-Agent',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...(options.headers || {})
    };

    if (options.body && typeof options.body === 'object') {
      options.body = JSON.stringify(options.body);
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GitHub API Error [${response.status}] ${endpoint}: ${errorText}`);
    }

    if (response.status === 204) return null;
    return response.json();
  }

  async getRef(ref = 'heads/main') {
    return this.request(`/repos/${this.owner}/${this.repo}/git/ref/${ref}`);
  }

  async createRef(ref, sha) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/refs`, {
      method: 'POST',
      body: { ref: `refs/heads/${ref.replace(/^refs\/heads\//, '')}`, sha }
    });
  }

  async createBlob(content) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/blobs`, {
      method: 'POST',
      body: { content, encoding: 'utf-8' }
    });
  }

  async createTree(baseTreeSha, treeItems) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/trees`, {
      method: 'POST',
      body: { base_tree: baseTreeSha, tree: treeItems }
    });
  }

  async createCommit(message, treeSha, parentShas = []) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/commits`, {
      method: 'POST',
      body: { message, tree: treeSha, parents: parentShas }
    });
  }

  async updateRef(ref, sha, force = false) {
    return this.request(`/repos/${this.owner}/${this.repo}/git/refs/${ref.replace(/^refs\//, '')}`, {
      method: 'PATCH',
      body: { sha, force }
    });
  }

  async createPullRequest({ title, body, head, base = 'main' }) {
    return this.request(`/repos/${this.owner}/${this.repo}/pulls`, {
      method: 'POST',
      body: { title, body, head, base }
    });
  }

  async createReviewComment(pullNumber, { body, commitId, path, line }) {
    return this.request(`/repos/${this.owner}/${this.repo}/pulls/${pullNumber}/comments`, {
      method: 'POST',
      body: { body, commit_id: commitId, path, line, side: 'RIGHT' }
    });
  }

  async createBranchAndCommit({ branchName, baseBranch = 'main', commitMessage, files = [] }) {
    const baseRef = await this.getRef(`heads/${baseBranch}`);
    const baseSha = baseRef.object.sha;

    await this.createRef(branchName, baseSha);

    const treeItems = [];
    for (const file of files) {
      const blob = await this.createBlob(file.content);
      treeItems.push({
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha
      });
    }

    const newTree = await this.createTree(baseSha, treeItems);
    const commit = await this.createCommit(commitMessage, newTree.sha, [baseSha]);
    await this.updateRef(`heads/${branchName}`, commit.sha);

    return { commitSha: commit.sha, branch: branchName };
  }
}

export function createOctokitClient(token, options) {
  return new OctokitPREngine(token, options);
}

export default OctokitPREngine;
