import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api/client'

export default function PasswordRecovery(){
  const [token]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('token')??'')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  return <div className="page auth-page"><div className="panel content-card auth-card">
    <img src="/brand.svg" alt="" width="45" height="45"/>
    <h1>{token?'Choose a new password':'Reset your password'}</h1>
    <p className="muted">{token?'Choose a password from 10 to 128 characters.':'Enter the email address on your Vero account.'}</p>
    <form className="form-stack" onSubmit={e=>{
      e.preventDefault();setError('');setBusy(true)
      void api(token?'/auth/password-reset/confirm':'/auth/password-reset',token?{token,password}:{email}).then(()=>{
        if(token){location.replace('/dashboard');return}
        setMessage('If an account uses this address, you’ll receive an email with a reset link.')
      },err=>setError(err.message)).finally(()=>setBusy(false))
    }}>
      {token?<label>New password<input type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label>:
       <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      {message&&<p role="status">{message}</p>}{error&&<p role="alert" className="warning-text">{error}</p>}
      <button className="button primary" disabled={busy}>{token?'Set new password':'Send reset link'} <ArrowRight size={17}/></button>
    </form>
    <Link className="text-link" to="/login">Back to sign in</Link>
  </div></div>
}
