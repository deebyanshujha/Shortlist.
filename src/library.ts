import { useEffect, useState } from 'react'

export type Company = {
  code: string
  name: string
  total: number
  levels: number[]
  logo: boolean
  internships?: boolean
  hasOA?: boolean
  campus?: boolean
  grad?: boolean
  dated?: number
  sources: string[]
}
export type Index = { companies: Company[]; total: number; sources: Record<string, string> }
export type Question = {
  uid: string
  title: string
  url: string
  id: string
  topics: string[]
  difficulty: string
  evidence?: (Edge & { employer: string })[]
  versions?: { url: string; title: string }[]
  origins?: string[]
  paid: boolean
}
export type Edge = {
  q: number
  scores: Record<string, number | null>
  employer?: string
  prior?: number
  practice?: string
  intern?: boolean
  oa?: boolean
  report?: string
  campus?: boolean
  grad?: boolean
  latest?: string
  reports?: {
    stage: string
    reported: string
    event?: string
    eventMonth?: string
    match: string
    url: string
    employer?: string
  }[]
  imports?: Record<string, Record<string, number | null>>
  count?: number
  sources: string[]
}
export type Personal = { saved: string[]; done: string[]; stars: string[]; recent: string[] }
export const empty: Personal = { saved: [], done: [], stars: [], recent: [] }
export const levels = ['Easy', 'Medium', 'Hard']
export const fmt = (n: number) => n.toLocaleString('en-US')
export const path = (c: Company) => '#/companies/' + c.code
export const norm = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
export function companyMatches(c: Company, term: string) {
  const input = norm(term)
  const aliases: Record<string, string> = {
    metaplatforms: 'meta',
    tata: 'tcs',
    jpmorganchase: 'jpmorgan',
    dshawn: 'deshaw',
    jpmorganindia: 'jpmorgan',
    larsentoubroinfotech: 'lti',
    hcltech: 'hcl',
    nationalpaymentscorporationofindia: 'npci',
    facebook: 'meta',
    fb: 'meta',
    jpmc: 'jpmorgan',
    walmart: 'walmartlabs',
    snapchat: 'snap',
    tataconsultancyservices: 'tcs',
    hrt: 'hudsonrivertrading',
    googleinc: 'google',
    booking: 'bookingcom',
  }
  return norm(c.name).includes(input) || c.code.includes(input) || aliases[input] === c.code
}
export const popular = (companies: Company[]) =>
  ['google', 'amazon', 'meta', 'microsoft', 'apple', 'uber', 'netflix', 'airbnb']
    .map((k) => companies.find((c) => c.code === k))
    .filter((c) => !!c)
export function useLocal<T>(name: string, initial: T) {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(name) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(name, JSON.stringify(v))
    } catch {
      document.dispatchEvent(new Event('storage-failed'))
    }
  }, [name, v])
  return [v, set] as const
}
const cache = new Map<string, Promise<unknown>>()
export function load<T>(key: string): Promise<T> {
  if (!cache.has(key))
    cache.set(
      key,
      fetch(import.meta.env.BASE_URL + 'data/' + key + '.json')
        .then((res) => {
          if (!res.ok) throw Error('Data unavailable')
          return res.json()
        })
        .catch((e) => {
          cache.delete(key)
          throw e
        }),
    )
  return cache.get(key) as Promise<T>
}
export const catalog = () => load<Question[]>('questions')
export const inverse = () => load<number[][]>('associations')
export const detail = (code: string) => load<Edge[]>('c/' + code)
export const toggle = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((i) => i !== id) : [id, ...ids]
export type Shared = {
  db: Index
  p: Personal
  flip: (k: keyof Personal, id: string) => void
  notify: (s: string) => void
}
export function download(data: string, name: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
export const difficultyClass = (s: string) => (levels.includes(s) ? s.toLowerCase() : 'muted')
export const sourceLabel = (s: string) =>
  (
    ({
      metadata: 'Problem catalog',
      snapshot: 'Company frequency lists · Keshav Jha',
      cross: 'crossDSA · platform catalog & Code360 tags',
      legacy: 'Archived company tags · Kaggle',

      experiences: 'Candidate reports · last published',
      campus: 'Earlier candidate references',
      ib: 'InterviewBit · Alex Prut',
      ib2: 'InterviewBit · S. Kantar',
      hr: 'HackerRank · FutureCode',
      kit: 'HackerRank · Interview preparation kit',
      companies: 'Company scores · Aman Anand',
      history: 'Company lists · Huan Xu',
      ids: 'Problem IDs',
    }) as Record<string, string>
  )[s] || s
