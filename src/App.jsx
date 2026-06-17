import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, getDocs, query, limit } from 'firebase/firestore';
import { db } from './firebase.js';
import { RM, uid, formatMonth, daysBetween, calcStatutory, employerCost } from './calc.js';

const SYNC = ['companies','employees','leaves','payslips','operations','production'];
const PALETTE = ['#1971c2','#e8590c','#2f9e44','#9c36b5','#c2255c','#1098ad','#e67700','#5c5f66'];
const load = k => { try { return JSON.parse(localStorage.getItem('hrr_'+k)) || []; } catch { return []; } };
const nowMonth = () => new Date().toISOString().slice(0,7);
const today = () => new Date().toISOString().slice(0,10);

export default function App(){
  const [companies,setCompanies]=useState(()=>load('companies'));
  const [employees,setEmployees]=useState(()=>load('employees'));
  const [leaves,setLeaves]=useState(()=>load('leaves'));
  const [payslips,setPayslips]=useState(()=>load('payslips'));
  const [operations,setOperations]=useState(()=>load('operations'));
  const [production,setProduction]=useState(()=>load('production'));
  const [draft,setDraft]=useState(()=>load('draft'));
  const [filter,setFilter]=useState('all');
  const [entered,setEntered]=useState(false);
  const [page,setPage]=useState('dashboard');
  const [dbStatus,setDbStatus]=useState('Menyambung…');

  const setters={companies:setCompanies,employees:setEmployees,leaves:setLeaves,payslips:setPayslips,operations:setOperations,production:setProduction};
  const dataArr={companies,employees,leaves,payslips,operations,production};

  useEffect(()=>{
    let alive=true;
    (async()=>{
      try{
        let cloudHasData=false;
        for(const c of SYNC){ const s=await getDocs(query(collection(db,c),limit(1))); if(!s.empty){cloudHasData=true;break;} }
        if(!cloudHasData){
          const local={companies:load('companies'),employees:load('employees'),leaves:load('leaves'),payslips:load('payslips'),operations:load('operations'),production:load('production')};
          if(SYNC.some(c=>local[c].length)){ for(const c of SYNC){ for(const r of local[c]){ await setDoc(doc(db,c,r.id),r); } } }
        }
      }catch(e){ console.warn('migrate',e); }
    })();
    const unsubs=SYNC.map(c=>onSnapshot(collection(db,c),snap=>{
      if(!alive) return;
      const arr=[]; snap.forEach(d=>arr.push(d.data()));
      setters[c](arr);
      try{ localStorage.setItem('hrr_'+c,JSON.stringify(arr)); }catch{}
      setDbStatus('☁️ Disambung ke Firebase');
    }, e=>{ console.warn('listen',c,e); setDbStatus('⚠️ Masalah sambungan'); }));
    return ()=>{ alive=false; unsubs.forEach(u=>u()); };
  },[]);

  useEffect(()=>{ try{ localStorage.setItem('hrr_draft',JSON.stringify(draft)); }catch{} },[draft]);

  // ---- Firestore CRUD ----
  const saveDoc=(coll,obj)=>setDoc(doc(db,coll,obj.id),obj).catch(e=>{console.warn(e);alert('Gagal simpan: '+e.message);});
  const removeDoc=(coll,id)=>deleteDoc(doc(db,coll,id)).catch(e=>console.warn(e));

  // ---- Helpers ----
  const coName=id=>(companies.find(c=>c.id===id)||{}).name||'—';
  const coColor=id=>{ const i=companies.findIndex(c=>c.id===id); return PALETTE[((i%PALETTE.length)+PALETTE.length)%PALETTE.length]||'#5c5f66'; };
  const CoBadge=({id})=> <span className="co-badge" style={{background:coColor(id)}}>{coName(id)}</span>;
  const leaveTaken=(empId,type)=>leaves.filter(l=>l.empId===empId&&l.type===type).reduce((s,l)=>s+daysBetween(l.start,l.end),0);
  const pieceTotal=(empId,month)=>production.filter(p=>p.empId===empId&&p.date.slice(0,7)===month).reduce((s,p)=>s+p.amount,0);
  const attendanceDays=(empId,month)=>new Set(production.filter(p=>p.empId===empId&&p.date.slice(0,7)===month).map(p=>p.date)).size;
  const pieceBreakdown=(empId,month)=>{ const m={}; production.filter(p=>p.empId===empId&&p.date.slice(0,7)===month).forEach(p=>{ m[p.opName]=m[p.opName]||{opName:p.opName,qty:0,amount:0}; m[p.opName].qty+=p.qty; m[p.opName].amount+=p.amount; }); return Object.values(m); };
  const fScope=()=>filter==='all'?payslips:payslips.filter(p=>p.companyId===filter);
  const recentMonths=n=>{ const set=[...new Set(payslips.map(p=>p.month))].sort().reverse(); return set.slice(0,n).reverse(); };

  // ================= SELECTOR =================
  const [newCo,setNewCo]=useState('');
  const enterApp=f=>{ setFilter(f); setEntered(true); setPage('dashboard'); };
  const addCompanyQuick=()=>{ const name=newCo.trim(); if(!name){alert('Sila masukkan nama syarikat.');return;} saveDoc('companies',{id:uid(),name,reg:'',addr:''}); setNewCo(''); };
  const delCompany=id=>{ const c=companies.find(x=>x.id===id); const n=payslips.filter(p=>p.companyId===id).length; if(!confirm('Padam syarikat "'+(c?c.name:'')+'"?'+(n?(' '+n+' slip akan dipadam.'):'')))return; payslips.filter(p=>p.companyId===id).forEach(p=>removeDoc('payslips',p.id)); removeDoc('companies',id); if(filter===id)setFilter('all'); };

  if(!entered){
    return (
      <div className="selector">
        <div className="sel-card">
          <h1>Sistem HR & Gaji</h1>
          <div className="sub">Pilih paparan untuk mula. Pekerja dikongsi semua syarikat — anda pilih syarikat pembayar masa jana gaji.</div>
          <div style={{fontSize:12,color:'var(--muted)',marginBottom:14}}>{dbStatus}</div>
          <div className="co-list">
            <div className="co-item all" onClick={()=>enterApp('all')}>
              <div className="co-logo" style={{background:'var(--primary)'}}>▦</div>
              <div className="co-info"><div className="n">Semua Syarikat</div><div className="m">Papan pemuka gabungan & sejarah penuh</div></div>
            </div>
            {companies.map(c=>(
              <div className="co-item" key={c.id} onClick={()=>enterApp(c.id)}>
                <div className="co-logo" style={{background:coColor(c.id)}}>{(c.name||'?').trim().charAt(0).toUpperCase()}</div>
                <div className="co-info"><div className="n">{c.name}</div><div className="m">{c.reg?('No. '+c.reg):'Klik untuk masuk'}</div></div>
                <button className="co-del" title="Padam" onClick={e=>{e.stopPropagation();delCompany(c.id);}}>🗑️</button>
              </div>
            ))}
          </div>
          <div className="sel-add">
            <input value={newCo} onChange={e=>setNewCo(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addCompanyQuick()} placeholder="Nama syarikat baharu…"/>
            <button className="btn" onClick={addCompanyQuick}>+ Tambah Syarikat</button>
          </div>
        </div>
      </div>
    );
  }

  const NAV=[['dashboard','▦','Papan Pemuka'],['employees','👥','Pekerja (Kongsi)'],['payroll','💵','Pengiraan Gaji'],['production','🏭','Pengeluaran (Ketul)'],['history','📒','Sejarah Bayaran'],['cost','📊','Ringkasan Kos'],['contrib','📑','Ringkasan Caruman'],['leave','🏖️','Cuti'],['payslip','🧾','Slip Gaji'],['companies','🏢','Syarikat']];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Sistem HR & Gaji<small>{filter==='all'?'Semua Syarikat':coName(filter)}</small></div>
        <div className="ctx">
          <label>Paparan Syarikat</label>
          <select value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">▦ Semua Syarikat</option>
            {companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className="switch-co" onClick={()=>setEntered(false)}>⇄ Skrin Pilihan</button>
        </div>
        <nav className="nav">
          {NAV.map(([p,ico,lbl])=>(
            <button key={p} className={page===p?'active':''} onClick={()=>setPage(p)}><span className="ico">{ico}</span><span>{lbl}</span></button>
          ))}
        </nav>
        <div className="sidebar-foot">Kadar KWSP/SOCSO/EIS 2026<br/>{dbStatus}</div>
      </aside>
      <main className="main">
        {page==='dashboard' && <Dashboard {...{companies,employees,payslips,filter,fScope,CoBadge,leaveTaken,coName}}/>}
        {page==='employees' && <Employees {...{employees,saveDoc,removeDoc}}/>}
        {page==='payroll' && <Payroll {...{employees,companies,filter,production,payslips,saveDoc,pieceTotal,attendanceDays,pieceBreakdown,coName,setPage}}/>}
        {page==='production' && <Production {...{employees,operations,production,draft,setDraft,saveDoc,removeDoc}}/>}
        {page==='history' && <History {...{payslips,employees,recentMonths,CoBadge}}/>}
        {page==='cost' && <Cost {...{payslips,companies,recentMonths}}/>}
        {page==='contrib' && <Contrib {...{payslips,companies,filter,CoBadge}}/>}
        {page==='leave' && <Leave {...{employees,leaves,saveDoc,removeDoc,leaveTaken}}/>}
        {page==='payslip' && <Payslip {...{payslips,employees,companies,filter,fScope,CoBadge,removeDoc,coName,coColor}}/>}
        {page==='companies' && <Companies {...{companies,payslips,saveDoc,removeDoc,coColor}}/>}
      </main>
    </div>
  );
}

// ================= DASHBOARD =================
function Dashboard({companies,employees,payslips,filter,fScope,CoBadge,leaveTaken,coName}){
  const tm=nowMonth();
  const scope=fScope();
  const monthSlips=scope.filter(p=>p.month===tm);
  const monthCost=monthSlips.reduce((s,p)=>s+employerCost(p),0);
  return (<>
    <div className="page-title">Papan Pemuka</div>
    <div className="page-sub">{filter==='all'?'Ringkasan gabungan semua syarikat':'Paparan: '+coName(filter)}</div>
    <div className="stats">
      <div className="stat"><div className="v">{employees.length}</div><div className="l">Pekerja (kongsi)</div></div>
      <div className="stat"><div className="v">{companies.length}</div><div className="l">Syarikat</div></div>
      <div className="stat"><div className="v">{monthSlips.length}</div><div className="l">Slip Bulan Ini</div></div>
      <div className="stat"><div className="v">{RM(monthCost)}</div><div className="l">Kos Majikan Bulan Ini</div></div>
    </div>
    <div className="card"><h3><span>Bayaran Bulan Ini</span><span className="tag">{formatMonth(tm)}</span></h3>
      {monthSlips.length?(
        <table><thead><tr><th>Syarikat</th><th>Pekerja</th><th className="num">Gaji Kasar</th><th className="num">Gaji Bersih</th><th className="num">Kos Majikan</th></tr></thead>
        <tbody>{monthSlips.map(p=><tr key={p.id}><td><CoBadge id={p.companyId}/></td><td><strong>{p.empName}</strong></td><td className="num">{RM(p.gross)}</td><td className="num">{RM(p.net)}</td><td className="num">{RM(employerCost(p))}</td></tr>)}</tbody></table>
      ):<div className="empty">Belum ada bayaran untuk {formatMonth(tm)}. Jana di "Pengiraan Gaji".</div>}
    </div>
    <div className="card"><h3>Pekerja (Direktori Kongsi)</h3>
      {employees.length?(
        <table><thead><tr><th>Nama</th><th>Jawatan</th><th className="num">Gaji Biasa</th><th className="num">Baki Cuti Tahunan</th></tr></thead>
        <tbody>{employees.slice(0,10).map(e=><tr key={e.id}><td><strong>{e.name}</strong></td><td>{e.position||'-'}</td><td className="num">{e.payType==='Kadar Ketul'?<span className="tag">ikut output</span>:RM(e.salary)}</td><td className="num">{e.annual-leaveTaken(e.id,'Cuti Tahunan')} hari</td></tr>)}</tbody></table>
      ):<div className="empty">Belum ada pekerja.</div>}
    </div>
  </>);
}

// ================= EMPLOYEES =================
const blankEmp=()=>({id:'',name:'',ic:'',position:'',dept:'',age:30,payType:'Tetap',salary:'',epfNo:'',socsoNo:'',join:'',annual:14,sick:14,status:'Aktif'});
function Employees({employees,saveDoc,removeDoc}){
  const [m,setM]=useState(null);
  const save=()=>{ if(!m.name){alert('Sila isi Nama.');return;} if(m.payType==='Tetap'&&!m.salary){alert('Sila isi Gaji Pokok.');return;}
    saveDoc('employees',{...m,id:m.id||uid(),age:+m.age||30,salary:+m.salary||0,annual:+m.annual||0,sick:+m.sick||0}); setM(null); };
  return (<>
    <div className="page-title">Pekerja (Direktori Kongsi)</div>
    <div className="page-sub">Satu senarai pekerja dikongsi semua syarikat. Baki cuti dikira satu per pekerja.</div>
    <div className="actions" style={{marginTop:0,marginBottom:18}}><button className="btn" onClick={()=>setM(blankEmp())}>+ Tambah Pekerja</button></div>
    <div className="card">
      {employees.length?(
        <table><thead><tr><th>Nama</th><th>Jawatan</th><th>Umur</th><th className="num">Gaji Biasa</th><th>Status</th><th></th></tr></thead>
        <tbody>{employees.map(e=>{ const piece=e.payType==='Kadar Ketul'; return (
          <tr key={e.id}>
            <td><strong>{e.name}</strong> <span className={'pill '+(piece?'blue':'gray')}>{piece?'Ketul':'Tetap'}</span><br/><span className="tag">{e.ic||'-'}</span></td>
            <td>{e.position||'-'}<br/><span className="tag">{e.dept||''}</span></td>
            <td>{e.age}</td><td className="num">{piece?<span className="tag">ikut output</span>:RM(e.salary)}</td>
            <td><span className={'pill '+(e.status==='Aktif'?'green':'orange')}>{e.status}</span></td>
            <td><div className="row-actions"><button className="icon-btn" onClick={()=>setM({...e})}>✏️</button><button className="icon-btn" onClick={()=>{if(confirm('Padam pekerja ini?'))removeDoc('employees',e.id);}}>🗑️</button></div></td>
          </tr>);})}</tbody></table>
      ):<div className="empty">Belum ada pekerja. Klik "+ Tambah Pekerja".</div>}
    </div>
    {m && <Modal title={m.id?'Edit Pekerja':'Tambah Pekerja'} onClose={()=>setM(null)} onSave={save}>
      <div className="grid">
        <Field label="Nama Penuh *"><input value={m.name} onChange={e=>setM({...m,name:e.target.value})}/></Field>
        <Field label="No. Kad Pengenalan"><input value={m.ic} onChange={e=>setM({...m,ic:e.target.value})}/></Field>
        <Field label="Jawatan"><input value={m.position} onChange={e=>setM({...m,position:e.target.value})}/></Field>
        <Field label="Jabatan"><input value={m.dept} onChange={e=>setM({...m,dept:e.target.value})}/></Field>
        <Field label="Umur"><input type="number" value={m.age} onChange={e=>setM({...m,age:e.target.value})}/></Field>
        <Field label="Jenis Bayaran"><select value={m.payType} onChange={e=>setM({...m,payType:e.target.value})}><option value="Tetap">Tetap (Management)</option><option value="Kadar Ketul">Kadar Ketul (Production)</option></select></Field>
        <Field label={m.payType==='Kadar Ketul'?'Gaji Rujukan (pilihan)':'Gaji Pokok Biasa (RM) *'}><input type="number" value={m.salary} onChange={e=>setM({...m,salary:e.target.value})}/></Field>
        <Field label="No. KWSP"><input value={m.epfNo} onChange={e=>setM({...m,epfNo:e.target.value})}/></Field>
        <Field label="No. SOCSO"><input value={m.socsoNo} onChange={e=>setM({...m,socsoNo:e.target.value})}/></Field>
        <Field label="Tarikh Mula Kerja"><input type="date" value={m.join} onChange={e=>setM({...m,join:e.target.value})}/></Field>
        <Field label="Kelayakan Cuti Tahunan (hari)"><input type="number" value={m.annual} onChange={e=>setM({...m,annual:e.target.value})}/></Field>
        <Field label="Kelayakan Cuti Sakit (hari)"><input type="number" value={m.sick} onChange={e=>setM({...m,sick:e.target.value})}/></Field>
        <Field label="Status"><select value={m.status} onChange={e=>setM({...m,status:e.target.value})}><option>Aktif</option><option>Tidak Aktif</option></select></Field>
      </div>
    </Modal>}
  </>);
}

// ================= PAYROLL =================
function Payroll({employees,companies,filter,production,payslips,saveDoc,pieceTotal,attendanceDays,pieceBreakdown,coName,setPage}){
  const [pay,setPay]=useState({empId:'',companyId:filter!=='all'?filter:(companies[0]?.id||''),month:nowMonth(),basic:0,allow:0,allowNon:0,ot:0,attRate:0,attDays:0,deduct:0,pcb:0});
  const emp=employees.find(e=>e.id===pay.empId);
  useEffect(()=>{
    if(!emp) return;
    if(emp.payType==='Kadar Ketul'){ setPay(p=>({...p,basic:+pieceTotal(emp.id,p.month).toFixed(2),attDays:attendanceDays(emp.id,p.month),attRate:p.attRate||20})); }
    else { setPay(p=>({...p,basic:emp.salary,attDays:0,attRate:0})); }
  },[pay.empId,pay.month,production,employees]);

  const att=+(pay.attRate*pay.attDays).toFixed(2);
  const epfWage=(+pay.basic||0)+(+pay.allow||0);
  const gross=(+pay.basic||0)+(+pay.allow||0)+(+pay.allowNon||0)+(+pay.ot||0)+att;
  const s=calcStatutory(epfWage,emp?emp.age:30);
  const totalDeduct=s.epfEe+s.socsoEe+s.eisEe+(+pay.pcb||0)+(+pay.deduct||0);
  const net=gross-totalDeduct;

  const save=()=>{ if(!emp){alert('Sila pilih pekerja.');return;} if(!pay.companyId){alert('Sila pilih syarikat pembayar.');return;}
    const dup=payslips.find(p=>p.empId===emp.id&&p.month===pay.month&&p.companyId===pay.companyId);
    if(dup&&!confirm('Slip untuk pekerja, syarikat & bulan ini sudah ada. Tambah lagi?'))return;
    saveDoc('payslips',{ id:uid(),companyId:pay.companyId,companyName:coName(pay.companyId),empId:emp.id,empName:emp.name,month:pay.month,
      basic:+pay.basic||0,allow:+pay.allow||0,allowNon:+pay.allowNon||0,ot:+pay.ot||0,att,attDays:pay.attDays,attRate:+pay.attRate||0,
      gross,net,epfEe:s.epfEe,epfEr:s.epfEr,socsoEe:s.socsoEe,socsoEr:s.socsoEr,eisEe:s.eisEe,eisEr:s.eisEr,
      pcb:+pay.pcb||0,deduct:+pay.deduct||0,epfEeRate:s.epfEeRate,epfErRate:s.epfErRate,createdAt:new Date().toISOString() });
    alert('Slip gaji disimpan di bawah '+coName(pay.companyId)+'!'); setPage('payslip');
  };
  const bd=emp&&emp.payType==='Kadar Ketul'?pieceBreakdown(emp.id,pay.month):[];
  const set=(k,v)=>setPay(p=>({...p,[k]:v}));
  return (<>
    <div className="page-title">Pengiraan Gaji</div>
    <div className="page-sub">Pilih pekerja & syarikat yang membayar. Potongan KWSP/SOCSO/EIS dikira automatik (kadar 2026).</div>
    <div className="card"><h3>Kalkulator Gaji</h3>
      <div className="grid">
        <Field label="Pekerja"><select value={pay.empId} onChange={e=>set('empId',e.target.value)}><option value="">— pilih —</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="🏢 Syarikat Yang Membayar *"><select value={pay.companyId} onChange={e=>set('companyId',e.target.value)}>{companies.length?companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>):<option value="">— tiada —</option>}</select></Field>
        <Field label="Bulan Gaji"><input type="month" value={pay.month} onChange={e=>set('month',e.target.value)}/></Field>
        <Field label={emp&&emp.payType==='Kadar Ketul'?'Pendapatan Ketul (auto)':'Gaji Pokok (RM)'}><input type="number" value={pay.basic} onChange={e=>set('basic',e.target.value)}/></Field>
        <Field label="Elaun (kena KWSP)"><input type="number" value={pay.allow} onChange={e=>set('allow',e.target.value)}/></Field>
        <Field label="Elaun Tak Kena KWSP"><input type="number" value={pay.allowNon} onChange={e=>set('allowNon',e.target.value)}/></Field>
        <Field label="Kerja Lebih Masa / OT (RM)"><input type="number" value={pay.ot} onChange={e=>set('ot',e.target.value)}/></Field>
        <Field label="Elaun Kehadiran / Hari (RM)"><input type="number" value={pay.attRate} onChange={e=>set('attRate',e.target.value)}/></Field>
        <Field label="Hari Hadir"><input type="number" value={pay.attDays} onChange={e=>set('attDays',e.target.value)}/></Field>
        <Field label="Potongan Lain (RM)"><input type="number" value={pay.deduct} onChange={e=>set('deduct',e.target.value)}/></Field>
        <Field label="PCB / Cukai (RM)"><input type="number" value={pay.pcb} onChange={e=>set('pcb',e.target.value)}/></Field>
      </div>
      {emp&&emp.payType==='Kadar Ketul' && <div className="hint" style={{background:'#eef7f4',borderColor:'#bfe3d6',color:'#16574a',marginTop:14}}>
        {bd.length?<><strong>Pengeluaran {formatMonth(pay.month)} — {emp.name}</strong><br/>{bd.map(b=>b.opName+': '+b.qty+' unit = '+RM(b.amount)).join('  ·  ')}<br/><strong>Jumlah ketul: {RM(pieceTotal(emp.id,pay.month))}</strong> — KWSP/SOCSO/EIS atas jumlah ini sahaja. Hari hadir: <strong>{pay.attDays} hari</strong>.</>:<>Tiada log pengeluaran untuk {emp.name} pada {formatMonth(pay.month)}.</>}
      </div>}
      <div className="calc-out">
        <div className="calc-box"><div className="cl">Gaji Kasar</div><div className="cv">{RM(gross)}</div></div>
        <div className="calc-box"><div className="cl">Jumlah Potongan</div><div className="cv" style={{color:'var(--danger)'}}>{RM(totalDeduct)}</div></div>
        <div className="calc-box" style={{gridColumn:'1/-1',background:'var(--primary)',color:'#fff'}}><div className="cl" style={{color:'#cfe5df'}}>Gaji Bersih (Take Home)</div><div className="cv">{RM(net)}</div></div>
      </div>
      <div className="actions"><button className="btn" onClick={save}>💾 Simpan & Jana Slip Gaji</button></div>
    </div>
    <div className="card"><h3>Pecahan Penuh</h3>
      {emp?(<table><tbody>
        <tr><th colSpan={2}>Pendapatan</th></tr>
        <tr><td>Gaji Pokok / Pendapatan Ketul</td><td className="num">{RM(pay.basic)}</td></tr>
        <tr><td>Elaun (kena KWSP)</td><td className="num">{RM(pay.allow)}</td></tr>
        <tr><td>Elaun (tak kena KWSP)</td><td className="num">{RM(pay.allowNon)}</td></tr>
        <tr><td>Kerja Lebih Masa (OT)</td><td className="num">{RM(pay.ot)}</td></tr>
        <tr><td>Elaun Kehadiran ({pay.attDays} hari × {RM(pay.attRate)})<br/><span className="tag">tidak masuk asas caruman</span></td><td className="num">{RM(att)}</td></tr>
        <tr style={{fontWeight:700}}><td>Jumlah Gaji Kasar</td><td className="num">{RM(gross)}</td></tr>
        <tr><td className="tag" colSpan={2}>Asas caruman (KWSP/SOCSO/EIS): {RM(epfWage)}</td></tr>
        <tr><th colSpan={2}>Potongan Pekerja</th></tr>
        <tr><td>KWSP/EPF ({s.epfEeRate*100}%)</td><td className="num">{RM(s.epfEe)}</td></tr>
        <tr><td>SOCSO</td><td className="num">{RM(s.socsoEe)}</td></tr>
        <tr><td>EIS</td><td className="num">{RM(s.eisEe)}</td></tr>
        <tr><td>PCB / Cukai</td><td className="num">{RM(pay.pcb)}</td></tr>
        <tr><td>Potongan Lain</td><td className="num">{RM(pay.deduct)}</td></tr>
        <tr style={{fontWeight:700,color:'var(--primary)'}}><td>Gaji Bersih</td><td className="num">{RM(net)}</td></tr>
        <tr><th colSpan={2}>Caruman Majikan</th></tr>
        <tr><td>KWSP/EPF ({s.epfErRate*100}%)</td><td className="num">{RM(s.epfEr)}</td></tr>
        <tr><td>SOCSO</td><td className="num">{RM(s.socsoEr)}</td></tr>
        <tr><td>EIS</td><td className="num">{RM(s.eisEr)}</td></tr>
        <tr style={{fontWeight:700}}><td>Jumlah Kos Majikan</td><td className="num">{RM(gross+s.epfEr+s.socsoEr+s.eisEr)}</td></tr>
      </tbody></table>):<div className="empty">Pilih pekerja untuk lihat pecahan.</div>}
    </div>
  </>);
}

// ================= PRODUCTION =================
function Production({employees,operations,production,draft,setDraft,saveDoc,removeDoc}){
  const [opM,setOpM]=useState(null);
  const [pf,setPf]=useState({empId:'',date:today(),opId:'',rate:0,qty:''});
  const [fEmp,setFEmp]=useState('all');
  const [fMonth,setFMonth]=useState(nowMonth());
  const saveOp=()=>{ if(!opM.name||opM.rate===''){alert('Sila isi nama & kadar.');return;} saveDoc('operations',{id:opM.id||uid(),name:opM.name.trim(),rate:+opM.rate}); setOpM(null); };
  const op=operations.find(o=>o.id===pf.opId);
  const rate=op?op.rate:(+pf.rate||0);
  const addDraft=()=>{ const e=employees.find(x=>x.id===pf.empId); if(!e){alert('Sila pilih pekerja.');return;} if(!pf.date){alert('Sila pilih tarikh.');return;} const qty=+pf.qty||0; if(qty<=0){alert('Sila masukkan kuantiti.');return;}
    setDraft([{id:uid(),empId:e.id,empName:e.name,date:pf.date,opName:op?op.name:'(manual)',rate,qty,amount:+(rate*qty).toFixed(2)},...draft]); setPf({...pf,qty:''}); };
  const confirmDraft=()=>{ if(!draft.length){alert('Tiada draf.');return;} if(!confirm('Sahkan '+draft.length+' rekod ke Log Pengeluaran?'))return; draft.slice().reverse().forEach(d=>saveDoc('production',d)); setDraft([]); };
  let list=production.slice(); if(fEmp!=='all')list=list.filter(p=>p.empId===fEmp); if(fMonth)list=list.filter(p=>p.date.slice(0,7)===fMonth); list.sort((a,b)=>new Date(b.date)-new Date(a.date));
  const sum={}; list.forEach(p=>{sum[p.empId]=sum[p.empId]||{name:p.empName,qty:0,amount:0};sum[p.empId].qty+=p.qty;sum[p.empId].amount+=p.amount;});
  return (<>
    <div className="page-title">Pengeluaran (Piece Rate)</div>
    <div className="page-sub">Tetapkan kadar operasi & rekod output harian. Jumlah bulanan mengisi gaji pekerja production automatik.</div>
    <div className="card"><h3><span>Kadar Operasi</span><button className="btn sm" onClick={()=>setOpM({id:'',name:'',rate:''})}>+ Tambah Operasi</button></h3>
      {operations.length?(<table><thead><tr><th>Operasi</th><th className="num">Kadar Seunit</th><th></th></tr></thead><tbody>{operations.map(o=><tr key={o.id}><td><strong>{o.name}</strong></td><td className="num">{RM(o.rate)}</td><td><div className="row-actions"><button className="icon-btn" onClick={()=>setOpM({...o})}>✏️</button><button className="icon-btn" onClick={()=>{if(confirm('Padam operasi?'))removeDoc('operations',o.id);}}>🗑️</button></div></td></tr>)}</tbody></table>):<div className="empty">Belum ada operasi.</div>}
    </div>
    <div className="card"><h3>Rekod Output Harian</h3>
      <div className="grid">
        <Field label="Pekerja"><select value={pf.empId} onChange={e=>setPf({...pf,empId:e.target.value})}><option value="">— pilih —</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Tarikh"><input type="date" value={pf.date} onChange={e=>setPf({...pf,date:e.target.value})}/></Field>
        <Field label="Operasi"><select value={pf.opId} onChange={e=>setPf({...pf,opId:e.target.value})}><option value="">— pilih —</option>{operations.map(o=><option key={o.id} value={o.id}>{o.name} ({RM(o.rate)})</option>)}</select></Field>
        <Field label="Kadar Seunit (RM)"><input type="number" value={op?op.rate:pf.rate} onChange={e=>setPf({...pf,rate:e.target.value})} disabled={!!op}/></Field>
        <Field label="Kuantiti (unit)"><input type="number" value={pf.qty} onChange={e=>setPf({...pf,qty:e.target.value})}/></Field>
        <Field label="Jumlah (RM)"><input value={RM(rate*(+pf.qty||0))} readOnly/></Field>
      </div>
      <div className="actions"><button className="btn" onClick={addDraft}>+ Tambah Rekod (ke Draf)</button></div>
    </div>
    {draft.length>0 && <div className="card" style={{border:'1px solid var(--warn)'}}>
      <h3><span>Belum Disahkan (Draf)</span><button className="btn sm" onClick={confirmDraft}>✓ Sahkan & Masukkan ke Log</button></h3>
      <div className="hint">Rekod ini belum masuk Log Pengeluaran. Semak dahulu, kemudian "Sahkan".</div>
      <table><thead><tr><th>Tarikh</th><th>Pekerja</th><th>Operasi</th><th className="num">Kadar</th><th className="num">Unit</th><th className="num">Jumlah</th><th></th></tr></thead>
      <tbody>{draft.map(d=><tr key={d.id}><td>{d.date}</td><td><strong>{d.empName}</strong></td><td>{d.opName}</td><td className="num">{RM(d.rate)}</td><td className="num">{d.qty}</td><td className="num">{RM(d.amount)}</td><td><button className="icon-btn" onClick={()=>setDraft(draft.filter(x=>x.id!==d.id))}>✕</button></td></tr>)}
      <tr style={{fontWeight:700,background:'#fff8e1'}}><td colSpan={5}>Jumlah Draf</td><td className="num">{RM(draft.reduce((s,d)=>s+d.amount,0))}</td><td></td></tr></tbody></table>
    </div>}
    <div className="card"><h3>Log Pengeluaran</h3>
      <div className="filter-bar">
        <Field label="Tapis Pekerja"><select value={fEmp} onChange={e=>setFEmp(e.target.value)}><option value="all">Semua Pekerja</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Tapis Bulan"><input type="month" value={fMonth} onChange={e=>setFMonth(e.target.value)}/></Field>
      </div>
      {Object.keys(sum).length>0 && <table style={{marginBottom:14}}><thead><tr><th>Pekerja</th><th className="num">Jumlah Unit</th><th className="num">Jumlah Pendapatan</th></tr></thead><tbody>{Object.values(sum).map((s,i)=><tr key={i}><td><strong>{s.name}</strong></td><td className="num">{s.qty} unit</td><td className="num"><strong>{RM(s.amount)}</strong></td></tr>)}</tbody></table>}
      {list.length?(<table><thead><tr><th>Tarikh</th><th>Pekerja</th><th>Operasi</th><th className="num">Kadar</th><th className="num">Unit</th><th className="num">Jumlah</th><th></th></tr></thead><tbody>{list.map(p=><tr key={p.id}><td>{p.date}</td><td><strong>{p.empName}</strong></td><td>{p.opName}</td><td className="num">{RM(p.rate)}</td><td className="num">{p.qty}</td><td className="num">{RM(p.amount)}</td><td><button className="icon-btn" onClick={()=>{if(confirm('Padam rekod?'))removeDoc('production',p.id);}}>🗑️</button></td></tr>)}</tbody></table>):<div className="empty">Tiada rekod untuk tapisan ini.</div>}
    </div>
    {opM && <Modal title={opM.id?'Edit Operasi':'Tambah Operasi'} onClose={()=>setOpM(null)} onSave={saveOp}>
      <div className="grid">
        <Field label="Nama Operasi *"><input value={opM.name} onChange={e=>setOpM({...opM,name:e.target.value})} placeholder="cth: Jahit lengan"/></Field>
        <Field label="Kadar Seunit (RM) *"><input type="number" value={opM.rate} onChange={e=>setOpM({...opM,rate:e.target.value})}/></Field>
      </div>
    </Modal>}
  </>);
}

// ================= HISTORY =================
function History({payslips,employees,recentMonths,CoBadge}){
  if(!payslips.length) return (<><div className="page-title">Sejarah Bayaran Merentas Syarikat</div><div className="card"><div className="empty">Belum ada bayaran direkod.</div></div></>);
  const months=recentMonths(12); const empIds=[...new Set(payslips.map(p=>p.empId))];
  return (<>
    <div className="page-title">Sejarah Bayaran Merentas Syarikat</div>
    <div className="page-sub">Setiap pekerja, bulan demi bulan — siapa yang membayar & berapa (gaji bersih).</div>
    <div className="card"><div className="matrix"><table><thead><tr><th>Pekerja</th>{months.map(m=><th key={m} className="num">{formatMonth(m)}</th>)}</tr></thead>
    <tbody>{empIds.map(eid=>{ const name=(employees.find(e=>e.id===eid)||{}).name||(payslips.find(p=>p.empId===eid)||{}).empName||'?'; return (
      <tr key={eid}><td><strong>{name}</strong></td>{months.map(m=>{ const ps=payslips.filter(p=>p.empId===eid&&p.month===m); return <td key={m} className="cell">{ps.length?ps.map(p=><div key={p.id}><CoBadge id={p.companyId}/><br/><span className="tag">{RM(p.net)}</span></div>):<span className="tag">—</span>}</td>; })}</tr>);})}</tbody></table></div></div>
  </>);
}

// ================= COST =================
function Cost({payslips,companies,recentMonths}){
  if(!payslips.length) return (<><div className="page-title">Ringkasan Kos Setiap Syarikat</div><div className="card"><div className="empty">Belum ada bayaran.</div></div></>);
  const months=recentMonths(12);
  return (<>
    <div className="page-title">Ringkasan Kos Setiap Syarikat</div>
    <div className="page-sub">Jumlah kos majikan (gaji kasar + caruman majikan) ikut bulan & syarikat.</div>
    <div className="card"><div className="matrix"><table><thead><tr><th>Bulan</th>{companies.map(c=><th key={c.id} className="num">{c.name}</th>)}<th className="num">Jumlah</th></tr></thead>
    <tbody>{months.map(m=>{ let rt=0; return (<tr key={m}><td><strong>{formatMonth(m)}</strong></td>{companies.map(c=>{ const v=payslips.filter(p=>p.month===m&&p.companyId===c.id).reduce((s,p)=>s+employerCost(p),0); rt+=v; return <td key={c.id} className="num">{v?RM(v):<span className="tag">—</span>}</td>; })}<td className="num"><strong>{RM(rt)}</strong></td></tr>);})}
    <tr style={{fontWeight:700,background:'#f0f7f5'}}><td>JUMLAH</td>{companies.map(c=>{ const s=payslips.filter(p=>p.companyId===c.id).reduce((a,p)=>a+employerCost(p),0); return <td key={c.id} className="num">{RM(s)}</td>; })}<td className="num">{RM(payslips.reduce((a,p)=>a+employerCost(p),0))}</td></tr></tbody></table></div>
    <div className="tag" style={{marginTop:10}}>Kos majikan = gaji kasar + caruman KWSP/SOCSO/EIS majikan.</div></div>
  </>);
}

// ================= CONTRIB =================
function Contrib({payslips,companies,filter,CoBadge}){
  const [month,setMonth]=useState(nowMonth());
  const cos=filter==='all'?companies:companies.filter(c=>c.id===filter);
  return (<>
    <div className="page-title">Ringkasan Caruman</div>
    <div className="page-sub">Jumlah KWSP, SOCSO & EIS yang perlu dibayar setiap syarikat untuk bulan dipilih.</div>
    <div className="filter-bar no-print"><Field label="Bulan Caruman"><input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></Field><button className="btn" style={{alignSelf:'flex-end'}} onClick={()=>window.print()}>🖨️ Cetak / PDF</button></div>
    {cos.map(c=>{ const slips=payslips.filter(p=>p.companyId===c.id&&p.month===month); const sum=f=>slips.reduce((s,p)=>s+(+p[f]||0),0);
      const epfEe=sum('epfEe'),epfEr=sum('epfEr'),socsoEe=sum('socsoEe'),socsoEr=sum('socsoEr'),eisEe=sum('eisEe'),eisEr=sum('eisEr');
      const kwsp=epfEe+epfEr,socso=socsoEe+socsoEr,eis=eisEe+eisEr;
      return (<div className="card" key={c.id}><h3><span><CoBadge id={c.id}/> &nbsp; {formatMonth(month)}</span><span className="tag">{slips.length} pekerja</span></h3>
        {slips.length?(<>
          <table style={{marginBottom:18}}><thead><tr><th>Caruman</th><th className="num">Bahagian Pekerja</th><th className="num">Bahagian Majikan</th><th className="num">Jumlah Dibayar</th></tr></thead><tbody>
            <tr><td>KWSP / EPF</td><td className="num">{RM(epfEe)}</td><td className="num">{RM(epfEr)}</td><td className="num"><strong>{RM(kwsp)}</strong></td></tr>
            <tr><td>SOCSO / PERKESO</td><td className="num">{RM(socsoEe)}</td><td className="num">{RM(socsoEr)}</td><td className="num"><strong>{RM(socso)}</strong></td></tr>
            <tr><td>EIS / SIP</td><td className="num">{RM(eisEe)}</td><td className="num">{RM(eisEr)}</td><td className="num"><strong>{RM(eis)}</strong></td></tr>
            <tr style={{fontWeight:700,background:'#f0f7f5'}}><td>JUMLAH KESELURUHAN</td><td className="num">{RM(epfEe+socsoEe+eisEe)}</td><td className="num">{RM(epfEr+socsoEr+eisEr)}</td><td className="num">{RM(kwsp+socso+eis)}</td></tr>
          </tbody></table>
          <div style={{fontSize:13,color:'var(--muted)',marginBottom:8}}>Pecahan setiap pekerja</div>
          <table><thead><tr><th>Pekerja</th><th className="num">KWSP</th><th className="num">SOCSO</th><th className="num">EIS</th><th className="num">Jumlah</th></tr></thead><tbody>{slips.map(p=><tr key={p.id}><td>{p.empName}</td><td className="num">{RM(p.epfEe+p.epfEr)}</td><td className="num">{RM(p.socsoEe+p.socsoEr)}</td><td className="num">{RM(p.eisEe+p.eisEr)}</td><td className="num"><strong>{RM(p.epfEe+p.epfEr+p.socsoEe+p.socsoEr+p.eisEe+p.eisEr)}</strong></td></tr>)}</tbody></table>
        </>):<div className="empty">Tiada slip gaji untuk {formatMonth(month)}.</div>}
      </div>);
    })}
  </>);
}

// ================= LEAVE =================
function Leave({employees,leaves,saveDoc,removeDoc,leaveTaken}){
  const [m,setM]=useState(null);
  const save=()=>{ const e=employees.find(x=>x.id===m.empId); if(!e){alert('Sila pilih pekerja.');return;} if(!m.start||!m.end){alert('Sila isi tarikh.');return;} if(new Date(m.end)<new Date(m.start)){alert('Tarikh tamat tak boleh sebelum mula.');return;}
    saveDoc('leaves',{id:uid(),empId:e.id,empName:e.name,type:m.type,start:m.start,end:m.end,note:m.note||''}); setM(null); };
  return (<>
    <div className="page-title">Cuti & Baki Cuti</div>
    <div className="page-sub">Satu baki per pekerja, tak kira syarikat mana yang membayar.</div>
    <div className="actions" style={{marginTop:0,marginBottom:18}}><button className="btn" onClick={()=>setM({empId:'',type:'Cuti Tahunan',start:'',end:'',note:''})}>+ Rekod Cuti</button></div>
    <div className="card"><h3>Baki Cuti Pekerja</h3>
      {employees.length?(<table><thead><tr><th>Pekerja</th><th className="num">Kelayakan Tahunan</th><th className="num">Diambil</th><th className="num">Baki Tahunan</th><th className="num">Kelayakan Sakit</th><th className="num">Diambil</th><th className="num">Baki Sakit</th></tr></thead>
      <tbody>{employees.map(e=>{ const at=leaveTaken(e.id,'Cuti Tahunan'),st=leaveTaken(e.id,'Cuti Sakit'); return (<tr key={e.id}><td><strong>{e.name}</strong></td><td className="num">{e.annual}</td><td className="num">{at}</td><td className="num"><span className={'pill '+((e.annual-at)>0?'green':'orange')}>{e.annual-at} hari</span></td><td className="num">{e.sick}</td><td className="num">{st}</td><td className="num"><span className={'pill '+((e.sick-st)>0?'green':'orange')}>{e.sick-st} hari</span></td></tr>);})}</tbody></table>):<div className="empty">Belum ada pekerja.</div>}
    </div>
    <div className="card"><h3>Sejarah Cuti</h3>
      {leaves.length?(<table><thead><tr><th>Pekerja</th><th>Jenis</th><th>Tarikh</th><th className="num">Jumlah</th><th>Catatan</th><th></th></tr></thead>
      <tbody>{leaves.slice().sort((a,b)=>new Date(b.start)-new Date(a.start)).map(l=><tr key={l.id}><td><strong>{l.empName}</strong></td><td><span className="pill blue">{l.type}</span></td><td>{l.start} → {l.end}</td><td className="num">{daysBetween(l.start,l.end)} hari</td><td>{l.note||'-'}</td><td><button className="icon-btn" onClick={()=>{if(confirm('Padam rekod cuti?'))removeDoc('leaves',l.id);}}>🗑️</button></td></tr>)}</tbody></table>):<div className="empty">Belum ada rekod cuti.</div>}
    </div>
    {m && <Modal title="Rekod Cuti" onClose={()=>setM(null)} onSave={save}>
      <div className="grid">
        <Field label="Pekerja *"><select value={m.empId} onChange={e=>setM({...m,empId:e.target.value})}><option value="">— pilih —</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Jenis Cuti"><select value={m.type} onChange={e=>setM({...m,type:e.target.value})}><option>Cuti Tahunan</option><option>Cuti Sakit</option><option>Cuti Tanpa Gaji</option><option>Cuti Kecemasan</option></select></Field>
        <Field label="Tarikh Mula *"><input type="date" value={m.start} onChange={e=>setM({...m,start:e.target.value})}/></Field>
        <Field label="Tarikh Tamat *"><input type="date" value={m.end} onChange={e=>setM({...m,end:e.target.value})}/></Field>
        <Field label="Catatan" full><input value={m.note} onChange={e=>setM({...m,note:e.target.value})}/></Field>
      </div>
    </Modal>}
  </>);
}

// ================= PAYSLIP =================
function Payslip({payslips,employees,companies,filter,fScope,CoBadge,removeDoc,coName,coColor}){
  const [view,setView]=useState(null);
  const list=fScope().slice().sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
  const p=payslips.find(x=>x.id===view);
  const e=p?employees.find(x=>x.id===p.empId)||{}:{};
  const co=p?companies.find(c=>c.id===p.companyId)||{name:p.companyName,reg:'',addr:''}:{};
  const td=p?p.epfEe+p.socsoEe+p.eisEe+p.pcb+p.deduct:0;
  return (<>
    <div className="page-title">Slip Gaji</div>
    <div className="page-sub">Lihat & cetak slip gaji tersimpan. Tapis ikut syarikat melalui pemilih di sidebar.</div>
    <div className="card no-print"><h3>Slip Gaji Tersimpan</h3>
      {list.length?(<table><thead><tr><th>Pekerja</th><th>Syarikat Pembayar</th><th>Bulan</th><th className="num">Gaji Bersih</th><th></th></tr></thead>
      <tbody>{list.map(p=><tr key={p.id}><td><strong>{p.empName}</strong></td><td><CoBadge id={p.companyId}/></td><td>{formatMonth(p.month)}</td><td className="num">{RM(p.net)}</td><td><div className="row-actions"><button className="btn sm sec" onClick={()=>setView(p.id)}>Lihat</button><button className="icon-btn" onClick={()=>{if(confirm('Padam slip?')){removeDoc('payslips',p.id);if(view===p.id)setView(null);}}}>🗑️</button></div></td></tr>)}</tbody></table>):<div className="empty">Belum ada slip gaji.</div>}
    </div>
    {p && <>
      <div className="actions no-print" style={{justifyContent:'flex-end'}}><button className="btn" onClick={()=>window.print()}>🖨️ Cetak / Simpan PDF</button></div>
      <div className="slip">
        <div className="slip-head"><div className="co">{co.name}<small>{co.reg?('No. '+co.reg):''} {co.addr||''}</small></div><div className="mt"><strong>SLIP GAJI</strong><br/>{formatMonth(p.month)}</div></div>
        <div className="slip-emp"><div><span>Nama:</span> <strong>{p.empName}</strong></div><div><span>No. KP:</span> {e.ic||'-'}</div><div><span>Jawatan:</span> {e.position||'-'}</div><div><span>Jabatan:</span> {e.dept||'-'}</div><div><span>No. KWSP:</span> {e.epfNo||'-'}</div><div><span>No. SOCSO:</span> {e.socsoNo||'-'}</div></div>
        <div className="slip-cols">
          <div><h4>Pendapatan</h4>
            <div className="slip-line"><span>Gaji Pokok</span><span>{RM(p.basic)}</span></div>
            <div className="slip-line"><span>Elaun (KWSP)</span><span>{RM(p.allow)}</span></div>
            <div className="slip-line"><span>Elaun (lain)</span><span>{RM(p.allowNon)}</span></div>
            <div className="slip-line"><span>Lebih Masa</span><span>{RM(p.ot)}</span></div>
            <div className="slip-line"><span>Elaun Kehadiran{p.attDays?(' ('+p.attDays+' hari)'):''}</span><span>{RM(p.att||0)}</span></div>
            <div className="slip-total"><span>Jumlah</span><span>{RM(p.gross)}</span></div></div>
          <div><h4>Potongan</h4>
            <div className="slip-line"><span>KWSP ({p.epfEeRate*100}%)</span><span>{RM(p.epfEe)}</span></div>
            <div className="slip-line"><span>SOCSO</span><span>{RM(p.socsoEe)}</span></div>
            <div className="slip-line"><span>EIS</span><span>{RM(p.eisEe)}</span></div>
            <div className="slip-line"><span>PCB / Cukai</span><span>{RM(p.pcb)}</span></div>
            <div className="slip-line"><span>Lain-lain</span><span>{RM(p.deduct)}</span></div>
            <div className="slip-total"><span>Jumlah</span><span>{RM(td)}</span></div></div>
        </div>
        <div className="slip-net"><span>GAJI BERSIH</span><span>{RM(p.net)}</span></div>
        <div className="slip-foot">Dibayar oleh {co.name} • Dijana {new Date(p.createdAt).toLocaleDateString('ms-MY')}</div>
      </div>
    </>}
  </>);
}

// ================= COMPANIES =================
function Companies({companies,payslips,saveDoc,removeDoc,coColor}){
  const [m,setM]=useState(null);
  const save=()=>{ if(!m.name.trim()){alert('Sila isi nama syarikat.');return;} saveDoc('companies',{id:m.id||uid(),name:m.name.trim(),reg:m.reg||'',addr:m.addr||''}); setM(null); };
  const del=id=>{ const c=companies.find(x=>x.id===id); const n=payslips.filter(p=>p.companyId===id).length; if(!confirm('Padam "'+(c?c.name:'')+'"?'+(n?(' '+n+' slip akan dipadam.'):'')))return; payslips.filter(p=>p.companyId===id).forEach(p=>removeDoc('payslips',p.id)); removeDoc('companies',id); };
  return (<>
    <div className="page-title">Syarikat</div>
    <div className="page-sub">Urus syarikat & maklumat untuk slip gaji</div>
    <div className="actions" style={{marginTop:0,marginBottom:18}}><button className="btn" onClick={()=>setM({id:'',name:'',reg:'',addr:''})}>+ Tambah Syarikat</button></div>
    <div className="card">
      {companies.length?(<table><thead><tr><th>Syarikat</th><th>No. SSM</th><th>Alamat</th><th className="num">Slip</th><th></th></tr></thead>
      <tbody>{companies.map(c=><tr key={c.id}><td><span className="co-badge" style={{background:coColor(c.id)}}>{c.name}</span></td><td>{c.reg||'-'}</td><td>{c.addr||'-'}</td><td className="num">{payslips.filter(p=>p.companyId===c.id).length}</td><td><div className="row-actions"><button className="icon-btn" onClick={()=>setM({...c})}>✏️</button><button className="icon-btn" onClick={()=>del(c.id)}>🗑️</button></div></td></tr>)}</tbody></table>):<div className="empty">Belum ada syarikat.</div>}
    </div>
    <div className="card"><h3>Kadar Caruman 2026 (rujukan)</h3>
      <div className="hint">SOCSO & EIS sebenar ikut jadual lingkungan gaji PERKESO; app guna kaedah peratusan dengan siling RM6,000 sebagai anggaran rapat.</div>
      <table><thead><tr><th>Caruman</th><th>Majikan</th><th>Pekerja</th><th>Siling</th></tr></thead><tbody>
        <tr><td>KWSP (bawah 60)</td><td>13% (≤RM5k) / 12% (&gt;RM5k)</td><td>11%</td><td>—</td></tr>
        <tr><td>KWSP (60+)</td><td>6.5% / 6%</td><td>5.5%</td><td>—</td></tr>
        <tr><td>SOCSO (Kat 1)</td><td>1.75%</td><td>0.5%</td><td>RM6,000</td></tr>
        <tr><td>SOCSO (Kat 2, 60+)</td><td>1.25%</td><td>0%</td><td>RM6,000</td></tr>
        <tr><td>EIS (&lt;60)</td><td>0.2%</td><td>0.2%</td><td>RM6,000</td></tr>
      </tbody></table>
    </div>
    {m && <Modal title={m.id?'Edit Syarikat':'Tambah Syarikat'} onClose={()=>setM(null)} onSave={save}>
      <div className="grid">
        <Field label="Nama Syarikat *"><input value={m.name} onChange={e=>setM({...m,name:e.target.value})}/></Field>
        <Field label="No. Pendaftaran (SSM)"><input value={m.reg} onChange={e=>setM({...m,reg:e.target.value})}/></Field>
        <Field label="Alamat" full><input value={m.addr} onChange={e=>setM({...m,addr:e.target.value})}/></Field>
      </div>
    </Modal>}
  </>);
}

// ================= SHARED UI =================
function Field({label,children,full}){ return <div style={full?{gridColumn:'1/-1'}:undefined}><label>{label}</label>{children}</div>; }
function Modal({title,children,onClose,onSave}){
  return (<div className="modal-bg" onClick={e=>{if(e.target.classList.contains('modal-bg'))onClose();}}>
    <div className="modal"><button className="modal-close" onClick={onClose}>×</button><h2>{title}</h2>{children}
      <div className="actions"><button className="btn" onClick={onSave}>Simpan</button><button className="btn ghost" onClick={onClose}>Batal</button></div>
    </div></div>);
}
