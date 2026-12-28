import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Moon, Sun } from 'lucide-react'
import '@fontsource-variable/vazirmatn'
import './styles.css'
import Landing from './Landing'
import Dashboard from './Dashboard'

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('pk-theme') === 'light' ? 'light' : 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#ffffff' : '#09090b'
    localStorage.setItem('pk-theme', theme)
  }, [theme])
  const dark = theme === 'dark'
  const toggle = <button className="circle" aria-label={dark ? 'حالت روشن' : 'حالت تیره'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
    {dark ? <Sun/> : <Moon/>}
  </button>
  const brand = <a className="brand" href="/" aria-label="صفحهٔ اصلی PoolomKoo">
    <svg viewBox="0 0 42 42" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true">
      <path d="M6 38V17a15 15 0 1 1 15 15h-5V17a5 5 0 1 1 5 5M32 28l8 10"/>
    </svg>پولم‌کو</a>
  const Page = location.pathname.startsWith('/app') ? Dashboard : Landing
  return <Page toggle={toggle} brand={brand}/>
}

createRoot(document.querySelector('#app')).render(<App/>)
