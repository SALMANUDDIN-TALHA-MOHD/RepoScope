// backend/src/services/checks/aiSummaryService.js
// Groq AI summary - CommonJS module

'use strict';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Models tried in order until one succeeds
const GROQ_MODELS  = [
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
];
const TIMEOUT_MS   = 25000;

// ---- safe fetch: works in Node 18+ (native) and older Node with node-fetch ----
async function safeFetch(url, options) {
  if (typeof fetch === 'function') {
    return fetch(url, options);
  }
  // try node-fetch as fallback
  try {
    const nodeFetch = require('node-fetch');
    const fn = nodeFetch.default || nodeFetch;
    return fn(url, options);
  } catch (e) {
    throw new Error('No fetch available. Run: npm install node-fetch@2 in the backend folder.');
  }
}

// ---- strip em dashes and curly quotes ----
function sanitise(text) {
  if (!text) return '';
  return text
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .trim();
}

// ---- build the prompt from whatever scan data we have ----
function buildPrompt(scanData) {
  const repo = scanData.repoName || scanData.repo || 'unknown-repo';

  const tdd = scanData.tddResult || scanData.tddAnalysis || {};
  const ast = scanData.astCoverage || {};
  const cq  = scanData.codeQuality || {};
  const dep = scanData.dependencyAudit || scanData.depAudit || {};
  const sec = scanData.securityScan || scanData.secScan || {};

  const tddRatio   = tdd.tddRatio ?? 0;
  const tddPairs   = tdd.tddPairedCommits || tdd.tddPairs || tdd.tddCount || 0;
  const tddCommits = tdd.implementationCommits || tdd.codeCount || tdd.totalCommits || 0;

  const astPct       = ast.coveragePercent || ast.coverage || 0;
  const testedFns    = (ast.testedFunctions   || []).slice(0, 8).map(f => typeof f === 'string' ? f : f.name).join(', ') || 'none';
  const untestedFns  = (ast.untestedFunctions || []).slice(0, 8).map(f => typeof f === 'string' ? f : f.name).join(', ') || 'none';

  const avgComplexity  = cq.avgComplexity || 'N/A';
  const complexFns     = (cq.complexFunctions || []).slice(0, 6).map(f => `${f.name || 'fn'}() in ${f.file || 'unknown'} (complexity ${f.complexity})`).join('; ') || 'none';
  const smells         = (cq.smells || []).slice(0, 5).map(s => `${s.type}: ${s.detail || ''}`).join('; ') || 'none';

  const depTotal = dep.totalVulnerabilities || (dep.vulnerabilities || []).length || 0;
  const depList  = dep.lockFileFound === false
    ? 'No lock file found - not a Node.js project.'
    : (dep.vulnerabilities || []).slice(0, 6).map(v =>
        `${v.package}@${v.version} - ${v.id || 'CVE unknown'} (${v.severity || 'unknown'}) fix: ${v.fixedVersion || 'none'}`
      ).join('; ') || 'No vulnerabilities found.';

  const secTotal = (sec.findings || []).length;
  const secList  = (sec.findings || []).slice(0, 6).map(f =>
    `[${(f.severity||'?').toUpperCase()}] ${f.label || f.type} in ${f.file || '?'}${f.line ? ':'+f.line : ''} (${f.category || 'General'})`
  ).join('; ') || 'No security findings.';

  return `You are a principal software engineer writing a thorough, professional engineering review for the GitHub repository "${repo}". Use ONLY the scan data provided below. Do not invent facts, but deeply explain what every data point means, why it matters to the team, where the risk or problem lives in the codebase, and exactly how to fix or improve it.

SCAN DATA:
TDD ratio: ${tddRatio}% (${tddCommits} implementation commits, ${tddPairs} TDD pairs confirmed)
AST function coverage: ${astPct}% (tested: ${testedFns} | untested: ${untestedFns})
Code quality: average complexity ${avgComplexity} | complex functions: ${complexFns} | smells: ${smells}
Dependencies: ${depTotal} vulnerabilities | ${depList}
Security: ${secTotal} findings | ${secList}

Write your response with EXACTLY these 6 section headers, each on its own line in ALL CAPS followed by a colon. Every section must be a minimum of 6-8 full sentences of detailed prose. No single-sentence summaries. Explain everything in depth.

OVERALL_HEALTH:
Write a comprehensive summary of the overall state of this repository. Do NOT assign a letter grade. Instead, describe in detail what the combination of TDD ratio, AST coverage, code complexity, dependency security, and source code security findings tells us about the maturity and reliability of this codebase. Explain what these numbers mean for a team trying to maintain, extend, or onboard new developers onto this project. Describe what the most urgent areas of concern are and why. Explain what a healthy version of this repository would look like, and how far or close this repo currently is from that ideal. Discuss the cumulative risk these findings represent for the product in production.

CODE_QUALITY_ANALYSIS:
Begin by explaining what the average cyclomatic complexity of ${avgComplexity} means in engineering terms - what does this number indicate about how testable, readable, and maintainable the code is. Explain the generally accepted complexity thresholds (1-5 simple, 6-10 moderate, 11-20 complex, 20+ unmaintainable) and where this repo falls. If complex functions were found, go through each one by name: explain what high complexity in that function means specifically, what kinds of bugs or regressions are likely to emerge from it, how difficult it is to write unit tests for it at this complexity level, and give a concrete step-by-step refactoring approach. If code smells were detected, explain each smell type in depth: what pattern it represents, why it is considered harmful, what it tells us about how the code evolved, and what the correct restructuring looks like. If no smells or complex functions were found, explain what this means and what proactive quality measures the team should adopt to maintain this standard.

DEPENDENCY_SECURITY_ANALYSIS:
Explain the overall dependency security posture of this repository. For each CVE found, provide a full explanation: the exact package name and affected version, a plain-English description of what the vulnerability is and how it can be exploited, what an attacker could achieve if they exploited it (data theft, remote code execution, denial of service etc), the CVSS severity rating and what that means in practice, and the exact npm command to remediate it. If no lock file was found, explain in depth why the absence of a lock file is a critical operational risk: what happens during CI builds without one, how transitive dependency versions can silently change, and provide the exact sequence of commands to initialise a lock file. If no vulnerabilities were found, explain why this is still not a reason to be complacent, what the team should do on an ongoing basis (scheduled npm audit in CI, Dependabot or Renovate configuration, reviewing transitive dependencies), and how to maintain this clean state over time.

SOURCE_CODE_SECURITY_ANALYSIS:
Provide a thorough analysis of every security finding from the scan. For each finding, explain: the exact file path and line number where the issue exists, what type of vulnerability this is using its full technical name, which OWASP Top 10 2021 category it maps to and why that category is considered high-risk, the specific attack scenario an adversary would use to exploit this finding against a live deployment, what the business impact would be if exploited (data breach, credential theft, service disruption), and a detailed remediation plan including an exact before-and-after code example showing the insecure code and the corrected version. If no security findings were detected, explain what a clean security scan means, what types of vulnerabilities the scanner checks for, and what additional manual or automated security practices the team should adopt to maintain this posture.

RISK_PRIORITISATION:
Provide a numbered list of the top 3-5 most critical actions this team must take, ordered from highest to lowest urgency. For each item: state exactly what must be done and reference the specific file, function name, CVE ID, or metric it relates to. Explain in detail why this item ranks at this priority - what is the consequence of leaving it unaddressed for 1 week, 1 month, or 1 year. Describe the concrete first step a developer should take today to begin addressing it. Estimate the effort level (hours vs days vs sprint) so the team can plan accordingly.

POSITIVE_OBSERVATIONS:
Identify 2-3 genuine strengths from the scan data, referencing specific numbers and findings. For each strength, explain what this result indicates about the engineering culture or practices of the team. Explain how rare or valuable this strength is compared to typical open-source or production repositories. Describe how the team can build on this strength to improve the weaker areas of the codebase identified above.

Rules: no markdown (no # headers, no ** bold, no asterisk lists), no em dashes, no grading letters. Write everything in clear, detailed, professional prose paragraphs. Use plain numbered lists only in RISK_PRIORITISATION. Every section must contain substantial depth - imagine you are writing a report a CTO will read.`;
}

// ---- parse the 6 sections out of the raw response ----
function parseSections(raw) {
  if (!raw) return null;
  const headers = [
    'OVERALL_HEALTH',
    'CODE_QUALITY_ANALYSIS',
    'DEPENDENCY_SECURITY_ANALYSIS',
    'SOURCE_CODE_SECURITY_ANALYSIS',
    'RISK_PRIORITISATION',
    'POSITIVE_OBSERVATIONS',
  ];
  const pattern = headers.join(':|') + ':';
  const regex = new RegExp(`(${pattern})`, 'g');
  const parts = raw.split(regex).filter(s => s.trim());

  const map = {};
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i].replace(/:$/, '').trim();
    if (headers.includes(key)) {
      map[key] = sanitise(parts[i + 1] || '');
    }
  }

  return {
    overall:      map['OVERALL_HEALTH']               || '',
    codeQuality:  map['CODE_QUALITY_ANALYSIS']         || '',
    dependencies: map['DEPENDENCY_SECURITY_ANALYSIS']  || '',
    security:     map['SOURCE_CODE_SECURITY_ANALYSIS'] || '',
    riskPriority: map['RISK_PRIORITISATION']           || '',
    positives:    map['POSITIVE_OBSERVATIONS']         || '',
    raw,
  };
}

// ---- call one model, return { ok, data, bodyText, status } ----
async function tryModel(model, prompt, apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    console.log('[AI] Trying model:', model);
    const res = await safeFetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey.trim(),
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 6000,
        messages: [
          {
            role: 'system',
            content: 'You are a senior software engineer. Write concise, evidence-based code reviews in plain English. No markdown. No em dashes.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const bodyText = await res.text();
    return { ok: res.ok, status: res.status, bodyText };
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      return { ok: false, status: 0, bodyText: 'timeout' };
    }
    return { ok: false, status: 0, bodyText: err.message };
  }
}

// ---- main export ----
async function runAiSummary(scanData) {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey || apiKey.trim() === '') {
    console.error('[AI] GROQ_API_KEY is not set in .env - add it and restart the server');
    return { error: 'GROQ_API_KEY not set in backend .env file', sections: null };
  }

  if (!apiKey.startsWith('gsk_')) {
    console.error('[AI] GROQ_API_KEY looks wrong - Groq keys start with gsk_');
    return { error: 'GROQ_API_KEY format is wrong - must start with gsk_', sections: null };
  }

  const prompt = buildPrompt(scanData);
  let lastError = 'No models available';

  for (const model of GROQ_MODELS) {
    const { ok, status, bodyText } = await tryModel(model, prompt, apiKey);

    if (!ok) {
      console.error('[AI] Model', model, 'returned HTTP', status, ':', bodyText.slice(0, 200));
      lastError = 'HTTP ' + status + ' from ' + model + ': ' + bodyText.slice(0, 150);
      continue; // try next model
    }

    let data;
    try {
      data = JSON.parse(bodyText);
    } catch (e) {
      console.error('[AI] Model', model, 'returned invalid JSON');
      lastError = 'Invalid JSON from ' + model;
      continue;
    }

    const rawText = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';

    if (!rawText || rawText.trim() === '') {
      console.error('[AI] Model', model, 'returned empty content');
      lastError = 'Empty response from ' + model;
      continue;
    }

    console.log('[AI] Got', rawText.length, 'chars from', model, '- parsing sections...');
    const sections = parseSections(rawText);

    return {
      error: null,
      sections,
      model: (data.model || model),
      usage: data.usage || null,
    };
  }

  // all models failed
  console.error('[AI] All models failed. Last error:', lastError);
  return { error: lastError, sections: null };
}

// Export under both names so scanOrchestrator.js works regardless of which name it uses
module.exports = {
  runAiSummary,
  generateSummary: runAiSummary,
};