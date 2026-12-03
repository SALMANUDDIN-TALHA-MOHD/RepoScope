/**
 * AISummaryCard.jsx
 * Displays the full detailed AI analysis in ScanResult.jsx AI Summary tab.
 * Works with Groq API response format from aiSummaryService.js
 */

import React, { useState } from 'react';

const C = {
  bg:      '#06060e',
  surface: 'rgba(255,255,255,.04)',
  border:  'rgba(255,255,255,.08)',
  muted:   '#aaaac8',
  text:    '#f0f0ff',
  green:   '#22c55e',
  amber:   '#f59e0b',
  pink:    '#f472b6',
  blue:    '#38bdf8',
  purple:  '#a78bfa',
  red:     '#f87171',
};

function SectionBlock({ label, accent, children }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,.03)',
      border: '1px solid rgba(255,255,255,.07)',
      borderLeft: '3px solid ' + accent,
      borderRadius: 10,
      padding: '14px 18px',
      marginBottom: 12,
    }}>
      <div style={{
        fontFamily: "'IBM Plex Mono',monospace",
        fontSize: 9,
        color: accent,
        textTransform: 'uppercase',
        letterSpacing: '.12em',
        marginBottom: 8,
      }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function BodyText({ children }) {
  return (
    <p style={{ margin: 0, fontSize: 13, color: C.text, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
      {children}
    </p>
  );
}

function RiskBadge({ text }) {
  const lower = (text || '').toLowerCase();
  let colour = C.muted;
  if (lower.includes('critical')) colour = C.red;
  else if (lower.includes('high')) colour = C.amber;
  else if (lower.includes('medium')) colour = C.blue;
  else if (lower.includes('low') || lower.includes('healthy') || lower.match(/\bA\b|\bB\b/)) colour = C.green;
  return (
    <span style={{
      display: 'inline-block',
      background: colour + '22',
      border: '1px solid ' + colour + '44',
      color: colour,
      borderRadius: 6,
      padding: '2px 10px',
      fontFamily: "'IBM Plex Mono',monospace",
      fontSize: 10,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '.08em',
      marginLeft: 10,
    }}>
      {text}
    </span>
  );
}

function extractGrade(text) {
  if (!text) return null;
  const match = text.match(/\bGrade[:\s]+([A-F][+-]?)\b|\b([A-F][+-]?)\s*(grade|Grade)\b|\bgrade\s*([A-F][+-]?)\b/i);
  if (match) return match[1] || match[2] || match[4];
  const plain = text.match(/\b([A-F])\b/);
  return plain ? plain[1] : null;
}

export default function AISummaryCard({ aiSummary }) {
  const [expanded, setExpanded] = useState(true);
  const [activeSection, setActiveSection] = useState('all');

  if (!aiSummary) {
    return (
      <div style={{
        background: 'linear-gradient(135deg,rgba(167,139,250,.06),rgba(56,189,248,.04))',
        border: '1px solid rgba(167,139,250,.2)',
        borderRadius: 16,
        padding: '20px 24px',
        marginBottom: 24,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'linear-gradient(135deg,#a78bfa,#38bdf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: '#06060e', fontWeight: 800,
          }}>AI</div>
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: C.purple, textTransform: 'uppercase', letterSpacing: '.12em' }}>AI Analysis</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Generating analysis...</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[90, 70, 85, 60, 75, 80].map((w, i) => (
            <div key={i} style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,.06)', width: w + '%' }} />
          ))}
        </div>
      </div>
    );
  }

  // Support both old Gemini field names and new Groq field names
  // New Groq format puts content inside aiSummary.sections
  const s = aiSummary.sections || aiSummary;

  const overall      = s.overall      || aiSummary.overallHealth        || '';
  const codeQuality  = s.codeQuality  || aiSummary.codeQualityAnalysis  || '';
  const dependencies = s.dependencies || aiSummary.dependencyAnalysis   || '';
  const security     = s.security     || aiSummary.securityAnalysis     || '';
  const riskPriority = s.riskPriority || aiSummary.riskPrioritisation   || '';
  const positives    = s.positives    || aiSummary.positiveObservations  || '';
  const modelUsed    = aiSummary.model || 'Groq AI';

  const hasContent = overall || codeQuality || dependencies || security || riskPriority || positives;

  if (aiSummary.error && !hasContent) {
    return (
      <div style={{
        background: 'rgba(167,139,250,.04)',
        border: '1px solid rgba(167,139,250,.15)',
        borderRadius: 16,
        padding: '16px 24px',
        marginBottom: 24,
      }}>
        <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: C.purple, textTransform: 'uppercase', letterSpacing: '.12em', marginBottom: 6 }}>AI Analysis</div>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>AI analysis could not be generated for this scan.</div>
        <div style={{ fontSize: 11, color: C.red, fontFamily: "'IBM Plex Mono',monospace" }}>{aiSummary.error}</div>
      </div>
    );
  }

  // grade display removed per user request

  const tabs = [
    { key: 'all',      label: 'All Sections' },
    { key: 'health',   label: 'Overall' },
    { key: 'quality',  label: 'Code Quality' },
    { key: 'deps',     label: 'Dependencies' },
    { key: 'security', label: 'Security' },
    { key: 'recs',     label: 'Actions' },
  ];

  const show = (key) => activeSection === 'all' || activeSection === key;

  // riskPriority may be a string (from Groq) or array (from old Gemini)
  const riskLines = Array.isArray(riskPriority)
    ? riskPriority
    : (riskPriority || '').split('\n').map(l => l.trim()).filter(Boolean);

  return (
    <div style={{
      background: 'linear-gradient(135deg,rgba(167,139,250,.06),rgba(56,189,248,.04))',
      border: '1px solid rgba(167,139,250,.2)',
      borderRadius: 16,
      padding: '20px 24px',
      marginBottom: 24,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: expanded ? 16 : 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'linear-gradient(135deg,#a78bfa,#38bdf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: '#06060e', fontWeight: 800,
          }}>AI</div>
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: C.purple, textTransform: 'uppercase', letterSpacing: '.12em' }}>
              AI Analysis
            </div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>
              Powered by {modelUsed}
            </div>
          </div>
        </div>
        <button
          onClick={() => setExpanded(e => !e)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, fontSize: 12, padding: '4px 8px', borderRadius: 6 }}
        >
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {expanded && (
        <>
          {/* Section filter tabs */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            {tabs.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveSection(t.key)}
                style={{
                  background: activeSection === t.key ? 'rgba(167,139,250,.2)' : 'rgba(255,255,255,.04)',
                  border: activeSection === t.key ? '1px solid rgba(167,139,250,.4)' : '1px solid rgba(255,255,255,.08)',
                  color: activeSection === t.key ? C.purple : C.muted,
                  borderRadius: 7,
                  padding: '5px 12px',
                  fontSize: 11,
                  cursor: 'pointer',
                  fontFamily: "'IBM Plex Mono',monospace",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Overall Health */}
          {show('health') && overall && (
            <SectionBlock label="Overall Health Assessment" accent={C.purple}>
              <BodyText>{overall}</BodyText>
            </SectionBlock>
          )}

          {/* Code Quality */}
          {show('quality') && codeQuality && (
            <SectionBlock label="Code Quality Analysis" accent={C.blue}>
              <BodyText>{codeQuality}</BodyText>
            </SectionBlock>
          )}

          {/* Dependency Security */}
          {show('deps') && dependencies && (
            <SectionBlock label="Dependency Security Analysis" accent={C.amber}>
              <BodyText>{dependencies}</BodyText>
            </SectionBlock>
          )}

          {/* Source Code Security */}
          {show('security') && security && (
            <SectionBlock label="Source Code Security Analysis" accent={C.red}>
              <BodyText>{security}</BodyText>
            </SectionBlock>
          )}

          {/* Risk Prioritisation */}
          {show('recs') && riskLines.length > 0 && (
            <SectionBlock label="Prioritised Actions" accent={C.pink}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {riskLines.map((line, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                    background: 'rgba(255,255,255,.03)',
                    border: '1px solid rgba(255,255,255,.06)',
                    borderRadius: 8,
                    padding: '10px 14px',
                  }}>
                    <div style={{
                      minWidth: 24, height: 24, borderRadius: 6,
                      background: (i === 0 ? C.red : i === 1 ? C.amber : C.purple) + '22',
                      border: '1px solid ' + (i === 0 ? C.red : i === 1 ? C.amber : C.purple) + '44',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: "'IBM Plex Mono',monospace",
                      fontSize: 10,
                      color: i === 0 ? C.red : i === 1 ? C.amber : C.purple,
                      fontWeight: 700,
                    }}>
                      {i + 1}
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: '#d4d4f0', lineHeight: 1.7 }}>
                      {line.replace(/^\d+[\.\)]\s*/, '')}
                    </p>
                  </div>
                ))}
              </div>
            </SectionBlock>
          )}

          {/* Positive Observations */}
          {show('all') && positives && (
            <SectionBlock label="Positive Observations" accent={C.green}>
              <BodyText>{positives}</BodyText>
            </SectionBlock>
          )}

        </>
      )}
    </div>
  );
}