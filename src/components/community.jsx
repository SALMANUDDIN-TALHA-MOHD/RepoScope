import { useState, useEffect, useRef } from 'react';
import emailjs from '@emailjs/browser';

const reviews = [
  { av:'AK', g:'linear-gradient(135deg,#22c55e,#38bdf8)', name:'Arjun Kumar',    role:'Senior Engineer, ThoughtWorks', txt:'"RepoScope caught a TDD gap in our checkout service that internal reviews missed for months. The commit-level evidence made it immediately actionable."' },
  { av:'SR', g:'linear-gradient(135deg,#6366f1,#a78bfa)',  name:'Sofia Rodriguez', role:'Tech Lead, Red Hat',             txt:'"The dependency audit flagged a critical CVE we had in production. The plain-English explanation meant the whole team understood, not just the security lead."' },
  { av:'ML', g:'linear-gradient(135deg,#92400e,#d97706,#fbbf24)', name:'Marcus Lee', role:'Eng Manager', txt:'"Finally a tool that analyses the whole repository, not just the latest PR. The TDD score gave our team a concrete metric to improve each sprint."' },
];

// EmailJS credentials
const EJS_SERVICE  = 'service_1y8iymm';
const EJS_TEMPLATE = 'template_lvc66jd';
const EJS_KEY      = '9VkijaTFHgkWqfMWK';

const inp = {
  width:'100%', background:'rgba(255,255,255,.05)', border:'1px solid rgba(255,255,255,.07)',
  borderRadius:9, padding:'11px 14px', fontSize:13, color:'#f0f0ff',
  fontFamily:"'Space Grotesk',sans-serif", outline:'none', marginBottom:10,
  transition:'border-color .2s', WebkitAppearance:'none',
};

const SUPABASE_URL = 'https://wsjbxzpbbiibftdktvtb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndzamJ4enBiYmlpYmZ0ZGt0dnRiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNjUwMDYsImV4cCI6MjEwNTY0MTAwNn0.N8Ws2NooftwaQrxeO1cDutO2P_6-7qJg-RKEiHBCMvg';

async function supabaseInsert(table, data) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export default function Community() {
  const [vis, setVis]       = useState(false);
  const [revVis, setRevVis] = useState([]);

  // Review form
  const [stars, setStars]     = useState(0);
  const [hover, setHover]     = useState(0);
  const [revName, setRevName] = useState('');
  const [revRole, setRevRole] = useState('');
  const [revText, setRevText] = useState('');
  const [revOk, setRevOk]     = useState(false);
  const [revLoading, setRevLoading] = useState(false);

  // Contact form
  const [cName, setCName]   = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cSubj, setCSubj]   = useState('');
  const [cMsg, setCMsg]     = useState('');
  const [conOk, setConOk]   = useState(false);
  const [conLoading, setConLoading] = useState(false);
  const [conError, setConError] = useState('');

  const ref = useRef(null);

  useEffect(() => {
    const obs = new IntersectionObserver(e => {
      if (e[0].isIntersecting) {
        setVis(true);
        reviews.forEach((_, i) => setTimeout(() => setRevVis(p => [...p, i]), 300 + i * 100));
        obs.disconnect();
      }
    }, { threshold: 0.08 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  // Reset stars every time section scrolls out of view
  useEffect(() => {
    const obs = new IntersectionObserver(e => {
      if (!e[0].isIntersecting) {
        setStars(0); setHover(0);
      }
    }, { threshold: 0.05 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  async function submitRev(e) {
    e.preventDefault();
    if (!stars || !revName.trim() || !revText.trim()) return;
    setRevLoading(true);
    // Save review to Supabase
    await supabaseInsert('reviews', {
      name: revName.trim(),
      role: revRole.trim(),
      review_text: revText.trim(),
      stars: stars,
      created_at: new Date().toISOString(),
    });
    setRevLoading(false);
    setRevOk(true);
    setStars(0); setRevName(''); setRevRole(''); setRevText('');
  }

  async function submitCon(e) {
    e.preventDefault();
    if (!cName.trim() || !cEmail.trim() || !cMsg.trim()) return;
    setConLoading(true);
    setConError('');

    try {
      await emailjs.send(
        EJS_SERVICE,
        EJS_TEMPLATE,
        {
          name:      cName.trim(),
          from_name: cName.trim(),
          from_email:cEmail.trim(),
          email:     cEmail.trim(),
          title:     cSubj.trim() || 'Contact from RepoScope',
          subject:   cSubj.trim() || 'Contact from RepoScope',
          message:   cMsg.trim(),
          reply_to:  cEmail.trim(),
        },
        EJS_KEY
      );
    } catch (err) {
      const msg = (err && err.text) ? err.text : 'Failed to send message. Please try again.';
      setConError(msg);
      setConLoading(false);
      return;
    }

    // Save to Supabase as well (non-blocking)
    supabaseInsert('contact_messages', {
      name: cName.trim(),
      email: cEmail.trim(),
      subject: cSubj.trim(),
      message: cMsg.trim(),
      created_at: new Date().toISOString(),
    }).catch(() => {});

    setConLoading(false);
    setConOk(true);
    setCName(''); setCEmail(''); setCSubj(''); setCMsg('');
  }

  return (
    <>
    {/* ======== PRICING SECTION ======== */}
    <section id="pricing" style={{ padding:'88px 0 72px', borderBottom:'1px solid rgba(255,255,255,.07)', position:'relative', overflow:'hidden' }}>
      <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
        <div style={{ position:'absolute', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle,rgba(56,189,248,.06),transparent 65%)', top:-200, right:-100, filter:'blur(80px)' }}/>
        <div style={{ position:'absolute', width:500, height:500, borderRadius:'50%', background:'radial-gradient(circle,rgba(129,140,248,.05),transparent 65%)', bottom:-100, left:-100, filter:'blur(80px)' }}/>
      </div>
      <div className="rs-wrap" style={{ position:'relative', zIndex:1 }}>
        <div style={{ textAlign:'center', marginBottom:48, opacity:vis?1:0, transform:vis?'none':'translateY(20px)', transition:'all .6s cubic-bezier(.22,1,.36,1)' }}>
          <p style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:'#38bdf8', textTransform:'uppercase', letterSpacing:'.2em', marginBottom:14 }}>Pricing</p>
          <h2 style={{ fontSize:'clamp(28px,4vw,42px)', fontWeight:800, letterSpacing:'-.04em', color:'#f0f0ff', marginBottom:14, lineHeight:1.1 }}>
            Download Your{' '}
            <span style={{ background:'linear-gradient(135deg,#38bdf8,#818cf8)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>PDF Report</span>
          </h2>
          <p style={{ fontSize:15, color:'#aaaac8', maxWidth:520, margin:'0 auto', lineHeight:1.75 }}>Get a beautifully formatted PDF of your repository analysis to share with your team, include in your portfolio, or attach to a code review.</p>
        </div>
        <div className="rs-pricing-row" style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20 }}>
          {[
            { tier:'Starter', price:5, repos:'25', unlimited:false, color:'#38bdf8', accent:'#818cf8', delay:'0s', popular:false, features:['25 PDF downloads/month','All 6 analysis checks','Share link for 30 days','Standard email support'] },
            { tier:'Pro',     price:10, repos:'50', unlimited:false, color:'#22c55e', accent:'#38bdf8', delay:'.1s', popular:true,  features:['50 PDF downloads/month','All 6 analysis checks','Share link for 90 days','Team sharing up to 5','Priority support'] },
            { tier:'Unlimited',price:25,repos:'',  unlimited:true,  color:'#818cf8', accent:'#f472b6', delay:'.2s', popular:false, features:['Unlimited PDF downloads','All 6 analysis checks','Permanent share links','Unlimited team sharing','Priority support and API access'] },
          ].map(card => {
            const [hov, setHov] = useState(false);
            return (
              <div key={card.tier} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
                style={{
                  position:'relative', borderRadius:24, padding:'32px 28px',
                  display:'flex', flexDirection:'column', cursor:'pointer', overflow:'hidden',
                  background:'linear-gradient(135deg,rgba(255,255,255,.08) 0%,rgba(255,255,255,.03) 100%)',
                  backdropFilter:'blur(20px)', WebkitBackdropFilter:'blur(20px)',
                  border:`1px solid ${hov ? card.color+'60' : card.color+'30'}`,
                  transition:'all .4s cubic-bezier(.22,1,.36,1)',
                  transform: hov ? 'translateY(-10px) scale(1.02)' : 'none',
                  boxShadow: hov ? `0 32px 80px rgba(0,0,0,.5),0 0 60px ${card.color}22` : '0 8px 32px rgba(0,0,0,.3)',
                  animation:`priceFadeUp .6s ${card.delay} both`,
                  opacity:vis?1:0,
                }}>
                <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:`linear-gradient(90deg,${card.color},${card.accent})`, borderRadius:'24px 24px 0 0' }}/>
                <div style={{ position:'absolute', top:-60, right:-60, width:160, height:160, borderRadius:'50%', background:`radial-gradient(circle,${card.color}20,transparent 70%)`, pointerEvents:'none', opacity:hov?1:.4, transition:'opacity .4s' }}/>
                {card.popular && (
                  <div style={{ position:'absolute', top:16, right:16, background:`linear-gradient(135deg,${card.color},${card.accent})`, color:'#06060e', fontSize:10, fontWeight:800, fontFamily:"'IBM Plex Mono',monospace", padding:'4px 10px', borderRadius:99, letterSpacing:'.1em', textTransform:'uppercase' }}>Popular</div>
                )}
                <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, color:card.color, textTransform:'uppercase', letterSpacing:'.16em', marginBottom:16 }}>{card.tier}</div>
                <div style={{ display:'flex', alignItems:'flex-end', gap:4, marginBottom:8 }}>
                  <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:48, fontWeight:800, color:'#f0f0ff', lineHeight:1, letterSpacing:'-.04em' }}>${card.price}</span>
                  <span style={{ fontSize:14, color:'#aaaac8', marginBottom:8 }}>/month</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:24, padding:'12px 14px', background:`${card.color}10`, border:`1px solid ${card.color}25`, borderRadius:12 }}>
                  <div style={{ width:32, height:32, borderRadius:8, background:`${card.color}20`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:15 }}>
                    {card.unlimited ? '♾️' : '📄'}
                  </div>
                  <div>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:16, fontWeight:800, color:card.color }}>{card.unlimited ? 'Unlimited' : card.repos}</div>
                    <div style={{ fontSize:11, color:'#aaaac8' }}>PDF downloads/month</div>
                  </div>
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:28, flex:1 }}>
                  {card.features.map((f, i) => (
                    <div key={i} style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, color:'#c8d0f0' }}>
                      <span style={{ color:card.color, fontWeight:700, flexShrink:0 }}>&#10003;</span>
                      {f}
                    </div>
                  ))}
                </div>
                <button style={{
                  background: hov ? `linear-gradient(135deg,${card.color},${card.accent})` : 'rgba(255,255,255,.07)',
                  border:`1px solid ${card.color}40`, color: hov ? '#06060e' : card.color,
                  fontWeight:700, fontSize:14, padding:'13px 24px', borderRadius:12,
                  cursor:'pointer', fontFamily:"'Space Grotesk',sans-serif", transition:'all .3s', width:'100%',
                }}>
                  Get {card.tier} Access
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <style>{`
        @keyframes priceFadeUp { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:none} }
        .rs-pricing-row{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
        @media(max-width:900px){.rs-pricing-row{grid-template-columns:1fr!important}}
      `}</style>
    </section>

    <section id="community" ref={ref} style={{ padding:'88px 0', borderBottom:'1px solid rgba(255,255,255,.07)', position:'relative', overflow:'hidden', background:'linear-gradient(135deg,rgba(146,64,14,.05) 0%,transparent 50%,rgba(99,102,241,.03) 100%)' }}>
      <div className="rs-wrap" style={{ position:'relative', zIndex:1 }}>

        {/* Header */}
        <div style={{ opacity:vis?1:0, transform:vis?'none':'translateY(20px)', transition:'all .6s cubic-bezier(.22,1,.36,1)', marginBottom:48 }}>
          <p style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:11,color:'#22c55e',textTransform:'uppercase',letterSpacing:'.16em',marginBottom:14 }}>Community</p>
          <h2 style={{ fontSize:'clamp(28px,4vw,42px)',fontWeight:800,letterSpacing:'-.04em',color:'#f0f0ff',marginBottom:16,lineHeight:1.1 }}>
            Feedback &amp;{' '}
            <span style={{ background:'linear-gradient(135deg,#22c55e,#38bdf8)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text' }}>get in touch</span>
          </h2>
          <p style={{ fontSize:15,color:'#aaaac8',maxWidth:520,lineHeight:1.75 }}>Share your experience or reach out with questions, feedback, or partnership enquiries.</p>
        </div>

        {/* Forms: Get in touch LEFT, Share review RIGHT */}
        <div className="rs-cr-row" style={{ marginBottom:52 }}>

          {/* LEFT -- Get in touch */}
          <div style={{ background:'rgba(99,102,241,.05)',border:'1px solid rgba(99,102,241,.18)',borderRadius:22,padding:28,position:'relative',overflow:'hidden',display:'flex',flexDirection:'column',opacity:vis?1:0,transform:vis?'none':'translateY(24px)',transition:'all .6s .1s cubic-bezier(.22,1,.36,1)' }}>
            <div style={{ position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(90deg,#38bdf8,#818cf8)' }}/>
            <h3 style={{ fontSize:18,fontWeight:700,color:'#f0f0ff',marginBottom:8 }}>Get in touch</h3>
            <p style={{ fontSize:13,color:'#aaaac8',lineHeight:1.65,marginBottom:20 }}>Questions about RepoScope, partnership enquiries, or feedback? We read every message and respond within 24 hours.</p>
            <form onSubmit={submitCon} style={{ flex:1,display:'flex',flexDirection:'column' }}>
              <input value={cName}  onChange={e=>setCName(e.target.value)}  placeholder="Your name"     style={inp} onFocus={e=>e.target.style.borderColor='rgba(99,102,241,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              <input value={cEmail} onChange={e=>setCEmail(e.target.value)} placeholder="Email address" type="email" style={inp} onFocus={e=>e.target.style.borderColor='rgba(99,102,241,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              <input value={cSubj}  onChange={e=>setCSubj(e.target.value)}  placeholder="Subject"       style={inp} onFocus={e=>e.target.style.borderColor='rgba(99,102,241,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              <textarea value={cMsg} onChange={e=>setCMsg(e.target.value)} rows={4} placeholder="Your message..." style={{ ...inp,resize:'none',minHeight:88,flex:1 }} onFocus={e=>e.target.style.borderColor='rgba(99,102,241,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              <button type="submit" disabled={conLoading} style={{ background:'linear-gradient(135deg,#6366f1,#a78bfa)',color:'#fff',fontWeight:700,fontSize:13,padding:'11px 22px',borderRadius:9,border:'none',cursor:conLoading?'not-allowed':'pointer',alignSelf:'flex-start',transition:'all .2s',marginTop:4,fontFamily:"'Space Grotesk',sans-serif",opacity:conLoading?0.65:1 }}
                onMouseEnter={e=>{ if(!conLoading){e.currentTarget.style.opacity='.88'; e.currentTarget.style.transform='translateY(-1px)';} }}
                onMouseLeave={e=>{ e.currentTarget.style.opacity=conLoading?'0.65':'1'; e.currentTarget.style.transform='none'; }}
              >{conLoading ? 'Sending...' : 'Send Message'}</button>
              {conError && <div style={{ marginTop:12,background:'rgba(239,68,68,.1)',border:'1px solid rgba(239,68,68,.2)',borderRadius:8,padding:'10px 14px',fontSize:12,color:'#fca5a5' }}>{conError}</div>}
              {conOk && <div style={{ marginTop:12,background:'rgba(99,102,241,.1)',border:'1px solid rgba(99,102,241,.2)',borderRadius:8,padding:'10px 14px',fontSize:12,color:'#a5b4fc' }}>Message received. We will be in touch shortly.</div>}
            </form>
          </div>

          {/* RIGHT -- Share review */}
          <div style={{ background:'rgba(34,197,94,.04)',border:'1px solid rgba(34,197,94,.14)',borderRadius:22,padding:28,position:'relative',overflow:'hidden',display:'flex',flexDirection:'column',opacity:vis?1:0,transform:vis?'none':'translateY(24px)',transition:'all .6s .2s cubic-bezier(.22,1,.36,1)' }}>
            <div style={{ position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(135deg,#22c55e,#38bdf8)' }}/>
            <h3 style={{ fontSize:18,fontWeight:700,color:'#f0f0ff',marginBottom:8 }}>Share your experience</h3>
            <p style={{ fontSize:13,color:'#aaaac8',lineHeight:1.65,marginBottom:20 }}>Tried RepoScope on your repository? Your feedback helps the community and shapes what we build next.</p>
            <form onSubmit={submitRev} style={{ flex:1,display:'flex',flexDirection:'column' }}>
              <div style={{ display:'flex',gap:6,marginBottom:16 }}>
                {[1,2,3,4,5].map(n => (
                  <span key={n} onClick={()=>setStars(n)} onMouseEnter={()=>setHover(n)} onMouseLeave={()=>setHover(0)}
                    style={{ fontSize:26,cursor:'pointer',opacity:(hover||stars)>=n?1:.18,filter:(hover||stars)>=n?'none':'grayscale(1)',transform:(hover||stars)>=n?'scale(1.2)':'scale(1)',transition:'all .15s',display:'inline-block',WebkitTapHighlightColor:'transparent' }}>&#11088;</span>
                ))}
              </div>
              <div className="rs-fi-row" style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10 }}>
                <input value={revName} onChange={e=>setRevName(e.target.value)} placeholder="Your name"       style={inp} onFocus={e=>e.target.style.borderColor='rgba(34,197,94,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
                <input value={revRole} onChange={e=>setRevRole(e.target.value)} placeholder="Role at Company" style={inp} onFocus={e=>e.target.style.borderColor='rgba(34,197,94,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              </div>
              <textarea value={revText} onChange={e=>setRevText(e.target.value)} rows={4} placeholder="Tell us about your experience..." style={{ ...inp,resize:'none',minHeight:88,marginTop:10 }} onFocus={e=>e.target.style.borderColor='rgba(34,197,94,.4)'} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
              <button type="submit" disabled={revLoading} style={{ background:'linear-gradient(135deg,#22c55e,#38bdf8)',color:'#06060e',fontWeight:700,fontSize:13,padding:'11px 22px',borderRadius:9,border:'none',cursor:revLoading?'not-allowed':'pointer',alignSelf:'flex-start',transition:'all .2s',marginTop:4,fontFamily:"'Space Grotesk',sans-serif",opacity:revLoading?0.65:1 }}
                onMouseEnter={e=>{ if(!revLoading){e.currentTarget.style.opacity='.88'; e.currentTarget.style.transform='translateY(-1px)';} }}
                onMouseLeave={e=>{ e.currentTarget.style.opacity=revLoading?'0.65':'1'; e.currentTarget.style.transform='none'; }}
              >{revLoading ? 'Saving...' : 'Submit Review'}</button>
              {revOk && <div style={{ marginTop:12,background:'rgba(34,197,94,.1)',border:'1px solid rgba(34,197,94,.2)',borderRadius:8,padding:'10px 14px',fontSize:12,color:'#22c55e' }}>Thank you. Your review has been saved.</div>}
            </form>
          </div>
        </div>

        {/* Review cards */}
        <h3 style={{ fontSize:20,fontWeight:700,color:'#f0f0ff',marginBottom:20,opacity:vis?1:0,transition:'all .6s .3s' }}>From the community</h3>
        <div className="rs-rev-grid">
          {reviews.map((r,i)=>(
            <div key={r.name}
              style={{ background:'#0e0e1c',border:'1px solid rgba(255,255,255,.07)',borderRadius:18,padding:22,opacity:revVis.includes(i)?1:0,transform:revVis.includes(i)?'none':'translateY(20px)',transition:`all .5s ${i*.08}s cubic-bezier(.22,1,.36,1)` }}
              onMouseEnter={e=>{ e.currentTarget.style.borderColor='rgba(255,255,255,.14)'; e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow='0 16px 40px rgba(0,0,0,.25)'; }}
              onMouseLeave={e=>{ e.currentTarget.style.borderColor='rgba(255,255,255,.07)'; e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='none'; }}
            >
              <div style={{ display:'flex',gap:3,marginBottom:12 }}>{[1,2,3,4,5].map(s=><span key={s} style={{ fontSize:14 }}>&#11088;</span>)}</div>
              <p style={{ fontSize:13,color:'#aaaac8',lineHeight:1.7,marginBottom:18,fontStyle:'italic' }}>{r.txt}</p>
              <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                <div style={{ width:36,height:36,borderRadius:'50%',background:r.g,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,color:'#fff',flexShrink:0 }}>{r.av}</div>
                <div>
                  <div style={{ fontSize:14,fontWeight:600,color:'#f0f0ff' }}>{r.name}</div>
                  <div style={{ fontSize:11,color:'#44445a',fontFamily:"'IBM Plex Mono',monospace",marginTop:2 }}>{r.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .rs-cr-row{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:stretch}
        .rs-rev-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
        @media(max-width:1024px){.rs-cr-row{grid-template-columns:1fr;gap:16px}.rs-rev-grid{grid-template-columns:repeat(2,1fr);gap:12px}}
        @media(max-width:560px){.rs-rev-grid{grid-template-columns:1fr;gap:12px}.rs-fi-row{grid-template-columns:1fr!important}}
        @media(max-width:768px){#community{padding:56px 0!important}}
        @media(max-width:480px){#community{padding:48px 0!important}}
      `}</style>
    </section>
    </>
  );
}