/**
 * aiSummaryService.test.js - Week 8
 * TDD tests written BEFORE the implementation.
 * Run with: npx jest aiSummaryService.test.js
 *
 * These tests define exactly what aiSummaryService.js must do.
 * The service should pass every test below once built.
 *
 * Response shape from parseGeminiResponse / generateSummary:
 *   {
 *     overallHealth:        string,
 *     codeQualityAnalysis:  string,
 *     dependencyAnalysis:   string,
 *     securityAnalysis:     string,
 *     riskPrioritisation:   string[],
 *     positiveObservations: string,
 *     error?:               string   (only on failure)
 *   }
 */

const {
  buildPrompt,
  parseGeminiResponse,
  sanitiseSummary,
} = require('./aiSummaryService');

/* ------------------------------------------------------------------ */
/* SAMPLE DATA used across tests                                        */
/* ------------------------------------------------------------------ */

const sampleFindings = {
  codeQuality: {
    filesScanned: 12,
    functions: 34,
    untestedFunctions: 8,
    tddRatio: 0.42,
    complexFunctions: [
      { name: 'processPayment', complexity: 14 },
      { name: 'buildReport',    complexity: 11 },
    ],
  },
  depAudit: {
    lockFileFound: true,
    totalPackages: 87,
    vulnerabilities: [
      { package: 'lodash',  version: '4.17.11', severity: 'critical', cveIds: ['CVE-2019-10744'], fixedIn: '4.17.12' },
      { package: 'express', version: '4.17.0',  severity: 'high',     cveIds: ['CVE-2022-24999'], fixedIn: '4.17.3'  },
      { package: 'semver',  version: '5.7.0',   severity: 'medium',   cveIds: ['CVE-2022-25883'], fixedIn: '5.7.2'   },
    ],
    bySeverity: { critical: 1, high: 1, medium: 1, low: 0 },
  },
  secScan: {
    findings: [
      { file: 'src/auth.js',  line: 12, category: 'Secrets',       severity: 'critical', rule: 'jwt-secret',      label: 'JWT Secret',          snippet: 'jwt.sign(payload, "hardcoded")' },
      { file: 'src/db.js',    line: 5,  category: 'Secrets',       severity: 'critical', rule: 'db-conn-string',  label: 'DB Connection String', snippet: 'postgres://user:pass@host/db'   },
      { file: 'src/utils.js', line: 22, category: 'A03 Injection', severity: 'high',     rule: 'eval-usage',      label: 'eval() usage',         snippet: 'eval(userInput)'               },
    ],
    bySeverity: { critical: 2, high: 1, medium: 0, low: 0 },
  },
};

const sampleRepoMeta = {
  repoName:      'acme-corp/api-server',
  language:      'JavaScript',
  stars:         42,
  defaultBranch: 'main',
};

/* ------------------------------------------------------------------ */
/* buildPrompt                                                          */
/* ------------------------------------------------------------------ */

describe('buildPrompt', () => {
  let prompt;

  beforeAll(() => {
    prompt = buildPrompt(sampleFindings, sampleRepoMeta);
  });

  test('returns a non-empty string', () => {
    expect(typeof prompt).toBe('string');
    expect(prompt.length).toBeGreaterThan(100);
  });

  test('includes the repository name', () => {
    expect(prompt).toContain('acme-corp/api-server');
  });

  test('includes the TDD ratio', () => {
    expect(prompt).toContain('0.42');
  });

  test('includes the count of untested functions', () => {
    expect(prompt).toContain('8');
  });

  test('includes the CVE IDs from dependency audit', () => {
    expect(prompt).toContain('CVE-2019-10744');
    expect(prompt).toContain('CVE-2022-24999');
  });

  test('includes the critical package name', () => {
    expect(prompt).toContain('lodash');
  });

  test('includes the security finding labels', () => {
    expect(prompt).toContain('JWT Secret');
  });

  test('asks Gemini to respond as a senior engineer', () => {
    expect(prompt.toLowerCase()).toContain('senior engineer');
  });

  test('requests a plain English analysis', () => {
    expect(prompt.toLowerCase()).toMatch(/summary|plain.english|paragraph|analysis/);
  });

  test('requests a prioritised actions list', () => {
    expect(prompt.toLowerCase()).toMatch(/recommend|prioriti|action/);
  });

  test('does not contain em dashes', () => {
    expect(prompt).not.toContain('—');
    expect(prompt).not.toContain('–');
  });

  test('includes OVERALL_HEALTH section marker', () => {
    expect(prompt).toContain('OVERALL_HEALTH');
  });

  test('includes RISK_PRIORITISATION section marker', () => {
    expect(prompt).toContain('RISK_PRIORITISATION');
  });
});

/* ------------------------------------------------------------------ */
/* parseGeminiResponse                                                  */
/* ------------------------------------------------------------------ */

describe('parseGeminiResponse', () => {
  test('extracts all 6 sections from a well-formed Gemini response', () => {
    const raw = `
OVERALL_HEALTH:
This repository is at High Risk. Two hardcoded secrets expose the authentication system and the lodash dependency carries a known prototype pollution CVE.

CODE_QUALITY_ANALYSIS:
42% TDD ratio is below the 60% threshold. processPayment has cyclomatic complexity 14 and should be split into smaller functions.

DEPENDENCY_SECURITY_ANALYSIS:
1 critical CVE in lodash 4.17.11 (CVE-2019-10744). Update to 4.17.12 immediately.

SOURCE_CODE_SECURITY_ANALYSIS:
2 hardcoded secrets found: a JWT signing key and a database connection string with plaintext credentials.

RISK_PRIORITISATION:
1. Rotate the JWT secret and move it to an environment variable.
2. Run npm install lodash@4.17.12 to patch CVE-2019-10744.
3. Remove the eval() call in src/utils.js and replace with JSON.parse.

POSITIVE_OBSERVATIONS:
The project uses a lock file and all 87 packages were audited. The codebase is fully JavaScript which enables AST analysis.
    `;

    const result = parseGeminiResponse(raw);

    expect(result).toHaveProperty('overallHealth');
    expect(result).toHaveProperty('codeQualityAnalysis');
    expect(result).toHaveProperty('dependencyAnalysis');
    expect(result).toHaveProperty('securityAnalysis');
    expect(result).toHaveProperty('riskPrioritisation');
    expect(result).toHaveProperty('positiveObservations');

    expect(typeof result.overallHealth).toBe('string');
    expect(typeof result.codeQualityAnalysis).toBe('string');
    expect(Array.isArray(result.riskPrioritisation)).toBe(true);

    expect(result.overallHealth.length).toBeGreaterThan(20);
    expect(result.riskPrioritisation.length).toBeGreaterThanOrEqual(1);
  });

  test('riskPrioritisation is an array of individual items not one blob', () => {
    const raw = `
OVERALL_HEALTH:
The codebase has issues.

CODE_QUALITY_ANALYSIS:
Some complexity.

DEPENDENCY_SECURITY_ANALYSIS:
One critical CVE.

SOURCE_CODE_SECURITY_ANALYSIS:
One secret found.

RISK_PRIORITISATION:
1. Fix the JWT secret.
2. Update lodash.
3. Remove eval.

POSITIVE_OBSERVATIONS:
Lock file present.
    `;

    const result = parseGeminiResponse(raw);
    expect(result.riskPrioritisation.length).toBe(3);
    expect(result.riskPrioritisation[0]).toMatch(/JWT|jwt/i);
  });

  test('returns fallback values when response is empty', () => {
    const result = parseGeminiResponse('');
    expect(result.overallHealth).toBeTruthy();
    expect(result.riskPrioritisation).toEqual([]);
  });

  test('returns fallback values when response is null', () => {
    const result = parseGeminiResponse(null);
    expect(result.overallHealth).toBeTruthy();
    expect(result.riskPrioritisation).toEqual([]);
  });

  test('strips leading numbers and dots from riskPrioritisation items', () => {
    const raw = `
OVERALL_HEALTH:
Issues found.

CODE_QUALITY_ANALYSIS:
Some complexity.

DEPENDENCY_SECURITY_ANALYSIS:
One CVE.

SOURCE_CODE_SECURITY_ANALYSIS:
One secret.

RISK_PRIORITISATION:
1. First fix.
2. Second fix.

POSITIVE_OBSERVATIONS:
Good lock file.
    `;
    const result = parseGeminiResponse(raw);
    // Items should not start with "1." etc
    result.riskPrioritisation.forEach(r => {
      expect(r).not.toMatch(/^\d+\./);
    });
  });

  test('handles response with no RISK_PRIORITISATION section gracefully', () => {
    const raw = `OVERALL_HEALTH:\nThe repo looks good overall with minor issues.`;
    const result = parseGeminiResponse(raw);
    expect(result.overallHealth).toContain('looks good');
    expect(result.riskPrioritisation).toEqual([]);
  });

  test('overallHealth does not contain em dashes after parsing', () => {
    const raw = `
OVERALL_HEALTH:
This repo is at Medium Risk - some issues need attention.

CODE_QUALITY_ANALYSIS:
Average complexity.

DEPENDENCY_SECURITY_ANALYSIS:
No critical CVEs.

SOURCE_CODE_SECURITY_ANALYSIS:
No secrets found.

RISK_PRIORITISATION:
1. Improve TDD ratio.

POSITIVE_OBSERVATIONS:
Good test coverage.
    `;
    const result = parseGeminiResponse(raw);
    expect(result.overallHealth).not.toContain('—');
    expect(result.overallHealth).not.toContain('–');
  });
});

/* ------------------------------------------------------------------ */
/* sanitiseSummary                                                      */
/* ------------------------------------------------------------------ */

describe('sanitiseSummary', () => {
  test('removes em dashes (U+2014) from text', () => {
    const input = 'This repo has issues - some critical—others minor.';
    const result = sanitiseSummary(input);
    expect(result).not.toContain('—');
  });

  test('removes en dashes (U+2013) from text', () => {
    const input = 'Score range: 0–5 is good.';
    const result = sanitiseSummary(input);
    expect(result).not.toContain('–');
  });

  test('trims leading and trailing whitespace', () => {
    const result = sanitiseSummary('   hello   ');
    expect(result).toBe('hello');
  });

  test('returns fallback string for empty input', () => {
    expect(sanitiseSummary('')).toBeTruthy();
    expect(sanitiseSummary(null)).toBeTruthy();
    expect(sanitiseSummary(undefined)).toBeTruthy();
  });

  test('does not alter normal text without dashes', () => {
    const input = 'The repository has 3 critical issues.';
    expect(sanitiseSummary(input)).toBe(input);
  });
});

/* ------------------------------------------------------------------ */
/* generateSummary - integration test with Gemini mocked               */
/* ------------------------------------------------------------------ */

describe('generateSummary (Gemini mocked)', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.mock('@google/generative-ai', () => ({
      GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockReturnValue({
          generateContent: jest.fn().mockResolvedValue({
            response: {
              text: () => `
OVERALL_HEALTH:
This repository is at High Risk. Two hardcoded secrets were found, and the lodash dependency has a known prototype pollution CVE.

CODE_QUALITY_ANALYSIS:
42% TDD ratio is below the recommended 60%. The processPayment function has complexity 14 and should be refactored.

DEPENDENCY_SECURITY_ANALYSIS:
1 critical vulnerability in lodash 4.17.11 (CVE-2019-10744). Run npm install lodash@4.17.12 immediately.

SOURCE_CODE_SECURITY_ANALYSIS:
2 hardcoded secrets found in src/auth.js (JWT secret) and src/db.js (database connection string).

RISK_PRIORITISATION:
1. Rotate the JWT secret and move it to an environment variable.
2. Update lodash to 4.17.12 to patch CVE-2019-10744.
3. Replace eval() in src/utils.js with a safe JSON parser.

POSITIVE_OBSERVATIONS:
The project uses a package lock file. All 87 packages were audited against the OSV.dev database.
              `,
            },
          }),
        }),
      })),
    }));
  });

  test('returns overallHealth string and riskPrioritisation array', async () => {
    const { generateSummary } = require('./aiSummaryService');
    const result = await generateSummary(sampleFindings, sampleRepoMeta);

    expect(result).toHaveProperty('overallHealth');
    expect(result).toHaveProperty('codeQualityAnalysis');
    expect(result).toHaveProperty('dependencyAnalysis');
    expect(result).toHaveProperty('securityAnalysis');
    expect(result).toHaveProperty('riskPrioritisation');
    expect(result).toHaveProperty('positiveObservations');

    expect(typeof result.overallHealth).toBe('string');
    expect(Array.isArray(result.riskPrioritisation)).toBe(true);
    expect(result.overallHealth.length).toBeGreaterThan(10);
    expect(result.riskPrioritisation.length).toBeGreaterThan(0);
  });

  test('returns fallback shape when Gemini throws an error', async () => {
    jest.resetModules();
    jest.mock('@google/generative-ai', () => ({
      GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockReturnValue({
          generateContent: jest.fn().mockRejectedValue(new Error('API quota exceeded')),
        }),
      })),
    }));

    const { generateSummary } = require('./aiSummaryService');
    const result = await generateSummary(sampleFindings, sampleRepoMeta);

    expect(result.overallHealth).toBeTruthy();
    expect(result.riskPrioritisation).toEqual([]);
    expect(result.error).toBeTruthy();
  });

  test('overallHealth does not contain em dashes', async () => {
    const { generateSummary } = require('./aiSummaryService');
    const result = await generateSummary(sampleFindings, sampleRepoMeta);
    expect(result.overallHealth).not.toContain('—');
    expect(result.overallHealth).not.toContain('–');
  });

  test('returns fallback shape when GEMINI_API_KEY is not set', async () => {
    jest.resetModules();
    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    jest.mock('@google/generative-ai', () => ({
      GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockReturnValue({
          generateContent: jest.fn().mockRejectedValue(new Error('API key not valid')),
        }),
      })),
    }));

    const { generateSummary } = require('./aiSummaryService');
    const result = await generateSummary(sampleFindings, sampleRepoMeta);

    expect(result.overallHealth).toBeTruthy();
    expect(result.riskPrioritisation).toEqual([]);
    expect(result.error).toBeTruthy();

    if (originalKey) process.env.GEMINI_API_KEY = originalKey;
  });
});