import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import './overrides.css'
import './theme.css'
import './layout.css'
import './courses.css'
import './insights.css'
import './fx.css'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
