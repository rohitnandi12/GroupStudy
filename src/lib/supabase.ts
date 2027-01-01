import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
const groupCreatorEmails = (import.meta.env.VITE_GROUP_CREATOR_EMAILS || '')
  .split(',')
  .map((email: string) => email.trim().toLowerCase())
  .filter(Boolean)

export const isSupabaseConfigured = Boolean(url && key)
export const supabase = isSupabaseConfigured ? createClient(url!, key!) : null
export const isGroupCreatorConfigured = (email?: string) => Boolean(email && groupCreatorEmails.includes(email.trim().toLowerCase()))

export type Subject = 'DSA' | 'System Design' | 'AI Engineering'
export type Log = {
  id: string | number
  name: string
  subject: Subject
  text: string
  day: string
  own?: boolean
  userId: string
  studyDate: string
  createdAt: string
}

export function localDateInTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

