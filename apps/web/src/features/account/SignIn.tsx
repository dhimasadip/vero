import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../../app/AppProvider'

export function Auth({register=false}:{register?:boolean}){
  const {auth}=useSession()
  const {state}=useLocation()
  const [name,setName]=useState('')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  return <div className="page auth-page"><div className="panel content-card auth-card"><img src="/brand.svg" width="45" height="45" alt=""/>
    <h1>{register?'Create your Vero account':'Sign in to Vero'}</h1><p className="muted">{register?'Start your own private training log.':'Sign in to continue your training log.'}</p>
    <form className="form-stack" onSubmit={e=>{e.preventDefault();setBusy(true);setError('');void auth(register?'register':'login',{name,email,password}).catch(err=>setError(err.message)).finally(()=>setBusy(false))}}>
      {register&&<label>Name<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} maxLength={60} required/></label>}
      <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
      <label>Password<input type="password" autoComplete={register?'new-password':'current-password'} minLength={10} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} required/></label>
      {error&&<p className="danger-text" role="alert">{error}</p>}
      <button disabled={busy} className="button primary wide">{busy?'Working…':register?'Create account':'Sign in'} <ArrowRight size={17}/></button>
    </form>
    <div className="form-actions"><Link className="text-link" to={register?'/login':'/register'} state={state}>{register?'Sign in instead':'Create an account'}</Link>
      {!register&&<Link className="text-link" to="/forgot-password">Forgot password?</Link>}
    </div>
  </div></div>
}
