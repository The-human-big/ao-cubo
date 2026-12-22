import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

if (!url || !key) {
  console.error('Faltam VITE_SUPABASE_URL e/ou VITE_SUPABASE_KEY no arquivo .env')
}

/* "Lembrar de mim": por padrão a sessão fica no localStorage.
   Quando o revendedor desmarca a opção, gravamos a sessão no sessionStorage
   (some ao fechar a aba). A preferência fica no sessionStorage para valer só
   nesta aba — assim não afeta um login administrativo feito depois. */
const PREF_LEMBRAR = 'aocubo_lembrar'

const usarLocalStorage = () => {
  try { return sessionStorage.getItem(PREF_LEMBRAR) !== '0' } catch { return true }
}

const authStorage = {
  getItem(k) {
    try { return (usarLocalStorage() ? localStorage : sessionStorage).getItem(k) } catch { return null }
  },
  setItem(k, v) {
    try { (usarLocalStorage() ? localStorage : sessionStorage).setItem(k, v) } catch { /* storage bloqueado */ }
  },
  removeItem(k) {
    try {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    } catch { /* storage bloqueado */ }
  },
}

export function definirLembrar(lembrar) {
  try {
    if (lembrar) sessionStorage.removeItem(PREF_LEMBRAR)
    else sessionStorage.setItem(PREF_LEMBRAR, '0')
  } catch { /* storage bloqueado */ }
}

export function esquecerPreferenciaLembrar() {
  try { sessionStorage.removeItem(PREF_LEMBRAR) } catch { /* storage bloqueado */ }
}

export const supabase = createClient(url, key, {
  auth: {
    storage: authStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export const BUCKET = 'modelos-3d'

export const urlPublica = (path) =>
  path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null
