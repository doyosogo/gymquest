import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import PersistenceProvider from './components/PersistenceProvider.jsx'
import { createAppStore } from './persistence/appStore.js'

let storage
try {
  storage = window.localStorage
} catch {
  // The recovery screen can explain unavailable browser storage.
}
const store = createAppStore({ storage, locks: navigator.locks })


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <PersistenceProvider store={store} storage={storage}><App /></PersistenceProvider>
    </BrowserRouter>
  </React.StrictMode>,
)