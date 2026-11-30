import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/space-grotesk/wght.css'
import './styles/style.css'
import { App } from './app/router'

createRoot(document.getElementById('root')!).render(<App/>)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js').catch(()=>{}))
}
