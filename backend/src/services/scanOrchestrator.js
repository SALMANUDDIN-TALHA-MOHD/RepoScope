const https = require('https');
const aiSummaryService = require('./checks/aiSummaryService');
const CHECKS_REGISTRY = [
  require('./checks/tddCheck'),
  require('./checks/astCoverage'),
  require('./checks/codeQuality'),
  require('./checks/depAudit'),
  require('./checks/securityScan'),
];
function parseRepoUrl(repoUrl) {
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/.*)?$/);
  if (!match) throw new Error('Invalid GitHub repository URL');
  return { owner: match[1], repo: match[2] };
}
const GH_HEADERS = { Accept: 'application/vnd.github.v3+json', 'User-Agent': 'RepoScope/1.0', ...(process.env.GITHUB_TOKEN ? { Authorization: `token ${process.env.GITHUB_TOKEN}` } : {}) };
function fetchGitHubJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: GH_HEADERS }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => { try { if (res.statusCode >= 400) { reject(new Error(`GitHub API error ${res.statusCode}`)); } else { resolve(JSON.parse(data)); } } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error('Request timeout')); });
  });
}
async function buildFileTree(owner, repo, treeSha) {
  try {
    const data = await fetchGitHubJson(`https://api.github.com/repos/${owner}/${repo}/git/trees/${treeSha}?recursive=1`);
    return (data.tree || []).filter(item => item.type === 'blob').map(item => item.path);
  } catch { return []; }
}
function makeContentFetcher(owner, repo, sha) {
  const cache = {};
  return function getContent(filePath) {
    if (cache[filePath] !== undefined) return Promise.resolve(cache[filePath]);
    const url = `https://raw.githubusercontent.com/${owner}/${repo}/${sha}/${encodeURIComponent(filePath)}`;
    return new Promise(resolve => {
      const req = https.get(url, { headers: GH_HEADERS }, res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => { const result = res.statusCode === 200 ? data : null; cache[filePath] = result; resolve(result); });
      });
      req.on('error', () => { cache[filePath] = null; resolve(null); });
      req.setTimeout(8000, () => { req.destroy(); cache[filePath] = null; resolve(null); });
    });
  };
}
function runDiagnostics(tddModule) {
  const { isTestCommit, isTestCommitByFiles, isCodeCommit, analyse } = tddModule;
  const tests = [
    { name: 'Test 1 - isTestCommit("add unit tests for login")', pass: isTestCommit('add unit tests for login') === true },
    { name: 'Test 2 - isTestCommit("implement user auth") returns false', pass: isTestCommit('implement user auth') === false },
    { name: 'Test 3 - TDD ratio 100%', pass: (() => { const r = analyse([{ message: 'implement payment logic' }, { message: 'write tests for payment' }, { message: 'implement cart logic' }, { message: 'write tests for cart' }], []); return r.tddRatio === 100; })() },
    { name: 'Test 4 - TDD ratio 0%', pass: (() => { const r = analyse([{ message: 'write tests for auth' }, { message: 'write tests for login' }, { message: 'implement auth' }, { message: 'implement login' }], []); return r.tddRatio === 0; })() },
    { name: 'Test 5 - isCodeCommit("implement payment gateway")', pass: isCodeCommit('implement payment gateway') === true },
    { name: 'Test 6 - isTestCommit("add unit tests") returns true', pass: isTestCommit('add unit tests') === true },
    { name: 'Test 7 - isTestCommitByFiles detects test file paths', pass: isTestCommitByFiles(['src/__tests__/calculator.test.js', 'src/utils.js']) === true },
    { name: 'Test 8 - isTestCommitByFiles returns false for non-test files', pass: isTestCommitByFiles(['src/index.js', 'src/routes/auth.js']) === false },
  ];
  return tests.map(t => ({ ...t, status: t.pass ? 'pass' : 'fail' }));
}
async function orchestrateScan(repoUrl, requestedChecks = []) {
  const { owner, repo } = parseRepoUrl(repoUrl);
  const repoData = await fetchGitHubJson(`https://api.github.com/repos/${owner}/${repo}`);
  const defaultBranch = repoData.default_branch || 'main';
  const [page1, page2] = await Promise.all([
    fetchGitHubJson(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=100&page=1`).catch(() => []),
    fetchGitHubJson(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=100&page=2`).catch(() => []),
  ]);
  const commits = [...page1, ...page2];
  const latestSha = commits[0]?.sha || defaultBranch;
  const fileTree = await buildFileTree(owner, repo, latestSha);
  const getContent = makeContentFetcher(owner, repo, latestSha);
  const checksToRun = CHECKS_REGISTRY.filter(check => check.isDefault || requestedChecks.includes(check.name));
  const checkResults = {};
  await Promise.all(checksToRun.map(async check => {
    try { checkResults[check.name] = await check.run(fileTree, getContent, { commits }); }
    catch (err) { checkResults[check.name] = { checkName: check.name, error: err.message || 'Check failed' }; }
  }));
  let aiSummary = null;
  try {
    const tddResult = checkResults['tdd'] || null;
    const astResult = checkResults['ast-coverage'] || null;
    const cqResult  = checkResults['code-quality'] || null;
    const depResult = checkResults['Dependency Audit'] || null;
    const secResult = checkResults['Security Scan'] || null;
    const findings = {
      codeQuality: { filesScanned: cqResult?.filesAnalysed || astResult?.sourceFileCount || 0, functions: cqResult?.totalFunctions || 0, untestedFunctions: astResult?.untestedFunctions?.length || 0, tddRatio: tddResult?.tddRatio != null ? tddResult.tddRatio / 100 : 0, complexFunctions: (cqResult?.topComplexFunctions || cqResult?.functionsDetail || []).slice(0,5).map(f => ({ name: f.name || f.functionName || 'unknown', complexity: f.complexity || f.score || 0 })) },
      depAudit: depResult ? { lockFileFound: depResult.lockFileFound || false, totalPackages: depResult.totalPackages || 0, vulnerabilities: (depResult.vulnerabilities || []).map(v => ({ package: v.package || v.packageName || 'unknown', version: v.version || v.installedVersion || 'unknown', severity: (v.severity || 'low').toLowerCase(), cveIds: v.cveIds || v.aliases || [], fixedIn: v.fixedIn || v.patchedVersion || null })), bySeverity: depResult.bySeverity || { critical:0, high:0, medium:0, low:0 } } : null,
      secScan: secResult ? { findings: secResult.findings || [], filesScanned: secResult.filesScanned || 0, bySeverity: secResult.bySeverity || {} } : null,
    };
    const repoMeta = { repoName: `${owner}/${repo}`, language: repoData.language || 'JavaScript', stars: repoData.stargazers_count || 0, defaultBranch };
    aiSummary = await aiSummaryService.generateSummary(findings, repoMeta);
  } catch (err) {
    console.error('[scanOrchestrator] AI Summary error:', err.message);
    aiSummary = { overallHealth: 'AI analysis could not be generated.', codeQualityAnalysis: '', dependencyAnalysis: '', securityAnalysis: '', riskPrioritisation: [], positiveObservations: '', error: err.message };
  }
  const tddModule = require('./tddDetector');
  const diagnostics = runDiagnostics(tddModule);
  return {
    repoUrl, owner, repo, defaultBranch,
    scannedAt: new Date().toISOString(),
    totalCommits: commits.length,
    totalFiles: fileTree.length,
    tddAnalysis:     checkResults['tdd']              || null,
    astCoverage:     checkResults['ast-coverage']     || null,
    codeQuality:     checkResults['code-quality']     || null,
    dependencyAudit: checkResults['Dependency Audit'] || null,
    securityScan:    checkResults['Security Scan']    || null,
    aiSummary,
    checksRun: checksToRun.map(c => c.name),
    availableOptionalChecks: CHECKS_REGISTRY.filter(c => !c.isDefault).map(c => ({ name: c.name, description: c.description })),
    diagnostics,
    diagnosticsPassRate: Math.round((diagnostics.filter(t => t.pass).length / diagnostics.length) * 100),
  };
}
module.exports = { orchestrateScan, CHECKS_REGISTRY };
