import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { bootstrapTheme } from './utils/theme'

// Áp theme đã lưu TRƯỚC khi render để tránh nhấp nháy
bootstrapTheme();
// Ngôn ngữ đã lưu (mặc định 'en')
document.documentElement.lang = localStorage.getItem('lang') || 'en';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
