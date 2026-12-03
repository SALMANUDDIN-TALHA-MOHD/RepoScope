/**
 * generatePDF.js  --  RepoScope Academic Research Report
 * Proper research-paper layout: title page, table of contents,
 * numbered sections, narrative prose, clean academic typography.
 * No dark backgrounds. No em dashes. No AI-looking bullet walls.
 * jsPDF loaded via CDN -- no npm install required.
 *
 * Place this file at:  src/utils/generatePDF.js
 */

/* ── Palette (white paper) ──────────────────────────────────────────── */
const K = {
  black:   [20,  20,  26],
  dkgray:  [55,  55,  65],
  mdgray:  [105, 105, 118],
  ltgray:  [175, 175, 188],
  rule:    [210, 210, 220],
  pageBg:  [255, 255, 255],
  accent:  [22,  120, 60],   // deep green -- header bar, headings
  accentL: [240, 250, 244],  // very light green -- shaded boxes
  green:   [22,  163, 74],
  amber:   [161, 100, 0],
  red:     [192, 38,  38],
  blue:    [29,  78,  216],
  purple:  [109, 40,  217],
};

/* severity -> colour */
function sevC(s) {
  if (!s) return K.mdgray;
  const v = s.toLowerCase();
  if (v === 'critical') return K.red;
  if (v === 'high')     return [185, 85, 0];
  if (v === 'medium')   return K.purple;
  if (v === 'low')      return K.green;
  return K.mdgray;
}
function qualC(r) {
  if (!r) return K.mdgray;
  const v = r.toLowerCase();
  if (v === 'excellent')         return K.green;
  if (v === 'good')              return [15, 130, 60];
  if (v === 'moderate')          return K.amber;
  if (v === 'needs-improvement') return K.red;
  return K.mdgray;
}
function cxC(n) {
  const v = Number(n) || 0;
  if (v <= 5)  return K.green;
  if (v <= 10) return K.amber;
  return K.red;
}
function cap(str, max) {
  if (!str) return '';
  const s = String(str);
  return s.length > max ? s.slice(0, max - 1) + '...' : s;
}

/* ════════════════════════════════════════════════════════════════════════
   REPORT BUILDER
   ════════════════════════════════════════════════════════════════════════ */
class AcademicPDF {
  constructor(doc, repoName, scanUrl) {
    this.doc      = doc;
    this.repo     = repoName;
    this.url      = scanUrl;
    this.W        = doc.internal.pageSize.getWidth();   // 210 mm
    this.H        = doc.internal.pageSize.getHeight();  // 297 mm
    this.L        = 25;                   // left margin
    this.R        = 25;                   // right margin
    this.TW       = this.W - this.L - this.R;  // text width
    this.y        = 0;
    this.pn       = 0;                    // page number (0 = cover, 1 = TOC)
    this.sections = [];                   // [{num, title, page}] filled during build
  }

  /* ── background ─────────────────────────────────────────── */
  bg() {
    this.doc.setFillColor(...K.pageBg);
    this.doc.rect(0, 0, this.W, this.H, 'F');
  }

  /* ── running header (content pages only) ───────────────── */
  runningHead(sectionLabel) {
    const { doc, W, L, R } = this;
    // top rule
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.4);
    doc.line(L, 12, W - R, 12);
    // left: short title
    doc.setFontSize(7.5);
    doc.setFont('times', 'italic');
    doc.setTextColor(...K.mdgray);
    doc.text(cap(this.repo, 55), L, 9.5);
    // right: section
    doc.setFont('times', 'normal');
    doc.text(sectionLabel, W - R, 9.5, { align: 'right' });
    this.y = 22;
  }

  /* ── page footer ────────────────────────────────────────── */
  foot() {
    const { doc, W, L, R, H } = this;
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.3);
    doc.line(L, H - 14, W - R, H - 14);
    doc.setFontSize(8);
    doc.setFont('times', 'normal');
    doc.setTextColor(...K.mdgray);
    doc.text('RepoScope Repository Analysis Report', L, H - 9);
    if (this.pn > 1) {
      doc.text(String(this.pn - 1), W / 2, H - 9, { align: 'center' });
    }
    doc.text(new Date().getFullYear().toString(), W - R, H - 9, { align: 'right' });
  }

  /* ── start new content page ─────────────────────────────── */
  newPage(label) {
    this.foot();
    this.doc.addPage();
    this.pn++;
    this.bg();
    this.runningHead(label || '');
  }

  /* ── guard: new page if less than `need` mm remain ─────── */
  guard(need, label) {
    if (this.y + need > this.H - 20) this.newPage(label);
  }

  /* ══════════════════════════════════════════
     TYPOGRAPHIC PRIMITIVES
     ══════════════════════════════════════════ */

  /* centred text */
  centred(text, size, font, style, col) {
    const { doc, W } = this;
    doc.setFontSize(size);
    doc.setFont(font || 'times', style || 'normal');
    doc.setTextColor(...(col || K.black));
    const lines = doc.splitTextToSize(String(text), this.TW);
    for (const line of lines) {
      doc.text(line, W / 2, this.y, { align: 'center' });
      this.y += size * 0.45;
    }
  }

  /* section heading (numbered, with green left border) */
  secHead(num, title) {
    this.guard(16);
    const { doc, L, TW } = this;
    // accent left bar
    doc.setFillColor(...K.accent);
    doc.rect(L, this.y - 6, 2.5, 9, 'F');
    // number + title
    doc.setFontSize(13);
    doc.setFont('times', 'bold');
    doc.setTextColor(...K.accent);
    doc.text(`${num}.  ${title}`, L + 6, this.y);
    this.y += 3;
    // underline rule
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.5);
    doc.line(L + 6, this.y, L + TW, this.y);
    this.y += 7;
  }

  /* sub-heading */
  subHead(label) {
    this.guard(10);
    const { doc, L } = this;
    doc.setFontSize(10.5);
    doc.setFont('times', 'bold');
    doc.setTextColor(...K.dkgray);
    doc.text(label, L, this.y);
    this.y += 6.5;
  }

  /* body paragraph (Times, justified-ish) */
  body(text, col, indent) {
    if (!text) return;
    const { doc, L, TW } = this;
    const x = L + (indent || 0);
    doc.setFontSize(10);
    doc.setFont('times', 'normal');
    doc.setTextColor(...(col || K.black));
    const lines = doc.splitTextToSize(String(text), TW - (indent || 0));
    for (const line of lines) {
      this.guard(6.5);
      doc.text(line, x, this.y);
      this.y += 5.8;
    }
    this.y += 1.5;
  }

  /* smaller caption / note text */
  note(text, col) {
    if (!text) return;
    const { doc, L, TW } = this;
    doc.setFontSize(8.5);
    doc.setFont('times', 'italic');
    doc.setTextColor(...(col || K.mdgray));
    const lines = doc.splitTextToSize(String(text), TW);
    for (const line of lines) {
      this.guard(5.5);
      doc.text(line, L, this.y);
      this.y += 5;
    }
    this.y += 1;
  }

  /* monospaced small text (file paths, code) */
  mono(text, col) {
    if (!text) return;
    const { doc, L, TW } = this;
    doc.setFontSize(8);
    doc.setFont('courier', 'normal');
    doc.setTextColor(...(col || K.dkgray));
    const lines = doc.splitTextToSize(String(text), TW - 4);
    for (const line of lines) {
      this.guard(5.5);
      doc.text(line, L + 3, this.y);
      this.y += 5;
    }
  }

  /* horizontal rule */
  rule(w) {
    const { doc, L, TW } = this;
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(w || 0.3);
    doc.line(L, this.y, L + TW, this.y);
    this.y += 5;
  }

  /* blank vertical space */
  sp(mm) { this.y += mm || 4; }

  /* label : value pair */
  kv(label, value, vCol) {
    this.guard(7);
    const { doc, L } = this;
    doc.setFontSize(9.5);
    doc.setFont('times', 'bold');
    doc.setTextColor(...K.dkgray);
    doc.text(label + ':', L, this.y);
    doc.setFont('times', 'normal');
    doc.setTextColor(...(vCol || K.black));
    const lines = doc.splitTextToSize(String(value ?? 'N/A'), this.TW - 52);
    doc.text(lines[0], L + 52, this.y);
    this.y += 6;
    for (let i = 1; i < lines.length; i++) {
      this.guard(6);
      doc.text(lines[i], L + 52, this.y);
      this.y += 6;
    }
  }

  /* shaded callout box */
  callout(text, col) {
    if (!text) return;
    const { doc, L, TW } = this;
    this.guard(18);
    const lines = doc.splitTextToSize(String(text), TW - 12);
    const h = lines.length * 5.5 + 10;
    // light fill
    const c = col || K.accent;
    doc.setFillColor(c[0], c[1], c[2]);
    doc.setGState(doc.GState({ opacity: 0.07 }));
    doc.rect(L, this.y, TW, h, 'F');
    doc.setGState(doc.GState({ opacity: 1 }));
    // left accent bar
    doc.setFillColor(...c);
    doc.rect(L, this.y, 3, h, 'F');
    this.y += 7;
    doc.setFontSize(9.5);
    doc.setFont('times', 'italic');
    doc.setTextColor(...c);
    for (const line of lines) {
      this.guard(5.5);
      doc.text(line, L + 7, this.y);
      this.y += 5.5;
    }
    this.y += 4;
  }

  /* progress bar */
  bar(pct, col) {
    const { doc, L, TW } = this;
    this.guard(14);
    const h = 6, w = TW;
    doc.setFillColor(...K.rule);
    doc.roundedRect(L, this.y, w, h, h / 2, h / 2, 'F');
    if (pct > 0) {
      doc.setFillColor(...col);
      doc.roundedRect(L, this.y, Math.max(h, w * Math.min(pct / 100, 1)), h, h / 2, h / 2, 'F');
    }
    doc.setFontSize(8.5);
    doc.setFont('times', 'bold');
    doc.setTextColor(...col);
    doc.text(`${pct}%`, L + w + 4, this.y + 4.5);
    this.y += 11;
  }

  /* status badge (inline) */
  badge(label, col, x, y) {
    const { doc } = this;
    const text = String(label || '').toUpperCase();
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    const tw = doc.getTextWidth(text);
    const pw = tw + 6, ph = 5.5;
    doc.setFillColor(col[0], col[1], col[2]);
    doc.setGState(doc.GState({ opacity: 0.12 }));
    doc.roundedRect(x, y - 4.2, pw, ph, 1.2, 1.2, 'F');
    doc.setGState(doc.GState({ opacity: 1 }));
    doc.setDrawColor(...col);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y - 4.2, pw, ph, 1.2, 1.2, 'D');
    doc.setTextColor(...col);
    doc.text(text, x + 3, y);
    return pw + 4;
  }

  /* ════════════════════════════════════════════════════════════════════════
     PAGE 0 -- TITLE PAGE
     ════════════════════════════════════════════════════════════════════════ */
  buildTitle(scanData) {
    this.pn = 0;
    this.bg();

    const { doc, W, H, L, R, TW } = this;

    /* ── top colour band ── */
    doc.setFillColor(...K.accent);
    doc.rect(0, 0, W, 5, 'F');

    /* ── institution line ── */
    this.y = 32;
    this.centred('REPOSCOPE PLATFORM  |  AUTOMATED CODE ANALYSIS DIVISION', 7.5, 'helvetica', 'normal', K.mdgray);
    this.sp(2);

    /* ── thin rule ── */
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.4);
    doc.line(L + 20, this.y, W - R - 20, this.y);
    this.sp(14);

    /* ── main title ── */
    this.centred('Repository Analysis Report', 24, 'times', 'bold', K.black);
    this.sp(5);
    this.centred('A Comprehensive Static Code Evaluation', 13, 'times', 'italic', K.dkgray);
    this.sp(16);

    /* ── repo name box ── */
    const boxY = this.y;
    doc.setFillColor(...K.accentL);
    doc.rect(L + 10, boxY, TW - 20, 22, 'F');
    doc.setDrawColor(...K.accent);
    doc.setLineWidth(0.5);
    doc.rect(L + 10, boxY, TW - 20, 22, 'D');
    this.y = boxY + 7;
    this.centred('Repository', 8, 'times', 'italic', K.mdgray);
    this.y = boxY + 14;
    const repoLabel = cap(this.repo, 60);
    this.centred(repoLabel, repoLabel.length > 35 ? 13 : 16, 'times', 'bold', K.accent);
    this.y = boxY + 22;
    this.sp(5);
    this.centred(cap(this.url, 80), 8, 'times', 'normal', K.blue);
    this.sp(16);

    /* ── thin rule ── */
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.4);
    doc.line(L + 20, this.y, W - R - 20, this.y);
    this.sp(16);

    /* ── metadata block ── */
    const tdd     = scanData?.tddAnalysis    ?? {};
    const ast     = scanData?.astCoverage    ?? {};
    const cq      = scanData?.codeQuality    ?? {};
    const dep     = scanData?.dependencyAudit ?? {};
    const sec     = scanData?.securityScan   ?? {};
    const totalF  = scanData?.totalFiles     ?? scanData?.summary?.totalFiles ?? 0;
    const totalC  = scanData?.totalCommits   ?? scanData?.summary?.totalCommits ?? 0;
    const scanDate = scanData?.scannedAt
      ? new Date(scanData.scannedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
      : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

    const meta = [
      ['Analysis Date',   scanDate],
      ['Files Reviewed',  totalF.toLocaleString()],
      ['Commits Reviewed',totalC.toLocaleString()],
      ['Report Type',     'Static Analysis  |  AI-Augmented Engineering Review'],
    ];
    const colX = W / 2 - 36;
    const valX = W / 2 + 4;
    doc.setFontSize(9.5);
    for (const [lbl, val] of meta) {
      doc.setFont('times', 'bold');
      doc.setTextColor(...K.dkgray);
      doc.text(lbl + ':', colX, this.y, { align: 'right' });
      doc.setFont('times', 'normal');
      doc.setTextColor(...K.black);
      doc.text(val, valX, this.y);
      this.y += 7;
    }
    this.sp(14);

    /* ── abstract ── */
    const tddR   = tdd.tddRatio ?? 0;
    const astPct = ast.coveragePercent ?? ast.coverage ?? null;
    const depVul = (dep.vulnerabilities || []).length;
    const secFnd = (sec.findings || []).length;
    const cqR    = (cq.overallRating ?? 'N/A').replace('-', ' ');

    // box
    const absY = this.y;
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.4);
    doc.rect(L, absY, TW, 1, 'FD'); // top rule
    this.y = absY + 7;

    doc.setFontSize(10.5);
    doc.setFont('times', 'bold');
    doc.setTextColor(...K.black);
    this.centred('Abstract', 10.5, 'times', 'bold', K.black);
    this.sp(3);

    const abstractText = `This report presents the findings of an automated static analysis of the GitHub repository "${this.repo}". The analysis examined ${totalF.toLocaleString()} source files and ${totalC} commits, applying six complementary evaluation frameworks: Test-Driven Development (TDD) adherence detection, Abstract Syntax Tree (AST) function-level coverage measurement, cyclomatic complexity and code quality scoring, open-source dependency vulnerability auditing against the OSV.dev database, source code pattern-based security scanning, and AI-augmented engineering review generated by a large language model. The repository recorded a TDD ratio of ${tddR}%${astPct != null ? `, an AST function coverage of ${astPct}%` : ''}, and a code quality rating of ${cqR}. The dependency audit identified ${depVul} vulnerabilit${depVul === 1 ? 'y' : 'ies'} and the security scan identified ${secFnd} finding${secFnd !== 1 ? 's' : ''}. This document presents a section-by-section discussion of each finding and a prioritised set of remediation recommendations suitable for engineering teams.`;

    doc.setFontSize(9.5);
    doc.setFont('times', 'normal');
    doc.setTextColor(...K.black);
    const absLines = doc.splitTextToSize(abstractText, TW - 10);
    for (const line of absLines) {
      doc.text(line, L + 5, this.y);
      this.y += 5.6;
    }
    this.sp(5);

    // keywords
    const techHints = extractTechStack(scanData);
    if (techHints.length > 0) {
      doc.setFontSize(9);
      doc.setFont('times', 'italic');
      doc.setTextColor(...K.mdgray);
      const kw = `Keywords: ${techHints.join(', ')}, static analysis, code quality, security audit`;
      doc.text(doc.splitTextToSize(kw, TW - 10), L + 5, this.y);
    }

    /* ── bottom rule ── */
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.3);
    doc.line(L, H - 18, W - R, H - 18);
    doc.setFontSize(8);
    doc.setFont('times', 'normal');
    doc.setTextColor(...K.mdgray);
    doc.text('Prepared by RepoScope  |  Automated Repository Intelligence Platform', W / 2, H - 12, { align: 'center' });
    doc.text(scanDate, W / 2, H - 7, { align: 'center' });

    /* ── bottom green band ── */
    doc.setFillColor(...K.accent);
    doc.rect(0, H - 3, W, 3, 'F');

    // store scanData for later sections
    this._sd = scanData;
    this._scanDate = scanDate;
    this._tddR = tddR;
    this._astPct = astPct;
    this._depVul = depVul;
    this._secFnd = secFnd;
    this._cqR = cqR;
  }

  /* ════════════════════════════════════════════════════════════════════════
     PAGE 1 -- TABLE OF CONTENTS
     ════════════════════════════════════════════════════════════════════════ */
  buildTOC() {
    this.foot();
    this.doc.addPage();
    this.pn = 1;
    this.bg();

    const { doc, W, L, TW } = this;

    // green top band
    doc.setFillColor(...K.accent);
    doc.rect(0, 0, W, 5, 'F');

    this.y = 24;
    this.centred('Table of Contents', 16, 'times', 'bold', K.black);
    this.sp(4);
    doc.setDrawColor(...K.rule);
    doc.setLineWidth(0.4);
    doc.line(L + 20, this.y, W - 25 - 20, this.y);
    this.sp(10);

    const toc = [
      ['1', 'Repository Profile and Technical Overview'],
      ['2', 'Executive Summary'],
      ['3', 'Test-Driven Development (TDD) Detection'],
      ['4', 'Abstract Syntax Tree (AST) Coverage Analysis'],
      ['5', 'Code Quality and Complexity Analysis'],
      ['6', 'Dependency Security Audit'],
      ['7', 'Source Code Security Scan'],
      ['8', 'AI-Powered Engineering Review'],
    ];

    for (const [num, title] of toc) {
      this.guard(10);
      doc.setFontSize(10.5);
      doc.setFont('times', 'normal');
      doc.setTextColor(...K.black);
      doc.text(num + '.', L + 4, this.y);
      doc.text(title, L + 14, this.y);
      // dot leader
      doc.setTextColor(...K.ltgray);
      doc.setFont('times', 'normal');
      const dw = doc.getTextWidth('.');
      let dotX = L + 14 + doc.getTextWidth(title) + 3;
      const endX = W - 25 - 14;
      while (dotX < endX - dw) {
        doc.text('.', dotX, this.y);
        dotX += dw + 0.6;
      }
      // page placeholder (we fill real page numbers in a second pass -- placeholder is number-of-section + 2)
      doc.setTextColor(...K.mdgray);
      doc.text(String(Number(num) + 1), W - 25, this.y, { align: 'right' });
      this.y += 9;
    }

    this.foot();
  }

  /* ════════════════════════════════════════════════════════════════════════
     PAGE 2 -- SECTION 1: REPO PROFILE
     ════════════════════════════════════════════════════════════════════════ */
  buildProfile() {
    const SEC = 'Repository Profile';
    this.doc.addPage();
    this.pn = 2;
    this.bg();
    this.runningHead(SEC);

    const sd = this._sd;
    this.secHead(1, 'Repository Profile and Technical Overview');

    const totalF = sd?.totalFiles    ?? sd?.summary?.totalFiles    ?? 0;
    const totalC = sd?.totalCommits  ?? sd?.summary?.totalCommits  ?? 0;
    const langs  = sd?.languages     ?? sd?.summary?.languages     ?? {};
    const techHints = extractTechStack(sd);

    this.body(`The repository "${this.repo}" is a publicly accessible GitHub project that was submitted to the RepoScope analysis platform on ${this._scanDate}. The following section captures the structural profile of the codebase as detected at the time of scan, including primary languages, inferred technology stack, and high-level scale metrics. This contextual information is provided to allow readers unfamiliar with the repository to interpret the technical findings that follow.`);
    this.sp(2);

    this.subHead('1.1  Language Composition');
    const langEntries = Object.entries(langs).sort((a, b) => b[1] - a[1]);
    if (langEntries.length > 0) {
      for (const [lang, pct] of langEntries) {
        this.kv(lang, typeof pct === 'number' && pct <= 100 ? `${pct}% of codebase` : 'Detected');
      }
    } else {
      this.body('Language breakdown was not available in the scan data for this repository. The detected file extensions and dependency manifests were used as a proxy for the technology stack profile below.');
    }
    this.sp(3);

    this.subHead('1.2  Technology Stack (Inferred)');
    if (techHints.length > 0) {
      this.body(`Based on the presence of configuration files, dependency manifests, and file extensions found in the repository, the following technologies were detected: ${techHints.join(', ')}.`);
    } else {
      this.body('No specific framework or toolchain signals were detected from the repository file tree. The analysis proceeded on the basis of raw source file scanning.');
    }
    this.sp(3);

    this.subHead('1.3  Scale Metrics');
    this.kv('Total Source Files', totalF.toLocaleString());
    this.kv('Commits Reviewed', totalC.toLocaleString());
    this.kv('Repository URL', cap(this.url, 80));
    this.kv('Scan Date', this._scanDate);
    this.kv('Analysis Platform', 'RepoScope v2.0 -- AI-Powered Static Analysis');
  }

  /* ════════════════════════════════════════════════════════════════════════
     PAGE 3 -- SECTION 2: EXECUTIVE SUMMARY TABLE
     ════════════════════════════════════════════════════════════════════════ */
  buildExecSummary() {
    const SEC = 'Executive Summary';
    this.newPage(SEC);

    const sd = this._sd;
    const tdd = sd?.tddAnalysis    ?? {};
    const ast = sd?.astCoverage    ?? {};
    const cq  = sd?.codeQuality    ?? {};

    this.secHead(2, 'Executive Summary');
    this.body(`The table below consolidates the headline metric from each of the six analysis dimensions into a single at-a-glance view. Each metric is accompanied by its numeric result and a status rating based on pre-defined thresholds. A status of PASS or GOOD indicates the repository meets or exceeds the benchmark for that dimension. WARN indicates a result that warrants attention. FAIL or LOW indicates a result that falls below the minimum threshold and should be addressed as a priority. Full discussion of each finding is provided in the corresponding section.`);
    this.sp(4);

    const rows = [
      { sec: '3', metric: 'TDD Ratio',                    value: `${this._tddR}%`,                                                     status: this._tddR >= 60 ? 'PASS' : this._tddR >= 30 ? 'WARN' : 'LOW',       col: this._tddR >= 60 ? K.green : this._tddR >= 30 ? K.amber : K.red },
      { sec: '4', metric: 'AST Function Coverage',         value: this._astPct != null ? `${this._astPct}%` : 'N/A',                    status: this._astPct >= 70 ? 'PASS' : this._astPct >= 40 ? 'WARN' : 'LOW',    col: this._astPct >= 70 ? K.green : this._astPct >= 40 ? K.amber : K.red },
      { sec: '5', metric: 'Code Quality Rating',           value: (cq.overallRating ?? 'N/A').replace('-', ' ').toUpperCase(),           status: ['excellent','good'].includes(cq.overallRating) ? 'GOOD' : 'REVIEW',   col: qualC(cq.overallRating) },
      { sec: '5', metric: 'Avg. Cyclomatic Complexity',    value: cq.avgComplexity ?? 'N/A',                                            status: (cq.avgComplexity ?? 0) <= 5 ? 'GOOD' : (cq.avgComplexity ?? 0) <= 10 ? 'MOD.' : 'HIGH', col: cxC(cq.avgComplexity) },
      { sec: '6', metric: 'Dependency Vulnerabilities',    value: `${this._depVul} found`,                                              status: this._depVul === 0 ? 'PASS' : this._depVul <= 3 ? 'WARN' : 'FAIL',    col: this._depVul === 0 ? K.green : this._depVul <= 3 ? K.amber : K.red },
      { sec: '7', metric: 'Security Findings',             value: `${this._secFnd} found`,                                              status: this._secFnd === 0 ? 'PASS' : this._secFnd <= 3 ? 'WARN' : 'FAIL',    col: this._secFnd === 0 ? K.green : this._secFnd <= 3 ? K.amber : K.red },
    ];

    const { doc, L, TW, W } = this;
    // header row
    doc.setFillColor(240, 246, 242);
    doc.rect(L, this.y, TW, 8, 'F');
    doc.setFontSize(8.5);
    doc.setFont('times', 'bold');
    doc.setTextColor(...K.dkgray);
    doc.text('Sec.', L + 3, this.y + 5.5);
    doc.text('Metric', L + 18, this.y + 5.5);
    doc.text('Result', L + 112, this.y + 5.5);
    doc.text('Status', L + 148, this.y + 5.5);
    this.y += 8;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      this.guard(9);
      doc.setFillColor(...(i % 2 === 0 ? [252, 253, 252] : K.pageBg));
      doc.rect(L, this.y, TW, 8, 'F');
      doc.setDrawColor(...K.rule);
      doc.setLineWidth(0.2);
      doc.line(L, this.y + 8, L + TW, this.y + 8);

      doc.setFontSize(9);
      doc.setFont('times', 'normal');
      doc.setTextColor(...K.mdgray);
      doc.text(row.sec, L + 3, this.y + 5.5);
      doc.setTextColor(...K.black);
      doc.text(row.metric, L + 18, this.y + 5.5);
      doc.setFont('times', 'bold');
      doc.setTextColor(...row.col);
      doc.text(String(row.value), L + 112, this.y + 5.5);
      this.badge(row.status, row.col, L + 148, this.y + 5.5);
      this.y += 8;
    }

    this.sp(5);
    this.note('Note. PASS: meets or exceeds threshold. WARN: requires monitoring. FAIL/LOW: below minimum threshold. Status thresholds are defined per section. All metrics derive from static analysis only and do not reflect runtime behaviour.');
    this.sp(8);

    // overall health narrative
    this.subHead('2.1  Overall Assessment');
    const positives = rows.filter(r => r.status === 'PASS' || r.status === 'GOOD').map(r => r.metric);
    const concerns  = rows.filter(r => r.status === 'WARN' || r.status === 'FAIL' || r.status === 'LOW' || r.status === 'HIGH' || r.status === 'MOD.').map(r => r.metric);

    if (positives.length > 0 && concerns.length === 0) {
      this.body(`All six dimensions of the analysis returned a satisfactory rating. The repository demonstrates strong engineering practices across TDD adherence, code quality, dependency hygiene, and security posture. The findings in the following sections confirm that this codebase is well-maintained and follows recognised good practices. No immediate remediation is required, though the section-by-section detail below should be reviewed to identify any incremental improvements.`);
    } else if (concerns.length > 0 && positives.length > 0) {
      this.body(`The analysis returned a mixed result. The following dimension${positives.length > 1 ? 's' : ''} met or exceeded the benchmark threshold: ${positives.join('; ')}. The following dimension${concerns.length > 1 ? 's' : ''} require${concerns.length === 1 ? 's' : ''} attention: ${concerns.join('; ')}. The sections that follow provide a detailed account of each finding and a set of actionable recommendations prioritised by risk and effort.`);
    } else {
      this.body(`The analysis identified multiple areas requiring attention across the six evaluation dimensions. A comprehensive set of findings and prioritised recommendations is provided in the sections that follow. It is recommended that the engineering team review the security and dependency findings first, as these carry the highest immediate risk.`);
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 3: TDD
     ════════════════════════════════════════════════════════════════════════ */
  buildTDD() {
    const SEC = 'TDD Detection (Section 3)';
    this.newPage('Section 3 -- TDD Detection');

    const tdd     = this._sd?.tddAnalysis ?? {};
    const commits = this._sd?.recentCommits ?? [];
    const ratio   = tdd.tddRatio ?? 0;
    const codeN   = tdd.implementationCommits ?? tdd.codeCount ?? 0;
    const tddN    = tdd.tddPairedCommits      ?? tdd.tddCount  ?? 0;
    const sev     = tdd.severity ?? tdd.category ?? '';
    const sevCol  = ratio >= 60 ? K.green : ratio >= 30 ? K.amber : K.red;
    const sevLbl  = ratio >= 60 ? 'PASS' : ratio >= 30 ? 'WARN' : 'LOW';

    this.secHead(3, 'Test-Driven Development (TDD) Detection');

    this.body(`Test-Driven Development is a software engineering practice in which automated tests are authored before the implementation code they verify. When practised consistently, TDD provides a safety net that reduces regression risk, documents intended behaviour, and encourages modular, loosely coupled design. This section describes the methodology used to detect TDD adherence in "${this.repo}" and presents the quantitative findings.`);
    this.sp(2);

    this.subHead('3.1  Methodology');
    this.body(`TDD detection is performed by analysing the full commit history and identifying "TDD pairs" -- instances in which a commit whose message contains test-related keywords (such as "test", "spec", "tdd", "unit test", or "integration test") appears within the five commits immediately preceding an implementation commit. The TDD ratio is defined as the proportion of implementation commits that have at least one confirmed test-first pair in the preceding window. This approach makes no assumptions about the test framework in use and is applicable to any language or toolchain.`);
    this.sp(2);

    this.subHead('3.2  Findings');
    this.kv('TDD Ratio', `${ratio}%`, sevCol);
    this.kv('Rating', sevLbl, sevCol);
    this.kv('Implementation Commits Analysed', codeN.toString());
    this.kv('Confirmed TDD-Paired Commits', tddN.toString());
    this.sp(3);
    this.bar(ratio, sevCol);

    if (tdd.message) {
      this.sp(1);
      this.callout(tdd.message, sevCol);
    }

    this.subHead('3.3  Interpretation');
    if (ratio >= 60) {
      this.body(`A TDD ratio of ${ratio}% places this repository firmly in the PASS category. The majority of implementation commits are preceded by a test commit, indicating that the team actively practises test-first development. This discipline is associated with lower defect rates and more maintainable codebases. The team should maintain this practice as the codebase scales and consider requiring it as part of the code-review checklist.`);
    } else if (ratio >= 30) {
      this.body(`A TDD ratio of ${ratio}% indicates that the team applies test-first development inconsistently. Roughly ${100 - ratio}% of implementation commits had no matching test commit in the preceding window. This may reflect a mix of team habits or deadline pressure. It is recommended that the team agree on a minimum TDD expectation and enforce it through pull-request templates or CI gates.`);
    } else {
      this.body(`A TDD ratio of ${ratio}% falls below the minimum threshold of 30%. The vast majority of implementation commits were not preceded by a test commit, suggesting that test-first development is not a standard practice in this repository. The team should adopt a gradual adoption plan: begin by writing tests for any new feature or bug fix before writing the implementation, and incrementally backfill tests for the highest-risk untested modules.`);
    }
    this.sp(2);

    const struct = tdd?.structuralSignal;
    if (struct) {
      this.subHead('3.4  Structural Test Signal');
      this.body(`In addition to commit history analysis, the repository file tree was examined for structural test signals. ${struct.hasTestDirectory ? `A dedicated test directory was found at "${struct.testDirectory || 'unknown path'}", containing ${struct.testFileCount ?? 'an unknown number of'} test file${(struct.testFileCount ?? 0) !== 1 ? 's' : ''}` : 'No dedicated test directory was found'}. Test files account for approximately ${struct.testFileRatio ?? 'an unknown proportion'}% of all files in the repository.`);
    }

    if (commits.length > 0) {
      this.guard(12, 'Section 3 -- TDD Detection');
      this.subHead(`3.5  Recent Commit History (${Math.min(commits.length, 25)} most recent commits)`);
      this.note('Commits shown in green indicate a test-related keyword was detected in the message, suggesting TDD practice. Commits in grey are implementation commits with no matching test-first signal.');
      this.sp(2);
      for (const c of commits.slice(0, 25)) {
        this.guard(6.5, 'Section 3 -- TDD Detection');
        const msg = cap(c.message || c.commit?.message || '', 90);
        const sha = (c.sha || c.commit?.sha || '').slice(0, 7);
        const isT = /\btest\b|\bspec\b|\btdd\b/i.test(msg);
        const { doc, L } = this;
        doc.setFontSize(7.5);
        doc.setFont('courier', 'normal');
        doc.setTextColor(...K.ltgray);
        doc.text(sha, L, this.y);
        doc.setTextColor(...(isT ? K.green : K.dkgray));
        doc.text(msg, L + 14, this.y);
        this.y += 5.5;
      }
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 4: AST
     ════════════════════════════════════════════════════════════════════════ */
  buildAST() {
    this.newPage('Section 4 -- AST Coverage');

    const ast = this._sd?.astCoverage ?? null;
    this.secHead(4, 'Abstract Syntax Tree (AST) Coverage Analysis');

    if (!ast) {
      this.callout('No AST coverage data was returned for this repository. This may occur if no JavaScript or TypeScript source files were found, or if the repository is empty.', K.mdgray);
      return;
    }

    const covPct = ast.coveragePercent ?? ast.coverage ?? null;
    const srcF   = ast.sourceFileCount ?? ast.sourceFilesAnalysed ?? null;
    const testF  = ast.testFileCount   ?? ast.testFilesAnalysed   ?? null;
    const testedFns   = ast.testedFunctions   ?? [];
    const untestedFns = ast.untestedFunctions ?? [];
    const covCol = covPct >= 70 ? K.green : covPct >= 40 ? K.amber : K.red;
    const covLbl = covPct >= 70 ? 'PASS' : covPct >= 40 ? 'WARN' : 'LOW';

    this.body(`AST-based coverage analysis provides a function-level view of test coverage without requiring any test runner to be executed. By parsing the Abstract Syntax Tree of every source file, the analyser builds a complete inventory of defined functions and then checks which of those functions are referenced by name in the test suite. This static approach is deterministic, language-version-agnostic, and applicable to repositories where running tests is not feasible during analysis.`);
    this.sp(2);

    this.subHead('4.1  Methodology');
    this.body(`All JavaScript and TypeScript source files in the repository are parsed using an AST visitor that records the name and location of every function declaration, function expression, arrow function, and class method. The resulting function inventory is then cross-referenced against all files in directories named "test", "__tests__", "spec", or any file matching the pattern *.test.* or *.spec.*. A function is considered "tested" if its name appears as a string or identifier reference in any test file. The coverage percentage is the ratio of tested functions to total functions.`);
    this.sp(2);

    this.subHead('4.2  Findings');
    if (covPct != null) this.kv('Function Coverage', `${covPct}%`, covCol);
    this.kv('Rating', covLbl, covCol);
    if (srcF != null) this.kv('Source Files Analysed', srcF.toString());
    if (testF != null) this.kv('Test Files Located', testF.toString());
    this.kv('Functions With Test Coverage', testedFns.length.toString(), K.green);
    this.kv('Functions Without Test Coverage', untestedFns.length.toString(), untestedFns.length > 0 ? K.red : K.green);

    if (covPct != null) {
      this.sp(3);
      this.bar(covPct, covCol);
      this.note(`Benchmark: 70% or above = PASS. 40% to 69% = WARN. Below 40% = LOW. This repository is at ${covPct}%.`);
    }
    this.sp(2);

    this.subHead('4.3  Interpretation');
    if (covPct >= 70) {
      this.body(`An AST function coverage of ${covPct}% is above the PASS threshold of 70%. More than two-thirds of the functions in the production codebase are referenced by at least one test. This is a healthy result that reduces the risk of undetected regressions. The team should aim to bring coverage of the remaining ${100 - covPct}% of functions into the test suite over time, prioritising any functions that are on critical paths.`);
    } else if (covPct >= 40) {
      this.body(`An AST function coverage of ${covPct}% is in the WARN range. Approximately ${100 - covPct}% of production functions have no test coverage. This creates a meaningful blind spot: changes to those functions cannot be verified automatically. It is recommended to identify the highest-risk untested functions from the list in Section 4.5 and add targeted unit tests.`);
    } else if (covPct != null) {
      this.body(`An AST function coverage of ${covPct}% falls below the LOW threshold of 40%. The majority of production functions are not referenced in any test file. This significantly increases the risk of undetected regressions and makes refactoring dangerous. A test coverage improvement programme should be established, beginning with the functions listed in Section 4.5.`);
    }

    if (testedFns.length > 0) {
      this.guard(12, 'Section 4 -- AST Coverage');
      this.subHead(`4.4  Covered Functions (${testedFns.length})`);
      this.note('The following functions are referenced in one or more test files and are considered covered by the static analysis.');
      this.sp(2);
      for (const fn of testedFns) {
        this.guard(6, 'Section 4 -- AST Coverage');
        const name = typeof fn === 'string' ? fn : fn?.name || String(fn);
        const file = typeof fn === 'object' ? fn?.file || '' : '';
        const { doc, L } = this;
        doc.setFontSize(8);
        doc.setFont('courier', 'normal');
        doc.setTextColor(...K.green);
        doc.text('+  ' + cap(name, 48), L + 3, this.y);
        if (file) { doc.setTextColor(...K.ltgray); doc.text(cap(file, 60), L + 68, this.y); }
        this.y += 5.5;
      }
      this.sp(2);
    }

    if (untestedFns.length > 0) {
      this.guard(12, 'Section 4 -- AST Coverage');
      this.subHead(`4.5  Uncovered Functions -- Recommended Test Targets (${untestedFns.length})`);
      this.note('The following functions have no reference in any test file. These are the recommended first targets for new unit tests, in the order in which they appear in the codebase.');
      this.sp(2);
      for (const fn of untestedFns) {
        this.guard(6, 'Section 4 -- AST Coverage');
        const name = typeof fn === 'string' ? fn : fn?.name || String(fn);
        const file = typeof fn === 'object' ? fn?.file || '' : '';
        const { doc, L } = this;
        doc.setFontSize(8);
        doc.setFont('courier', 'normal');
        doc.setTextColor(...K.red);
        doc.text('-  ' + cap(name, 48), L + 3, this.y);
        if (file) { doc.setTextColor(...K.ltgray); doc.text(cap(file, 60), L + 68, this.y); }
        this.y += 5.5;
      }
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 5: CODE QUALITY
     ════════════════════════════════════════════════════════════════════════ */
  buildCodeQuality() {
    this.newPage('Section 5 -- Code Quality');

    const cq = this._sd?.codeQuality ?? null;
    this.secHead(5, 'Code Quality and Complexity Analysis');

    if (!cq) {
      this.callout('No code quality data was returned for this repository.', K.mdgray);
      return;
    }

    const rCol = qualC(cq.overallRating);
    const cxFns = cq.complexFunctions ?? [];
    const smells = cq.smells ?? [];

    this.body(`Code quality analysis applies cyclomatic complexity measurement and static code smell detection to every source file in the repository. Cyclomatic complexity, introduced by Thomas McCabe in 1976, counts the number of linearly independent paths through a function and provides a reproducible proxy for cognitive load, testability, and defect risk. Code smells are structural patterns that do not cause immediate failures but increase the cost of change and the probability of future defects.`);
    this.sp(2);

    this.subHead('5.1  Methodology');
    this.body(`Each function in every source file is parsed and its control-flow graph is computed. The cyclomatic complexity score V(G) = E - N + 2P (where E is the number of edges, N is the number of nodes, and P is the number of connected components) is computed per function and aggregated to produce an average across the codebase. A score of 1-5 is considered simple. A score of 6-10 is moderate and warrants monitoring. A score of 11-20 is high and indicates a function that should be refactored. A score above 20 represents extreme complexity and is associated with high defect density.`);
    this.sp(2);

    this.subHead('5.2  Findings');
    this.kv('Overall Rating', (cq.overallRating ?? 'N/A').replace('-', ' ').toUpperCase(), rCol);
    this.kv('Average Cyclomatic Complexity', (cq.avgComplexity ?? 'N/A').toString(), cxC(cq.avgComplexity));
    this.kv('Files Analysed', (cq.filesAnalysed ?? 'N/A').toString());
    this.kv('Total Functions', (cq.totalFunctions ?? 'N/A').toString());
    this.kv('Simple Functions (1-5)', (cq.simple ?? 0).toString(), K.green);
    this.kv('Moderate Functions (6-10)', (cq.moderate ?? 0).toString(), K.amber);
    this.kv('Complex Functions (11+)', (cq.complex ?? 0).toString(), K.red);
    this.sp(3);

    this.subHead('5.3  Interpretation');
    const avg = cq.avgComplexity ?? 0;
    if (avg <= 5) {
      this.body(`The average cyclomatic complexity of ${avg} indicates that the codebase is composed predominantly of simple, well-scoped functions. Functions in this complexity range are straightforward to test, review, and refactor. The overall rating of "${(cq.overallRating ?? '').replace('-', ' ')}" confirms a healthy codebase structure. The team should maintain this discipline by keeping functions focused on a single responsibility and avoiding deeply nested control structures.`);
    } else if (avg <= 10) {
      this.body(`The average cyclomatic complexity of ${avg} is in the moderate range. While the codebase is not in a critical state, there are functions that carry a non-trivial number of independent execution paths, which increases the risk of untested edge cases and makes future changes riskier. The team should focus on refactoring the high-complexity functions listed below, decomposing them into smaller, single-purpose sub-routines.`);
    } else {
      this.body(`The average cyclomatic complexity of ${avg} is high. This indicates that the codebase contains a significant number of functions that are difficult to understand, test, and modify safely. High cyclomatic complexity is strongly associated with elevated defect density. A systematic refactoring programme is recommended, starting with the functions in the list below, which represent the highest complexity and therefore the highest risk.`);
    }
    this.sp(2);

    if (cxFns.length > 0) {
      this.guard(12, 'Section 5 -- Code Quality');
      this.subHead(`5.4  Complex Functions Requiring Attention (${cxFns.length})`);
      this.body(`The following functions exceed a cyclomatic complexity of 5 and are candidates for refactoring. Each function is listed with its complexity score, its location, and a recommended approach.`);
      this.sp(3);

      let idx = 1;
      for (const fn of cxFns) {
        this.guard(22, 'Section 5 -- Code Quality');
        const col = cxC(fn.complexity);
        const { doc, L } = this;
        // number circle
        doc.setFillColor(...col);
        doc.circle(L + 4.5, this.y - 1, 3.8, 'F');
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...K.pageBg);
        doc.text(String(idx++), L + 4.5, this.y, { align: 'center' });
        // function name
        doc.setFontSize(10);
        doc.setFont('courier', 'bold');
        doc.setTextColor(...col);
        doc.text(`${fn.name ?? 'anonymous'}()`, L + 12, this.y);
        doc.setFontSize(8.5);
        doc.setFont('times', 'normal');
        doc.setTextColor(...K.mdgray);
        doc.text(`complexity: ${fn.complexity}`, L + 12 + doc.getStringUnitWidth(`${fn.name ?? 'anonymous'}()`) * 10 / doc.internal.scaleFactor + 4, this.y);
        this.y += 6.5;
        if (fn.file) this.mono(fn.file, K.mdgray);
        const advice = fn.complexity <= 10
          ? `This function has moderate complexity and should be monitored. Consider breaking any nested conditional blocks into named helper functions to improve readability and testability.`
          : `This function has high complexity and should be refactored. Extract logical sub-routines into smaller, single-responsibility helper functions. Aim for a target complexity of 5 or below per extracted function.`;
        this.body(advice, K.dkgray, 12);
        this.sp(1);
      }
    }

    if (smells.length > 0) {
      this.guard(12, 'Section 5 -- Code Quality');
      this.subHead(`5.5  Code Smells Detected (${smells.length})`);
      this.body(`Code smells are structural patterns that signal deeper design issues without causing immediate defects. They increase the cost of future changes and the likelihood of introducing bugs during maintenance. The following smells were detected:`);
      this.sp(2);
      let si = 1;
      for (const smell of smells) {
        this.guard(14, 'Section 5 -- Code Quality');
        const { doc, L } = this;
        doc.setFontSize(9);
        doc.setFont('times', 'bold');
        doc.setTextColor(...K.amber);
        doc.text(`${si++}.  ${smell.type ?? 'Code Smell'}`, L, this.y);
        this.y += 6;
        if (smell.detail) this.body(smell.detail, K.dkgray, 8);
        if (smell.file)   this.mono(smell.file, K.mdgray);
        this.sp(2);
      }
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 6: DEPENDENCIES
     ════════════════════════════════════════════════════════════════════════ */
  buildDeps() {
    this.newPage('Section 6 -- Dependency Audit');

    const dep    = this._sd?.dependencyAudit ?? null;
    this.secHead(6, 'Dependency Security Audit');

    if (!dep) {
      this.callout('No dependency audit data was returned for this repository. This may occur if no package manifest was found.', K.mdgray);
      return;
    }

    const vulns    = dep.vulnerabilities ?? [];
    const critical = vulns.filter(v => v.severity?.toLowerCase() === 'critical').length;
    const high     = vulns.filter(v => v.severity?.toLowerCase() === 'high').length;
    const medium   = vulns.filter(v => v.severity?.toLowerCase() === 'medium').length;
    const low      = vulns.filter(v => v.severity?.toLowerCase() === 'low').length;

    this.body(`Open-source dependency management is one of the most significant sources of security risk in modern software projects. When a known vulnerability is disclosed in a third-party package, every application that depends on that package (directly or transitively) is potentially exposed until the dependency is updated. This section reports the results of a cross-reference between the packages declared in "${this.repo}" and the OSV.dev vulnerability database, which aggregates CVE records from the National Vulnerability Database (NVD), the GitHub Advisory Database, and other authoritative sources.`);
    this.sp(2);

    this.subHead('6.1  Methodology');
    this.body(`The package manifest (package.json, Pipfile, pom.xml, or equivalent) was parsed to extract the full list of direct dependencies and their declared version ranges. Each dependency was resolved to its installed version using the lock file where available, or the latest compatible version where not. Each resolved version was queried against the OSV.dev API to retrieve any known vulnerabilities. Each finding is reported with its CVE identifier, severity rating (Critical / High / Medium / Low based on CVSS score), affected version range, and the minimum patched version where one exists.`);
    this.sp(2);

    if (dep.lockFileFound === false) {
      this.callout('Warning: No lock file (package-lock.json or yarn.lock) was detected in this repository. Without a lock file, dependency versions are not pinned, meaning different versions may be installed on different machines or at different times. This makes the dependency audit less precise and increases the risk of introducing a vulnerable package via an indirect update. It is strongly recommended to generate and commit a lock file by running "npm install" or "yarn install".', K.red);
    }

    this.subHead('6.2  Findings');
    this.kv('Total Vulnerabilities', vulns.length.toString(), vulns.length > 0 ? K.red : K.green);
    this.kv('Critical', critical.toString(), critical > 0 ? K.red : K.green);
    this.kv('High', high.toString(), high > 0 ? [185, 85, 0] : K.green);
    this.kv('Medium', medium.toString(), medium > 0 ? K.purple : K.green);
    this.kv('Low', low.toString(), low > 0 ? K.mdgray : K.green);
    if (dep.packageManager)  this.kv('Package Manager', dep.packageManager);
    if (dep.totalPackages)   this.kv('Total Packages Scanned', dep.totalPackages.toString());
    this.sp(3);

    if (vulns.length === 0) {
      this.callout('No known vulnerabilities were detected in the dependency tree at the time of this scan. This result reflects the state of the OSV.dev database at the time of analysis. New vulnerabilities are disclosed daily, and this result should not be treated as a permanent assurance. It is recommended to integrate automated dependency scanning into the CI/CD pipeline and to configure a tool such as Dependabot or Renovate Bot to automatically open pull requests when security patches are released.', K.green);
      return;
    }

    this.subHead(`6.3  Vulnerability Detail Report`);
    this.body(`The following ${vulns.length} vulnerabilit${vulns.length === 1 ? 'y was' : 'ies were'} identified. Each entry includes the affected package, the vulnerable version, the CVE identifier, the severity rating, and the recommended remediation command where a patched version is available.`);
    this.sp(3);

    let vi = 1;
    for (const v of vulns) {
      this.guard(30, 'Section 6 -- Dependency Audit');
      const col = sevC(v.severity);
      const { doc, L } = this;
      doc.setFillColor(...col);
      doc.circle(L + 4.5, this.y - 1, 3.8, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...K.pageBg);
      doc.text(String(vi++), L + 4.5, this.y, { align: 'center' });
      doc.setFontSize(10);
      doc.setFont('courier', 'bold');
      doc.setTextColor(...col);
      doc.text(`${v.package}@${v.version}`, L + 12, this.y);
      this.y += 6.5;
      this.kv('CVE / ID', v.id ?? 'Unknown');
      this.kv('Severity', (v.severity ?? 'Unknown').toUpperCase(), col);
      if (v.title || v.description) this.body(v.title || v.description, K.dkgray, 8);
      if (v.fixedVersion) {
        this.body(`Remediation: update this package by running the following command in the project root:`, K.dkgray, 8);
        this.mono(`npm install ${v.package}@${v.fixedVersion}`, K.blue);
      } else if (v.fixAvailable) {
        this.body(`A fix is available. Run the following command to update to the latest patched release:`, K.dkgray, 8);
        this.mono(`npm install ${v.package}@latest`, K.blue);
      } else {
        this.body(`No fix is currently available for this vulnerability. Consider replacing this dependency or applying a temporary workaround. Monitor the OSV.dev record for updates.`, K.amber, 8);
      }
      this.sp(3);
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 7: SECURITY
     ════════════════════════════════════════════════════════════════════════ */
  buildSecurity() {
    this.newPage('Section 7 -- Security Scan');

    const sec = this._sd?.securityScan ?? null;
    this.secHead(7, 'Source Code Security Scan');

    if (!sec) {
      this.callout('No security scan data was returned for this repository.', K.mdgray);
      return;
    }

    const findings = sec.findings ?? [];
    const critical = findings.filter(f => f.severity?.toLowerCase() === 'critical').length;
    const high     = findings.filter(f => f.severity?.toLowerCase() === 'high').length;
    const medium   = findings.filter(f => f.severity?.toLowerCase() === 'medium').length;
    const low      = findings.filter(f => f.severity?.toLowerCase() === 'low').length;

    this.body(`Source code security scanning applies pattern-based detection to every file in the repository, searching for coding patterns that are associated with common security vulnerabilities. Unlike dependency auditing, which checks the security of third-party packages, source code scanning examines the first-party code written by the team. The patterns detected cover a broad range of risk categories drawn from the OWASP Top 10 (2021 edition) and CWE (Common Weakness Enumeration) catalogue.`);
    this.sp(2);

    this.subHead('7.1  Methodology');
    this.body(`Each source file was scanned using a rule set covering the following vulnerability categories: hardcoded credentials and API keys, use of insecure or deprecated cryptographic functions, SQL injection and command injection patterns, cross-site scripting (XSS) sinks, dangerous use of eval() and similar dynamic execution patterns, insecure direct object references, path traversal patterns, insecure deserialization, and sensitive data exposure via logging or error messages. Each match is recorded with its file path, line number, severity, and a recommended remediation action.`);
    this.sp(2);

    this.subHead('7.2  Findings');
    this.kv('Total Security Findings', findings.length.toString(), findings.length > 0 ? K.red : K.green);
    this.kv('Critical', critical.toString(), critical > 0 ? K.red : K.green);
    this.kv('High', high.toString(), high > 0 ? [185, 85, 0] : K.green);
    this.kv('Medium', medium.toString(), medium > 0 ? K.purple : K.green);
    this.kv('Low', low.toString(), low > 0 ? K.mdgray : K.green);
    if (sec.filesScanned) this.kv('Files Scanned', sec.filesScanned.toString());
    this.sp(3);

    if (findings.length === 0) {
      this.callout('No security vulnerabilities were detected during the source code scan. The codebase does not contain obvious patterns associated with the OWASP Top 10 or common secret leakage. This result reflects a point-in-time analysis of the patterns present at the time of scan. It does not replace a manual security review, penetration testing, or runtime security monitoring. The team should continue to follow secure coding guidelines and re-run this scan after significant code changes.', K.green);
      return;
    }

    this.subHead(`7.3  Security Finding Detail Report`);
    this.body(`The following ${findings.length} security finding${findings.length !== 1 ? 's were' : ' was'} identified. Each entry includes the finding category, severity, the specific file and line number where the pattern was detected, and a recommended remediation action.`);
    this.sp(3);

    let si = 1;
    for (const f of findings) {
      this.guard(28, 'Section 7 -- Security Scan');
      const col = sevC(f.severity);
      const { doc, L } = this;
      doc.setFillColor(...col);
      doc.circle(L + 4.5, this.y - 1, 3.8, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...K.pageBg);
      doc.text(String(si++), L + 4.5, this.y, { align: 'center' });
      doc.setFontSize(10);
      doc.setFont('times', 'bold');
      doc.setTextColor(...col);
      doc.text(`${f.label || f.type || f.category || 'Security Finding'}  --  ${(f.severity ?? 'Unknown').toUpperCase()}`, L + 12, this.y);
      this.y += 6.5;
      if (f.file) this.kv('Location', `${f.file}${f.line ? '  (line ' + f.line + ')' : ''}`);
      if (f.category) this.kv('Category', f.category);
      if (f.description || f.message) this.body(f.description || f.message, K.dkgray, 8);
      if (f.recommendation || f.fix) this.body(`Recommendation: ${f.recommendation || f.fix}`, K.dkgray, 8);
      this.sp(3);
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     SECTION 8: AI ANALYSIS
     ════════════════════════════════════════════════════════════════════════ */
  buildAI() {
    this.newPage('Section 8 -- AI Engineering Review');

    const ai = this._sd?.aiSummary ?? null;
    this.secHead(8, 'AI-Powered Engineering Review');

    if (!ai || ai.error) {
      this.callout(ai?.error ?? 'No AI analysis was generated for this scan. Please ensure the GROQ_API_KEY environment variable is configured in the backend .env file.', K.red);
      return;
    }

    const s            = ai.sections || ai;
    const overall      = s.overall      || ai.overallHealth        || '';
    const codeQuality  = s.codeQuality  || ai.codeQualityAnalysis  || '';
    const dependencies = s.dependencies || ai.dependencyAnalysis   || '';
    const security     = s.security     || ai.securityAnalysis     || '';
    const riskPriority = s.riskPriority || ai.riskPrioritisation   || '';
    const positives    = s.positives    || ai.positiveObservations  || '';
    const modelUsed    = ai.model || 'Groq AI';

    this.body(`The following analysis was produced by ${modelUsed} after receiving the complete structured output from all previous analysis sections. The model interpreted the quantitative scan data to produce a contextual engineering narrative. This section is intended to complement the data-driven findings above with interpretive guidance that is more actionable for engineering teams.`);
    this.sp(3);

    if (overall) {
      this.subHead('8.1  Overall Health Assessment');
      this.body(overall, K.dkgray);
      this.sp(2);
    }
    if (codeQuality) {
      this.guard(12, 'Section 8 -- AI Review');
      this.rule();
      this.subHead('8.2  Code Quality Analysis');
      this.body(codeQuality, K.dkgray);
      this.sp(2);
    }
    if (dependencies) {
      this.guard(12, 'Section 8 -- AI Review');
      this.rule();
      this.subHead('8.3  Dependency Security Analysis');
      this.body(dependencies, K.dkgray);
      this.sp(2);
    }
    if (security) {
      this.guard(12, 'Section 8 -- AI Review');
      this.rule();
      this.subHead('8.4  Security Posture Analysis');
      this.body(security, K.dkgray);
      this.sp(2);
    }
    if (riskPriority) {
      this.guard(12, 'Section 8 -- AI Review');
      this.rule();
      this.subHead('8.5  Prioritised Action Plan');
      this.body('The following actions are recommended in order of priority and risk. Items listed first represent the highest risk and should be addressed before lower-priority items.', K.mdgray);
      this.sp(3);
      const riskLines = Array.isArray(riskPriority)
        ? riskPriority
        : String(riskPriority).split('\n').map(l => l.trim()).filter(Boolean);
      let ri = 1;
      for (const line of riskLines) {
        this.guard(14, 'Section 8 -- AI Review');
        const clean = line.replace(/^\d+[\.\)]\s*/, '');
        const col   = ri === 1 ? K.red : ri === 2 ? [185, 85, 0] : K.amber;
        const { doc, L } = this;
        doc.setFontSize(9);
        doc.setFont('times', 'bold');
        doc.setTextColor(...col);
        doc.text(`${ri++}.`, L, this.y);
        doc.setFont('times', 'normal');
        doc.setTextColor(...K.dkgray);
        const cleanLines = doc.splitTextToSize(clean, this.TW - 10);
        for (const cl of cleanLines) {
          this.guard(6, 'Section 8 -- AI Review');
          doc.text(cl, L + 8, this.y);
          this.y += 5.8;
        }
        this.sp(2);
      }
    }
    if (positives) {
      this.guard(12, 'Section 8 -- AI Review');
      this.rule();
      this.subHead('8.6  Positive Observations and Strengths');
      this.body(positives, K.dkgray);
    }

    // closing note
    this.sp(6);
    this.guard(16, 'Section 8 -- AI Review');
    this.rule();
    this.sp(2);
    this.note(`This report was generated automatically by RepoScope using static analysis and AI-augmented interpretation. The findings are based solely on analysis of the repository "${this.repo}" as it existed at the time of the scan on ${this._scanDate}. This report does not constitute a manual security review, a penetration test, or a legal compliance assessment. All recommendations should be reviewed by a qualified software engineer before implementation. RepoScope provides this report without warranty of any kind.`);
  }

  /* ════════════════════════════════════════════════════════════════════════
     BUILD ENTRY POINT
     ════════════════════════════════════════════════════════════════════════ */
  build(scanData) {
    this.buildTitle(scanData);
    this.buildTOC();
    this.buildProfile();
    this.buildExecSummary();
    this.buildTDD();
    this.buildAST();
    this.buildCodeQuality();
    this.buildDeps();
    this.buildSecurity();
    this.buildAI();
    this.foot(); // last page footer
  }
}

/* ── Tech stack detection helper ── */
function extractTechStack(scanData) {
  const tools = new Set();
  const files  = (scanData?.files || scanData?.fileTree || []).map(f => typeof f === 'string' ? f : f?.path || '');
  const fileStr = files.join(' ');
  const deps    = { ...(scanData?.packageJson?.dependencies || {}), ...(scanData?.packageJson?.devDependencies || {}) };
  const depStr  = Object.keys(deps).join(' ');
  const all     = fileStr + ' ' + depStr;

  const checks = {
    'React':          /react/i,
    'Vue.js':         /\bvue\b/i,
    'Angular':        /\bangular\b/i,
    'Next.js':        /next\.js|nextjs/i,
    'Express':        /\bexpress\b/i,
    'Fastify':        /fastify/i,
    'NestJS':         /nestjs|@nestjs/i,
    'Django':         /django/i,
    'Flask':          /\bflask\b/i,
    'TypeScript':     /tsconfig|\.tsx|\.ts\b/i,
    'Vite':           /\bvite\b/i,
    'Webpack':        /webpack/i,
    'Jest':           /\bjest\b/i,
    'Mocha':          /\bmocha\b/i,
    'ESLint':         /eslint/i,
    'Tailwind CSS':   /tailwind/i,
    'Prisma':         /\bprisma\b/i,
    'Supabase':       /supabase/i,
    'MongoDB':        /mongoose|mongodb/i,
    'PostgreSQL':     /\bpg\b|postgres/i,
    'Docker':         /dockerfile|docker-compose/i,
    'GitHub Actions': /\.github\/workflows/i,
  };
  for (const [name, re] of Object.entries(checks)) {
    if (re.test(all)) tools.add(name);
  }
  return [...tools].slice(0, 10);
}

/* ════════════════════════════════════════════════════════════════════════
   EXPORT
   ════════════════════════════════════════════════════════════════════════ */
export async function downloadScanPDF(scanData, repoName, scanUrl) {
  if (typeof window === 'undefined') return;

  if (!window.jspdf) {
    await new Promise((resolve, reject) => {
      const s   = document.createElement('script');
      s.src     = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload  = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const builder = new AcademicPDF(doc, repoName, scanUrl);
  builder.build(scanData);

  const safeName = repoName.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`RepoScope_${safeName}_report.pdf`);
}