import Welcome from './Welcome'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Sun,Moon} from 'lucide-react'
import {Landmark,ArrowDownLeft,ArrowUpRight,Zap,KeyRound,Receipt,RefreshCw,LogOut,Nfc,Eye,EyeOff,ShieldCheck,ChevronRight} from 'lucide-react'
import Application from './Application'
import Admin from './Admin'
import {Setup,Secret,SetPin,PasswordSetup,Credentials,CardLogin} from './Credentials'

try {
 if(localStorage.getItem('harbor-theme')==='dark')document.documentElement.dataset.theme='dark'
} catch {}
const actions={
 deposit:['Deposit',ArrowDownLeft],withdraw:['Cash withdrawal',ArrowUpRight],
 fast:['Fast cash',Zap],statement:['Mini statement',Receipt],
 pin:['Change PIN',KeyRound],balance:['Balance enquiry',RefreshCw],
 password:['Change password',KeyRound]
}
const money=n=>'₹'+n.toLocaleString('en-IN')
function Card({account}){
 const [shown,reveal]=useState(false)
 return <article>
  <div><b>HARBOR</b><Nfc/></div><i/>
  <strong>{shown?account.card.match(/.{4}/g).join(' '):'••••  ••••  ••••  '+account.card.slice(-4)}</strong>
  <div><button onClick={()=>reveal(!shown)}>{shown?<EyeOff/>:<Eye/>}{shown?'Hide':'Show'} card number</button><em>DEBIT</em></div>
 </article>
}

function ThemeSwitch(){
 const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark')
 const label=dark?'Switch to light mode':'Switch to dark mode'
 function toggle(){
  const theme=dark?'light':'dark'
  document.documentElement.dataset.theme=theme
  setDark(!dark)
  try {localStorage.setItem('harbor-theme',theme)} catch {}
 }
 return <button className="theme" type="button" onClick={toggle} title={label} aria-label={label}>
  {dark?<Sun/>:<Moon/>}
 </button>
}

function App(){
 const [a,setAccount]=useState(null),[op,setOp]=useState('register'),[error,fail]=useState(''),[busy,wait]=useState(false),[msg,tell]=useState('')
 const [amount,choose]=useState('')
 const [loginName,setLoginName]=useState('')
 function go(next){setOp(next);fail('');tell('');choose('');window.scrollTo(0,0)}
 async function request(action,values){
   const response=await fetch('/api',{method:'POST',headers:{'X-Bank':'1'},body:new URLSearchParams({...values,op:action,token:a?.token||''})})
   if(!response.ok){
    const reason=await response.text()
    if(action==='register' && reason==='Session expired'){
     throw Error('This server is running an older version of Harbor Bank. Restart StartBank.cmd, then try registering again.')
    }
    throw Error(reason)
   }
   return response.json()
 }
 async function send(action,values={}){
  if(busy)return
  wait(true);fail('');tell('')
  try{
   let data=await request(action,values)
   if(action==='contact'){go('register');tell('Your message was sent to the admin inbox.');return}
   if(action==='register'){
    const username=data.username
    try{
     data=await request('login',{username,password:values.password})
    }catch{
     setLoginName(username)
     go('login')
     fail('Registration succeeded, but automatic login failed. Please log in to continue.')
     return
    }
   }
   if(data.registered){
    const username=data.username
    setLoginName(username)
    go('login');tell('Login set up. Use your new username and password.');return
   }
   setAccount(data.token?data:null)
   setLoginName('')
   go(!data.token?'login':action==='statement'?'statement':'home')
   if(action==='signup')tell('Your bank account is open.')
   if(action==='password')tell('Password updated.')
   if(action==='pin')tell('Transaction PIN updated.')
   if(action==='balance')tell('Balance refreshed.')
   if(values.amount)tell(money(Number(values.amount))+(action==='deposit'?' deposited.':' withdrawn.'))
  }catch(e){
   if(e.message==='Session expired'||action==='logout'){setAccount(null);go('login')}
   fail(e.message)
  }finally{wait(false)}
 }
 function submit(e){
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  if(fields.confirm && fields.confirm!==fields.next)return fail('PINs do not match')
  if(fields.repeat && fields.repeat!==fields.password)return fail('Passwords do not match')
  delete fields.repeat
  send(op,fields)
 }
 const warning=error&&<p role="alert">{error}</p>
 const status=msg&&<p role="status">{msg}</p>
 const back=<button disabled={busy} type="button" onClick={()=>go(a?'home':'login')}>← Back to {a?'dashboard':'sign in'}</button>
 if(!a && ['register','login','cardLogin','contact'].includes(op))return <Welcome {...{op,go,busy,submit,loginName,warning,status}} theme={<ThemeSwitch/>}/>
 return <>
 <header><b><Landmark/>Harbor Bank</b><div className="tools"><ThemeSwitch/>{a?<button disabled={busy} onClick={()=>send('logout')}><LogOut/> Sign out</button>:null}</div></header>
 {a?.needsAccount?op==='signup'?
 <Application email={a.email} send={send} error={error} clear={fail} cancel={()=>go('home')} busy={busy}/>:
 <section className="review onboarding">
  <small>LOGGED IN AS @{a.username}</small>
  <h2>Open your first bank account</h2>
  <p>Your website registration is complete. Fill in your personal details, choose an account type and set a six-digit transaction PIN.</p>
  {warning}
  <button className="primary" disabled={busy} onClick={()=>go('signup')}><Landmark/>Open an account</button>
  <p>You can also sign out and apply the next time you log in.</p>
 </section>:
 op==='upgrade'?<section><h2>Set up your login</h2><p>For existing accounts with a four-digit PIN. You’ll only need your card number this once.</p>
 <form onSubmit={submit}><div className="fields"><label>Card number<input name="card" required inputMode="numeric" maxLength={19} placeholder="16-digit card number"/></label>
 <Secret name="pin" digits={4} label="Old PIN"/></div><Setup/>{warning}
 <button className="primary" disabled={busy}>Save login</button>{back}</form></section>:
 <section className="dashboard"> <div className="overview"><div><p>Welcome, {a.name} · @{a.username}</p><small>AVAILABLE BALANCE</small>
 <h1>{money(a.balance)}</h1><span>{a.type} account</span>{a.accountNumber&&<div className="account-number">Account number <b>{a.accountNumber}</b></div>}</div><Card key={op} account={a}/></div>
 {op==='home'?<>
 {a.needsPin&&<button className="primary" onClick={()=>go('pin')}>Set your six-digit transaction PIN</button>}
 <h2>Quick actions</h2>{status}{warning}
 <nav>{Object.entries(actions).map(([k,[label,Icon]])=><button key={k} disabled={busy} onClick={()=>['balance','statement'].includes(k)?send(k):go(a.needsPin&&['deposit','withdraw','fast','password'].includes(k)?'pin':k)}><Icon/>{a.needsPin&&k==='pin'?'Set PIN':label}<ChevronRight/></button>)}</nav>
 </>:
 op==='statement'?<>
 <h2>Mini statement</h2>
 {!a.history.length?<p>No transactions yet.</p>:a.history.map(([date,n,b,k],idx)=><div className="row" key={idx}><div>{actions[k][0]}<p>{new Date(date).toLocaleString('en-IN')}</p></div><div>{n>0?'+':'−'}{money(Math.abs(n))}<p>Balance {money(b)}</p></div></div>)}{back}</>:
 <form key={op} onSubmit={submit}>
 <h2>{op==='pin'&&a.needsPin?'Set transaction PIN':actions[op][0]}</h2>
 {op==='password'?<>
 <p>Confirm your card and six-digit PIN to choose a new password.</p>
 <div className="fields"><CardLogin card={a.card}/><PasswordSetup/></div></>:
 op==='pin'?<>
 <p>Confirm your login to set a new PIN. You don’t need your old PIN.</p>
 <div className="fields"><Credentials username={a.username}/><SetPin/></div></>:<>
 {op==='fast'?<fieldset><legend>Choose a withdrawal amount</legend><div className="presets">{[100,500,1000,2000,5000,10000].map(n=>
 <label key={n}><input type="radio" name="amount" required checked={amount===n} value={n} onChange={()=>choose(n)}/>{money(n)}</label>)}</div></fieldset>:<>
 {op==='withdraw'&&<p>Maximum withdrawal is ₹10,000.</p>}
 <label>Amount in rupees<input required name="amount" inputMode="numeric" pattern="[1-9][0-9]{0,8}" placeholder="₹ 0"/></label></>}
 <Secret name="pin" digits={6} label="Transaction PIN"/>
 <button type="button" disabled={busy} onClick={()=>go('pin')}>Forgot PIN?</button></>}
 {warning}<button disabled={busy} className="primary">{op==='password'?'Save new password':op==='pin'?'Save new PIN':op==='deposit'?'Confirm deposit':'Confirm withdrawal'}</button>{back}</form>}
 </section>}
 <footer><ShieldCheck/>Banking simulator · Use fictional details only {!a&&<a href="/admin">Admin sign in</a>}</footer></>
}
const adminPage=window.location.pathname==='/admin'
createRoot(document.getElementById('root')).render(adminPage?<Admin themeSwitch={<ThemeSwitch/>}/>:<App/>)
