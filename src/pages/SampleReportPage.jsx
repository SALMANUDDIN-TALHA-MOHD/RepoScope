import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const C = {
  green:'#22c55e', cyan:'#38bdf8', amber:'#f59e0b',
  purple:'#818cf8', pink:'#f472b6', muted:'#aaaac8', faint:'#44445a'
};

const SAMPLE = {
  repo: 'acme-corp/checkout-service',
  branch: 'main',
  date: 'November 2026',
  score: 72,
  tddRatio: 68,
  coverage: 74,
  depVulns: 2,
  secFindings: 1,
  tdd: { ratio:68, totalCommits:142, tddPairs:54, testFileCount:23, badge:'MODERATE' },
  ast: {
    coveragePercent: 74, sourceFiles:38, testFiles:23,
    testedFunctions: ['processPayment','validateCart','calculateTax','applyDiscount','getUserSession','renderCheckout','formatCurrency','parseAddress'],
    untestedFunctions: ['sendConfirmationEmail','archiveOrder','syncInventory','retryWebhook'],
  },
  codeQuality: {
    complexFunctions: [
      { name:'processCheckout',       file:'src/checkout/controller.ts', complexity:18 },
      { name:'validatePaymentMethod', file:'src/payment/validator.ts',   complexity:14 },
      { name:'calculateShipping',     file:'src/shipping/calculator.ts', complexity:12 },
      { name:'resolveDiscountRules',  file:'src/discount/rules.ts',      complexity:11 },
    ],
    smells: [
      { type:'long-function',   detail:'processCheckout() exceeds 120 lines', file:'src/checkout/controller.ts' },
      { type:'duplicate-logic', detail:'Tax calculation duplicated in 3 files', file:'src/tax/' },
    ],
    duplicateBlocks: 3,
  },
  deps: [
    { package:'lodash', version:'4.17.15', severity:'moderate', id:'CVE-2021-23337', fix:'4.17.21' },
    { package:'axios',  version:'0.21.1',  severity:'high',     id:'CVE-2021-3749',  fix:'0.21.4'  },
  ],
  security: [
    { label:'SQL Injection risk', file:'src/db/queries.ts', line:47, severity:'high', category:'Injection', detail:'String interpolation detected in a database query. An attacker can inject arbitrary SQL. Use parameterised queries or a query builder.' },
  ],
  aiSummary: `OVERALL_HEALTH:\ncheckout-service earns a B grade (72/100). The team demonstrates consistent TDD habits with a 68% ratio across 142 commits, above the 60% threshold. Two dependency CVEs require patching, and one OWASP-class SQL injection risk demands immediate remediation before the next production deploy.\n\nCODE_QUALITY_ANALYSIS:\nprocessCheckout() in src/checkout/controller.ts carries a cyclomatic complexity of 18 -- well above the refactoring threshold of 10. Extract the discount-resolution logic (now duplicated across 3 tax files) into a shared utility. validatePaymentMethod() (complexity 14) and calculateShipping() (complexity 12) should each be split into 2-3 single-responsibility helpers.\n\nDEPENDENCY_SECURITY_ANALYSIS:\nTwo CVEs confirmed. CVE-2021-23337 in lodash@4.17.15 (moderate): prototype pollution via the zipObjectDeep path. Run npm install lodash@4.17.21. CVE-2021-3749 in axios@0.21.1 (high): SSRF via crafted redirect. Run npm install axios@0.21.4. Both patches are non-breaking.\n\nSOURCE_CODE_SECURITY_ANALYSIS:\nOne HIGH finding at src/db/queries.ts:47 (OWASP A03 Injection). A user-controlled value is interpolated directly into a SQL string. An attacker can read or delete any table. Replace with a parameterised query: db.query("SELECT * FROM orders WHERE id = $1", [orderId]).\n\nRISK_PRIORITISATION:\n1. Patch axios to 0.21.4 immediately -- the SSRF vector is remotely exploitable.\n2. Fix SQL injection in src/db/queries.ts:47 before next deploy.\n3. Patch lodash to 4.17.21.\n4. Refactor processCheckout() complexity from 18 to below 10.\n5. Add tests for the 4 untested functions, starting with sendConfirmationEmail.\n\nPOSITIVE_OBSERVATIONS:\nThe team maintains a 68% TDD ratio -- above the 60% strong-discipline threshold. 74% of exported functions reference test files, which is above the industry median. The security scanner found only 1 issue across 38 source files, indicating good general OWASP hygiene.`,
};

function sevColor(s) {
  if (!s) return C.faint;
  const l = s.toLowerCase();
  if (l === 'critical') return '#ef4444';
  if (l === 'high')     return C.amber;
  if (l === 'moderate' || l === 'medium') return C.purple;
  return C.green;
}

function ScoreRing({ score, size=80 }) {
  const r = (size/2) - 7;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(score/100, 1);
  const color = score >= 70 ? C.green : score >= 40 ? C.amber : '#ef4444';
  return (
    <svg width={size} height={size} style={{ transform:'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(0,0,0,.12)" strokeWidth={6}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={circ} strokeDashoffset={circ*(1-pct)}
        strokeLinecap="round" style={{ transition:'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)' }}/>
    </svg>
  );
}

function PricingCard({ tier, price, repos, unlimited, color, accent, delay, features, popular }) {
  const [hov, setHov] = useState(false);
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        position:'relative',
        background:'linear-gradient(135deg,rgba(255,255,255,.08) 0%,rgba(255,255,255,.03) 100%)',
        backdropFilter:'blur(20px)', WebkitBackdropFilter:'blur(20px)',
        border:`1px solid ${hov ? color+'60' : color+'30'}`,
        borderRadius:24, padding:'32px 28px',
        display:'flex', flexDirection:'column',
        cursor:'pointer',
        transition:'all .4s cubic-bezier(.22,1,.36,1)',
        transform: hov ? 'translateY(-10px) scale(1.02)' : 'translateY(0) scale(1)',
        boxShadow: hov
          ? `0 32px 80px rgba(0,0,0,.5),0 0 60px ${color}22,inset 0 1px 0 rgba(255,255,255,.12)`
          : `0 8px 32px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.06)`,
        animation:`priceFadeUp .6s ${delay}s both`,
        overflow:'hidden',
      }}>
      <div style={{ position:'absolute', top:-60, right:-60, width:180, height:180, borderRadius:'50%', background:`radial-gradient(circle,${color}20,transparent 70%)`, pointerEvents:'none', opacity:hov?1:0.5, transition:'opacity .4s' }}/>
      <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:`linear-gradient(90deg,${color},${accent})`, borderRadius:'24px 24px 0 0' }}/>
      {popular && (
        <div style={{ position:'absolute', top:16, right:16, background:`linear-gradient(135deg,${color},${accent})`, color:'#06060e', fontSize:10, fontWeight:800, fontFamily:"'IBM Plex Mono',monospace", padding:'4px 10px', borderRadius:99, letterSpacing:'.1em', textTransform:'uppercase' }}>Popular</div>
      )}
      <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:color, textTransform:'uppercase', letterSpacing:'.16em', marginBottom:16 }}>{tier}</div>
      <div style={{ display:'flex', alignItems:'flex-end', gap:4, marginBottom:8 }}>
        <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:48, fontWeight:800, color:'#f0f0ff', lineHeight:1, letterSpacing:'-.04em' }}>${price}</span>
        <span style={{ fontSize:14, color:C.muted, marginBottom:8 }}>/month</span>
      </div>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:24, padding:'12px 14px', background:`${color}10`, border:`1px solid ${color}25`, borderRadius:12 }}>
        <div style={{ width:32, height:32, borderRadius:8, background:`${color}20`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>
          {unlimited ? '♾️' : '📄'}
        </div>
        <div>
          <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:16, fontWeight:800, color:color }}>{unlimited ? 'Unlimited' : repos}</div>
          <div style={{ fontSize:11, color:C.muted }}>PDF downloads/month</div>
        </div>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:28, flex:1 }}>
        {features.map((f,i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, color:'#c8d0f0' }}>
            <span style={{ color:color, fontWeight:700, flexShrink:0 }}>&#10003;</span>
            {f}
          </div>
        ))}
      </div>
      <button style={{
        background: hov ? `linear-gradient(135deg,${color},${accent})` : 'rgba(255,255,255,.07)',
        border:`1px solid ${color}40`,
        color: hov ? '#06060e' : color,
        fontWeight:700, fontSize:14, padding:'13px 24px', borderRadius:12,
        cursor:'pointer', fontFamily:"'Space Grotesk',sans-serif",
        transition:'all .3s', width:'100%',
      }}>
        Get {tier} Access
      </button>
    </div>
  );
}

const PDF_TABS = [
  { id:'overview',  label:'Overview'      },
  { id:'tdd',       label:'TDD Analysis'  },
  { id:'ast',       label:'AST Coverage'  },
  { id:'quality',   label:'Code Quality'  },
  { id:'deps',      label:'Dependencies'  },
  { id:'security',  label:'Security'      },
  { id:'ai',        label:'AI Summary'    },
];

export default function SampleReportPage() {
  const navigate = useNavigate();
  const [vis, setVis] = useState(false);
  const [tab, setTab] = useState('overview');
  const [prevTab, setPrevTab] = useState(null);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => { setTimeout(() => setVis(true), 50); }, []);

  function switchTab(id) {
    if (id === tab) return;
    setPrevTab(tab);
    setTab(id);
    setAnimKey(k => k + 1);
  }

  const aiParsed = (() => {
    const raw = SAMPLE.aiSummary;
    const extract = (key) => {
      const regex = new RegExp(`${key}:\\s*([\\s\\S]*?)(?=(?:OVERALL_HEALTH:|CODE_QUALITY_ANALYSIS:|DEPENDENCY_SECURITY_ANALYSIS:|SOURCE_CODE_SECURITY_ANALYSIS:|RISK_PRIORITISATION:|POSITIVE_OBSERVATIONS:|$))`, 'i');
      const m = raw.match(regex);
      return m ? m[1].trim() : '';
    };
    return {
      overall:      extract('OVERALL_HEALTH'),
      codeQuality:  extract('CODE_QUALITY_ANALYSIS'),
      deps:         extract('DEPENDENCY_SECURITY_ANALYSIS'),
      security:     extract('SOURCE_CODE_SECURITY_ANALYSIS'),
      risk:         extract('RISK_PRIORITISATION'),
      positives:    extract('POSITIVE_OBSERVATIONS'),
    };
  })();

  return (
    <div style={{ minHeight:'100vh', background:'#06060e', color:'#f0f0ff', fontFamily:"'Space Grotesk',sans-serif", position:'relative', overflow:'hidden' }}>

      {/* BG orbs */}
      <div style={{ position:'fixed', inset:0, pointerEvents:'none', zIndex:0 }}>
        <div style={{ position:'absolute', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle,rgba(34,197,94,.07),transparent 65%)', top:-200, left:-200, filter:'blur(80px)' }}/>
        <div style={{ position:'absolute', width:500, height:500, borderRadius:'50%', background:'radial-gradient(circle,rgba(56,189,248,.06),transparent 65%)', bottom:-100, right:-100, filter:'blur(80px)' }}/>
      </div>

      {/* Nav bar */}
      <div style={{ position:'relative', zIndex:2, padding:'16px 0', borderBottom:'1px solid rgba(255,255,255,.07)', background:'rgba(6,6,14,.9)', backdropFilter:'blur(20px)' }}>
        <div style={{ maxWidth:1100, margin:'0 auto', padding:'0 24px', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
          <button onClick={() => navigate('/')} style={{ display:'flex', alignItems:'center', gap:8, background:'none', border:'none', color:C.muted, cursor:'pointer', fontSize:13, fontFamily:"'IBM Plex Mono',monospace", transition:'color .2s' }}
            onMouseEnter={e => e.currentTarget.style.color='#f0f0ff'} onMouseLeave={e => e.currentTarget.style.color=C.muted}>
            &larr; Back to RepoScope
          </button>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:C.faint, textTransform:'uppercase', letterSpacing:'.12em' }}>Sample Report</span>
            <span style={{ background:`${C.cyan}18`, border:`1px solid ${C.cyan}30`, color:C.cyan, fontFamily:"'IBM Plex Mono',monospace", fontSize:10, padding:'3px 10px', borderRadius:99 }}>PREVIEW</span>
          </div>
        </div>
      </div>

      <div style={{ position:'relative', zIndex:1, maxWidth:1100, margin:'0 auto', padding:'48px 24px 80px' }}>

        {/* ======== PRICING SECTION - FIRST ======== */}
        <div style={{ marginBottom:64, opacity:vis?1:0, transform:vis?'none':'translateY(20px)', transition:'all .7s cubic-bezier(.22,1,.36,1)' }}>
          <div style={{ textAlign:'center', marginBottom:40 }}>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:C.cyan, textTransform:'uppercase', letterSpacing:'.2em', marginBottom:12 }}>Pricing</div>
            <h2 style={{ fontSize:36, fontWeight:800, color:'#f0f0ff', letterSpacing:'-.04em', marginBottom:12 }}>Download Your PDF Report</h2>
            <p style={{ fontSize:16, color:C.muted, maxWidth:520, margin:'0 auto', lineHeight:1.7 }}>Get a beautifully formatted PDF of your repository analysis report to share with your team or include in your portfolio.</p>
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20 }} className="rs-pricing-grid">
            <PricingCard
              tier="Starter" price={5} repos={25} color={C.cyan} accent={C.purple}
              delay={0} popular={false}
              features={['25 PDF downloads/month','All 6 analysis checks','Share link for 30 days','Standard email support']}
            />
            <PricingCard
              tier="Pro" price={10} repos={50} color={C.green} accent={C.cyan}
              delay={0.1} popular={true}
              features={['50 PDF downloads/month','All 6 analysis checks','Share link for 90 days','Team sharing (up to 5)','Priority support']}
            />
            <PricingCard
              tier="Unlimited" price={25} unlimited={true} color={C.purple} accent={C.pink}
              delay={0.2} popular={false}
              features={['Unlimited PDF downloads','All 6 analysis checks','Permanent share links','Unlimited team sharing','Priority support + API access']}
            />
          </div>
        </div>

        {/* ======== PDF DOCUMENT ======== */}
        <div style={{ opacity:vis?1:0, transform:vis?'none':'translateY(28px)', transition:'all .9s .2s cubic-bezier(.22,1,.36,1)' }}>
          <div style={{ textAlign:'center', marginBottom:28 }}>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:C.amber, textTransform:'uppercase', letterSpacing:'.2em', marginBottom:10 }}>Sample PDF Document</div>
            <h2 style={{ fontSize:28, fontWeight:800, color:'#f0f0ff', letterSpacing:'-.03em', marginBottom:8 }}>What Your Downloaded Report Looks Like</h2>
            <p style={{ fontSize:14, color:C.muted }}>This is an exact preview of the PDF document you receive after scanning your repository.</p>
          </div>

          {/* White PDF wrapper */}
          <div style={{ background:'#fff', borderRadius:12, boxShadow:'0 32px 80px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.1)', overflow:'hidden', fontFamily:"'IBM Plex Mono',monospace" }}>

            {/* PDF Document Header */}
            <div style={{ background:'linear-gradient(135deg,#0f172a 0%,#1e293b 100%)', padding:'32px 40px', position:'relative', overflow:'hidden' }}>
              <div style={{ position:'absolute', top:0, left:0, right:0, height:4, background:`linear-gradient(90deg,${C.green},${C.cyan},${C.purple})` }}/>
              <div style={{ position:'absolute', right:40, top:'50%', transform:'translateY(-50%)', opacity:.05, fontSize:100, fontWeight:900, color:'#fff', pointerEvents:'none', userSelect:'none', fontFamily:"'IBM Plex Mono',monospace" }}>PDF</div>
              <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', flexWrap:'wrap', gap:20 }}>
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
                    <span style={{ width:38, height:38, borderRadius:10, background:'linear-gradient(135deg,#22c55e,#38bdf8)', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'IBM Plex Mono',monospace", fontSize:14, fontWeight:700, color:'#06060e' }}>&gt;_</span>
                    <div>
                      <div style={{ fontSize:11, fontFamily:"'IBM Plex Mono',monospace", color:'rgba(255,255,255,.4)', textTransform:'uppercase', letterSpacing:'.12em' }}>RepoScope Analysis Report</div>
                      <div style={{ fontSize:22, fontWeight:800, color:'#fff', letterSpacing:'-.02em' }}>{SAMPLE.repo}</div>
                    </div>
                  </div>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:14, fontSize:11, color:'rgba(255,255,255,.5)', fontFamily:"'IBM Plex Mono',monospace" }}>
                    <span>Branch: <span style={{ color:'#fff' }}>{SAMPLE.branch}</span></span>
                    <span style={{ color:'rgba(255,255,255,.2)' }}>|</span>
                    <span>Generated: <span style={{ color:'#fff' }}>{SAMPLE.date}</span></span>
                    <span style={{ color:'rgba(255,255,255,.2)' }}>|</span>
                    <span>Checks: <span style={{ color:C.green }}>6 of 6 complete</span></span>
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                  <div style={{ position:'relative', width:80, height:80 }}>
                    <ScoreRing score={SAMPLE.score} size={80}/>
                    <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
                      <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:20, fontWeight:800, color:SAMPLE.score>=70?C.green:C.amber, lineHeight:1 }}>{SAMPLE.score}</span>
                      <span style={{ fontSize:9, color:'rgba(255,255,255,.4)', textTransform:'uppercase', letterSpacing:'.08em' }}>score</span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize:16, fontWeight:700, color:SAMPLE.score>=70?C.green:C.amber }}>Grade: B</div>
                    <div style={{ fontSize:11, color:'rgba(255,255,255,.5)' }}>Good engineering<br/>discipline</div>
                  </div>
                </div>
              </div>
            </div>

            {/* PDF Tab nav */}
            <div style={{ display:'flex', overflowX:'auto', background:'#f8fafc', borderBottom:'2px solid #e2e8f0', scrollbarWidth:'none' }}>
              {PDF_TABS.map(t => (
                <button key={t.id} onClick={() => switchTab(t.id)}
                  style={{
                    padding:'12px 20px', border:'none', cursor:'pointer',
                    background:'transparent', whiteSpace:'nowrap',
                    fontFamily:"'IBM Plex Mono',monospace", fontSize:12, fontWeight:tab===t.id?700:400,
                    color: tab===t.id ? '#0f172a' : '#64748b',
                    borderBottom: tab===t.id ? '2px solid #0f172a' : '2px solid transparent',
                    marginBottom:-2, transition:'all .2s',
                  }}>
                  {t.label}
                </button>
              ))}
            </div>

            {/* PDF Content - white background */}
            <div style={{ background:'#fff', padding:'40px', minHeight:500, position:'relative', overflow:'hidden' }}>

              {/* Tab content with animation */}
              <div key={animKey} style={{ animation:'pdfTabIn .3s cubic-bezier(.22,1,.36,1)' }}>

                {/* OVERVIEW */}
                {tab === 'overview' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 1</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>Executive Summary</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,${C.green},${C.cyan})`, borderRadius:99, marginBottom:24 }}/>

                    <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:28 }} className="rs-pdf-stats">
                      {[
                        { label:'TDD Ratio',    value:`${SAMPLE.tddRatio}%`, color:'#16a34a', bg:'#f0fdf4', border:'#bbf7d0' },
                        { label:'AST Coverage', value:`${SAMPLE.coverage}%`, color:'#0284c7', bg:'#f0f9ff', border:'#bae6fd' },
                        { label:'Dep Vulns',    value:SAMPLE.depVulns,       color:'#b45309', bg:'#fffbeb', border:'#fde68a' },
                        { label:'Sec Findings', value:SAMPLE.secFindings,    color:'#dc2626', bg:'#fef2f2', border:'#fecaca' },
                      ].map(s => (
                        <div key={s.label} style={{ background:s.bg, border:`1px solid ${s.border}`, borderRadius:10, padding:'16px 14px', textAlign:'center' }}>
                          <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:28, fontWeight:800, color:s.color, lineHeight:1, marginBottom:5 }}>{s.value}</div>
                          <div style={{ fontSize:10, color:'#64748b', textTransform:'uppercase', letterSpacing:'.07em' }}>{s.label}</div>
                        </div>
                      ))}
                    </div>

                    <p style={{ fontSize:14, color:'#374151', lineHeight:1.85, marginBottom:20 }}>
                      The <strong style={{ color:'#0f172a' }}>checkout-service</strong> repository demonstrates moderate engineering discipline with a TDD ratio of <strong>68%</strong> across 142 analysed commits - above the 60% threshold for strong TDD. The team shows consistent test-first habits on feature work.
                    </p>
                    <p style={{ fontSize:14, color:'#374151', lineHeight:1.85, marginBottom:20 }}>
                      Two dependency vulnerabilities require immediate attention: a high-severity SSRF issue in <strong>axios@0.21.1</strong> (CVE-2021-3749) and a moderate prototype pollution risk in <strong>lodash@4.17.15</strong> (CVE-2021-23337). Both patches are available. One OWASP-category SQL Injection finding was detected in the database query layer at <strong>src/db/queries.ts:47</strong> and must be remediated before the next production deployment.
                    </p>
                    <p style={{ fontSize:14, color:'#374151', lineHeight:1.85 }}>
                      Code complexity is elevated in the checkout controller (cyclomatic complexity 18) and payment validator (complexity 14). Both should be refactored into smaller, single-responsibility functions to improve maintainability and testability.
                    </p>
                  </div>
                )}

                {/* TDD */}
                {tab === 'tdd' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 2</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>TDD Analysis</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,${C.green},${C.cyan})`, borderRadius:99, marginBottom:24 }}/>

                    <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:24 }} className="rs-pdf-tdd">
                      {[
                        { l:'Total Commits', v:SAMPLE.tdd.totalCommits, c:'#16a34a', bg:'#f0fdf4', border:'#bbf7d0' },
                        { l:'TDD Pairs',     v:SAMPLE.tdd.tddPairs,     c:'#7c3aed', bg:'#faf5ff', border:'#ddd6fe' },
                        { l:'Test Files',    v:SAMPLE.tdd.testFileCount, c:'#0284c7', bg:'#f0f9ff', border:'#bae6fd' },
                      ].map(s => (
                        <div key={s.l} style={{ background:s.bg, border:`1px solid ${s.border}`, borderRadius:10, padding:'18px 14px', textAlign:'center' }}>
                          <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:32, fontWeight:800, color:s.c, lineHeight:1, marginBottom:5 }}>{s.v}</div>
                          <div style={{ fontSize:10, color:'#64748b', textTransform:'uppercase', letterSpacing:'.07em' }}>{s.l}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ marginBottom:20 }}>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#374151', marginBottom:8 }}>
                        <span style={{ fontWeight:600 }}>TDD Ratio</span>
                        <span style={{ fontWeight:700, color:'#16a34a' }}>{SAMPLE.tddRatio}%</span>
                      </div>
                      <div style={{ height:10, background:'#e2e8f0', borderRadius:99, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${SAMPLE.tddRatio}%`, background:'linear-gradient(90deg,#16a34a,#38bdf8)', borderRadius:99 }}/>
                      </div>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, color:'#94a3b8', marginTop:5, fontFamily:"'IBM Plex Mono',monospace" }}>
                        <span>0% no TDD</span><span>30% partial</span><span>60% good</span><span>100%</span>
                      </div>
                    </div>

                    <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:10, padding:'16px 20px' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#15803d', marginBottom:6, fontFamily:"'IBM Plex Mono',monospace", textTransform:'uppercase', letterSpacing:'.1em' }}>Finding</div>
                      <p style={{ fontSize:13, color:'#374151', lineHeight:1.75, margin:0 }}>
                        checkout-service demonstrates strong TDD discipline with a 68% ratio, confirmed across 142 commits. The team wrote 54 test-first commit pairs. The 23 test files represent 16% of the total file count. The TDD ratio is above the 60% threshold for teams with strong testing culture.
                      </p>
                    </div>
                  </div>
                )}

                {/* AST */}
                {tab === 'ast' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 3</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>AST Coverage</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,${C.green},${C.cyan})`, borderRadius:99, marginBottom:24 }}/>

                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:24 }} className="rs-pdf-two">
                      {/* Tested */}
                      <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:12, padding:'20px' }}>
                        <div style={{ fontSize:11, color:'#15803d', textTransform:'uppercase', letterSpacing:'.12em', fontFamily:"'IBM Plex Mono',monospace", marginBottom:12, fontWeight:700 }}>Tested Functions ({SAMPLE.ast.testedFunctions.length})</div>
                        {SAMPLE.ast.testedFunctions.map((fn, i) => (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0', borderBottom:i<SAMPLE.ast.testedFunctions.length-1?'1px solid #d1fae5':'none' }}>
                            <span style={{ color:'#16a34a', fontWeight:700, fontSize:12 }}>&#10003;</span>
                            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:12, color:'#0f172a' }}>{fn}()</span>
                          </div>
                        ))}
                      </div>
                      {/* Untested */}
                      <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:12, padding:'20px' }}>
                        <div style={{ fontSize:11, color:'#dc2626', textTransform:'uppercase', letterSpacing:'.12em', fontFamily:"'IBM Plex Mono',monospace", marginBottom:12, fontWeight:700 }}>Untested Functions ({SAMPLE.ast.untestedFunctions.length})</div>
                        {SAMPLE.ast.untestedFunctions.map((fn, i) => (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 0', borderBottom:i<SAMPLE.ast.untestedFunctions.length-1?'1px solid #fecaca':'none' }}>
                            <span style={{ color:'#dc2626', fontWeight:700, fontSize:12 }}>&#10007;</span>
                            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:12, color:'#0f172a' }}>{fn}()</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ background:'#eff6ff', border:'1px solid #bfdbfe', borderRadius:10, padding:'16px 20px' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#1d4ed8', marginBottom:6, fontFamily:"'IBM Plex Mono',monospace", textTransform:'uppercase', letterSpacing:'.1em' }}>Coverage: {SAMPLE.ast.coveragePercent}%</div>
                      <p style={{ fontSize:13, color:'#374151', lineHeight:1.75, margin:0 }}>
                        {SAMPLE.ast.coveragePercent}% of exported functions in checkout-service are referenced in test files ({SAMPLE.ast.testedFunctions.length} tested, {SAMPLE.ast.untestedFunctions.length} untested). Start with sendConfirmationEmail - add one integration test using a mock SMTP client. Then address archiveOrder and syncInventory with unit tests that mock the database layer.
                      </p>
                    </div>
                  </div>
                )}

                {/* QUALITY */}
                {tab === 'quality' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 4</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>Code Quality</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,${C.amber},#f97316)`, borderRadius:99, marginBottom:24 }}/>

                    <div style={{ marginBottom:24 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:'#374151', marginBottom:10 }}>Most Complex Functions</div>
                      {SAMPLE.codeQuality.complexFunctions.map((fn, i) => {
                        const col = fn.complexity >= 15 ? '#dc2626' : fn.complexity >= 11 ? '#b45309' : '#374151';
                        const bg  = fn.complexity >= 15 ? '#fef2f2' : fn.complexity >= 11 ? '#fffbeb' : '#f8fafc';
                        const br  = fn.complexity >= 15 ? '#fecaca' : fn.complexity >= 11 ? '#fde68a' : '#e2e8f0';
                        return (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:12, background:bg, border:`1px solid ${br}`, borderRadius:8, padding:'10px 14px', marginBottom:8 }}>
                            <div style={{ width:40, height:40, borderRadius:8, background:`${col}18`, border:`1px solid ${col}30`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                              <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:14, fontWeight:800, color:col }}>{fn.complexity}</span>
                            </div>
                            <div style={{ flex:1 }}>
                              <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:13, fontWeight:700, color:'#0f172a' }}>{fn.name}()</div>
                              <div style={{ fontSize:11, color:'#64748b' }}>{fn.file}</div>
                            </div>
                            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:10, padding:'3px 8px', borderRadius:99, background:`${col}15`, color:col, border:`1px solid ${col}30`, fontWeight:700 }}>
                              {fn.complexity >= 15 ? 'COMPLEX' : 'MODERATE'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ marginBottom:20 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:'#374151', marginBottom:10 }}>Code Smells</div>
                      {SAMPLE.codeQuality.smells.map((s, i) => (
                        <div key={i} style={{ background:'#fffbeb', border:'1px solid #fde68a', borderRadius:8, padding:'12px 14px', marginBottom:8 }}>
                          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:10, padding:'2px 8px', borderRadius:99, background:'rgba(180,83,9,.15)', color:'#b45309', border:'1px solid rgba(180,83,9,.2)', fontWeight:700 }}>{s.type}</span>
                          </div>
                          <div style={{ fontSize:12, color:'#374151' }}>{s.detail}</div>
                          <div style={{ fontSize:11, color:'#94a3b8', marginTop:3, fontFamily:"'IBM Plex Mono',monospace" }}>{s.file}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ background:'#fff7ed', border:'1px solid #fed7aa', borderRadius:10, padding:'16px 20px' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#c2410c', marginBottom:6, fontFamily:"'IBM Plex Mono',monospace", textTransform:'uppercase', letterSpacing:'.1em' }}>Recommendation</div>
                      <p style={{ fontSize:13, color:'#374151', lineHeight:1.75, margin:0 }}>
                        Refactor processCheckout() (complexity 18) by extracting discount logic into a dedicated resolveDiscount() helper and payment validation into validatePaymentFields(). This will reduce the cyclomatic complexity below 10 and make each sub-function independently testable. The duplicated tax calculation across 3 files should be consolidated into a shared calculateTax() utility.
                      </p>
                    </div>
                  </div>
                )}

                {/* DEPS */}
                {tab === 'deps' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 5</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>Dependency Audit</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,#b45309,${C.amber})`, borderRadius:99, marginBottom:24 }}/>

                    {SAMPLE.deps.map((dep, i) => {
                      const col = dep.severity === 'high' ? '#dc2626' : '#b45309';
                      const bg  = dep.severity === 'high' ? '#fef2f2' : '#fffbeb';
                      const br  = dep.severity === 'high' ? '#fecaca' : '#fde68a';
                      return (
                        <div key={i} style={{ background:bg, border:`1px solid ${br}`, borderRadius:12, padding:'20px', marginBottom:16, borderLeft:`4px solid ${col}` }}>
                          <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:10, flexWrap:'wrap', gap:8 }}>
                            <div>
                              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:5, flexWrap:'wrap' }}>
                                <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:16, fontWeight:800, color:'#0f172a' }}>{dep.package}</span>
                                <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:'#64748b', background:'#f1f5f9', padding:'2px 7px', borderRadius:5 }}>v{dep.version}</span>
                                <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:10, color:'#16a34a', background:'#f0fdf4', border:'1px solid #bbf7d0', padding:'2px 8px', borderRadius:5 }}>Fix: v{dep.fix}</span>
                              </div>
                              <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:12, color:'#64748b' }}>{dep.id}</span>
                            </div>
                            <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, padding:'5px 12px', borderRadius:99, background:`${col}15`, color:col, border:`1px solid ${col}30`, fontWeight:700 }}>{dep.severity.toUpperCase()}</span>
                          </div>
                          <div style={{ background:'white', borderRadius:8, padding:'12px 14px', border:`1px solid ${br}` }}>
                            <div style={{ fontSize:11, fontWeight:700, color:col, textTransform:'uppercase', letterSpacing:'.1em', marginBottom:6, fontFamily:"'IBM Plex Mono',monospace" }}>How to fix</div>
                            <p style={{ fontSize:12, color:'#374151', lineHeight:1.7, margin:0 }}>
                              Run: <code style={{ fontFamily:"'IBM Plex Mono',monospace", background:'#f1f5f9', padding:'1px 6px', borderRadius:4, fontSize:11 }}>npm install {dep.package}@{dep.fix}</code> to update to the patched version. This is a non-breaking update.
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* SECURITY */}
                {tab === 'security' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 6</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>Security Analysis</h2>
                    <div style={{ height:3, width:60, background:'linear-gradient(90deg,#dc2626,#f97316)', borderRadius:99, marginBottom:24 }}/>

                    {SAMPLE.security.map((f, i) => (
                      <div key={i} style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:12, padding:'20px', marginBottom:16, borderLeft:'4px solid #dc2626' }}>
                        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:12, flexWrap:'wrap', gap:8 }}>
                          <div>
                            <div style={{ fontSize:16, fontWeight:800, color:'#0f172a', marginBottom:5 }}>{f.label}</div>
                            <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:'#64748b' }}>
                              File: {f.file}:<span style={{ color:'#dc2626', fontWeight:700 }}>{f.line}</span>
                              <span style={{ marginLeft:12, background:'#fee2e2', color:'#dc2626', padding:'2px 8px', borderRadius:99, fontSize:10, fontWeight:700 }}>{f.category}</span>
                            </div>
                          </div>
                          <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, padding:'5px 12px', borderRadius:99, background:'rgba(220,38,38,.15)', color:'#dc2626', border:'1px solid rgba(220,38,38,.3)', fontWeight:700 }}>HIGH</span>
                        </div>
                        <div style={{ background:'white', borderRadius:8, padding:'14px', border:'1px solid #fecaca' }}>
                          <div style={{ fontSize:11, fontWeight:700, color:'#dc2626', textTransform:'uppercase', letterSpacing:'.1em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Risk and Remediation</div>
                          <p style={{ fontSize:13, color:'#374151', lineHeight:1.75, marginBottom:10 }}>{f.detail}</p>
                          <div style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:6, padding:'10px 12px', fontFamily:"'IBM Plex Mono',monospace", fontSize:12, color:'#0f172a' }}>
                            {'// Before (vulnerable)\nconst sql = `SELECT * FROM orders WHERE id = ${orderId}`;\n\n// After (safe)\nconst sql = db.query("SELECT * FROM orders WHERE id = $1", [orderId]);'}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:10, padding:'16px 20px' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#15803d', marginBottom:6, fontFamily:"'IBM Plex Mono',monospace", textTransform:'uppercase', letterSpacing:'.1em' }}>Good Hygiene Note</div>
                      <p style={{ fontSize:13, color:'#374151', lineHeight:1.75, margin:0 }}>
                        Only 1 security finding was detected across {SAMPLE.ast.sourceFiles} source files. No hardcoded secrets, API keys, or credentials were detected. The codebase shows good general security hygiene outside of the SQL injection issue in queries.ts.
                      </p>
                    </div>
                  </div>
                )}

                {/* AI */}
                {tab === 'ai' && (
                  <div>
                    <div style={{ fontSize:10, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.16em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>Section 7</div>
                    <h2 style={{ fontSize:22, fontWeight:800, color:'#0f172a', letterSpacing:'-.02em', marginBottom:4 }}>AI Engineering Review</h2>
                    <div style={{ height:3, width:60, background:`linear-gradient(90deg,${C.purple},${C.pink})`, borderRadius:99, marginBottom:4 }}/>
                    <p style={{ fontSize:12, color:'#94a3b8', marginBottom:24, fontFamily:"'IBM Plex Mono',monospace" }}>Generated by Groq AI based on automated analysis data</p>

                    {[
                      { label:'Overall Health', text:aiParsed.overall, bg:'#f8fafc', border:'#e2e8f0', accent:'#334155' },
                      { label:'Code Quality Analysis', text:aiParsed.codeQuality, bg:'#fffbeb', border:'#fde68a', accent:'#b45309' },
                      { label:'Dependency Security', text:aiParsed.deps, bg:'#fff7ed', border:'#fed7aa', accent:'#c2410c' },
                      { label:'Source Code Security', text:aiParsed.security, bg:'#fef2f2', border:'#fecaca', accent:'#dc2626' },
                      { label:'Risk Prioritisation', text:aiParsed.risk, bg:'#faf5ff', border:'#ddd6fe', accent:'#7c3aed' },
                      { label:'Positive Observations', text:aiParsed.positives, bg:'#f0fdf4', border:'#bbf7d0', accent:'#15803d' },
                    ].map((s, i) => s.text && (
                      <div key={i} style={{ background:s.bg, border:`1px solid ${s.border}`, borderRadius:10, padding:'18px 20px', marginBottom:14 }}>
                        <div style={{ fontSize:11, fontWeight:700, color:s.accent, textTransform:'uppercase', letterSpacing:'.12em', marginBottom:8, fontFamily:"'IBM Plex Mono',monospace" }}>{s.label}</div>
                        <p style={{ fontSize:13, color:'#374151', lineHeight:1.8, margin:0, whiteSpace:'pre-wrap' }}>{s.text}</p>
                      </div>
                    ))}
                  </div>
                )}

              </div>

              {/* PDF Footer */}
              <div style={{ marginTop:40, paddingTop:20, borderTop:'1px solid #e2e8f0', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:8 }}>
                <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:10, color:'#94a3b8' }}>
                  RepoScope Analysis Report - {SAMPLE.repo} - {SAMPLE.date}
                </div>
                <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:10, color:'#94a3b8' }}>
                  reposcope.dev - Confidential
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <style>{`
        @keyframes priceFadeUp { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:none} }
        @keyframes pdfTabIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:none} }
        .rs-pricing-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
        .rs-pdf-stats,.rs-pdf-tdd{display:grid}
        .rs-pdf-two{display:grid;grid-template-columns:1fr 1fr;gap:20px}
        @media(max-width:900px){.rs-pricing-grid{grid-template-columns:1fr!important}.rs-pdf-stats{grid-template-columns:repeat(2,1fr)!important}.rs-pdf-tdd{grid-template-columns:1fr!important}.rs-pdf-two{grid-template-columns:1fr!important}}
        @media(max-width:600px){.rs-pdf-stats{grid-template-columns:1fr!important}}
      `}</style>
    </div>
  );
}