import { boot } from 'quasar/wrappers'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export default boot(({ app }) => {
  // Cela permet d'utiliser l'auto-complétion dans tes composants
  app.config.globalProperties.$supabase = supabase
})