/**
 * AEGIS Autonomous Accessibility Neural Compiler
 * Module: Octokit PR Engine (GitHub REST API Client)
 */

export class OctokitPREngine {
  constructor(token, baseUrl = 'https://api.github.com') {
    this.token = token;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async _request(endpoint, options = {}) {
    if (!this.token) {
      throw new Error('OCTOKIT_AUTH_ERROR: GITHUB_TOKEN is required for remote operations.');
    }

    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${this.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'aegis-accessibility-agent/1.0',
      ...(options.headers || {}),
    };

    const response = await fetch(url, { ...options, headers });
    
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`GITHUB_API_ERROR [${response.status}] ${options.method || 'GET'} ${endpoint}: ${errorBody}`);
    }

    return response.status === 204 ? null : response.json();
  }

  async getDefaultBranchRef(owner, repo) {
    const repoData = await this._request(`/repos/${owner}/${repo}`);
    const defaultBranch = repoData.default_branch || 'main';
    const refData = await this._request(`/repos/${owner}/${repo}/git/ref/heads/${defaultBranch}`);
    return {
      branch: defaultBranch,
      sha: refData.object.sha,
    };
  }

  async createBranch(owner, repo, branchName, baseSha) {
    return this._request(`/repos/${owner}/${repo}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({
        ref: `refs/heads/${branchName}`,
        sha: baseSha,
      }),
    });
  }

  async createTree(owner, repo, baseTreeSha, files) {
    const treePayload = files.map(file => ({
      path: file.path,
      mode: '100644',
      type: 'blob',
      content: file.content,
    }));

    const result = await this._request(`/repos/${owner}/${repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: treePayload,
      }),
    });

    return result.sha;
  }

  async createCommit(owner, repo, message, treeSha, parentSha) {
    const result = await this._request(`/repos/${owner}/${repo}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({
        message,
        tree: treeSha,
        parents: [parentSha],
      }),
    });

    return result.sha;
  }

  async updateBranchRef(owner, repo, branchName, commitSha) {
    return this._request(`/repos/${owner}/${repo}/git/refs/heads/${branchName}`, {
      method: 'PATCH',
      body: JSON.stringify({
        sha: commitSha,
        force: false,
      }),
    });
  }

  async createPullRequest(owner, repo, { title, head, base, body }) {
    return this._request(`/repos/${owner}/${repo}/pulls`, {
      method: 'POST',
      body: JSON.stringify({
        title,
        head,
        base,
        body,
        maintainer_can_modify: true,
      }),
    });
  }

  async addReviewComments(owner, repo, pullNumber, commitId, comments) {
    if (!comments || comments.length === 0) return [];

    return this._request(`/repos/${owner}/${repo}/pulls/${pullNumber}/reviews`, {
      method: 'POST',
      body: JSON.stringify({
        commit_id: commitId,
        event: 'COMMENT',
        comments: comments.map(c => ({
          path: c.path,
          line: c.line,
          side: 'RIGHT',
          body: c.body,
        })),
      }),
    });
  }

  async dispatchRemediationPipeline({
    owner,
    repo,
    branchName,
    commitMessage,
    prTitle,
    prBody,
    files,
    reviewComments = [],
  }) {
    const defaultRef = await this.getDefaultBranchRef(owner, repo);
    await this.createBranch(owner, repo, branchName, defaultRef.sha);

    const treeSha = await this.createTree(owner, repo, defaultRef.sha, files);
    const commitSha = await this.createCommit(owner, repo, commitMessage, treeSha, defaultRef.sha);
    await this.updateBranchRef(owner, repo, branchName, commitSha);

    const pr = await this.createPullRequest(owner, repo, {
      title: prTitle,
      head: branchName,
      base: defaultRef.branch,
      body: prBody,
    });

    if (reviewComments.length > 0) {
      try {
        await this.addReviewComments(owner, repo, pr.number, commitSha, reviewComments);
      } catch (err) {
        console.warn(`[AEGIS-PR-DISPATCHER] Inline review comments notice: ${err.message}`);
      }
    }

    return {
      pullNumber: pr.number,
      pullUrl: pr.html_url,
      branchName,
      commitSha,
    };
  }
}
