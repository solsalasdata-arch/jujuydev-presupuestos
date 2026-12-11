import { createClient } from '@supabase/supabase-js'
import { appConfig } from './runtimeConfig'

export const supabase = appConfig.mode === 'supabase' ? createClient(appConfig.url, appConfig.key) : null

export const RECEIPTS_BUCKET = 'boletas'
