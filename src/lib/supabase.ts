import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False when .env.local (or the hosting settings) lack the project address or the publishable key. */
export const supabaseConfigured = Boolean(url && key)

// Only the publishable key ever reaches the browser. What it may read is decided by the
// access rules in supabase/migrations, not by this code.
export const supabase = createClient<Database>(url || 'http://localhost', key || 'missing')
