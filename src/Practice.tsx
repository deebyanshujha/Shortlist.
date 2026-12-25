import { useRef } from 'react'
import { ExternalLink, Info, X } from 'lucide-react'
import { sourceLabel, type Edge, type Question, type Index } from './library'

export function platform(url: string) {
  const domain = url.split('/')[2]?.replace(/^www\./, '') || ''
  return (
    (
      {
        'leetcode.com': 'LeetCode',
        'geeksforgeeks.org': 'GeeksforGeeks',
        'naukri.com': 'Code360',
        'hackerrank.com': 'HackerRank',
        'interviewbit.com': 'InterviewBit',
        'takeuforward.org': 'TUF+',
        'takeuforward.com': 'TUF+',
      } as Record<string, string>
    )[domain] || domain
  )
}
export function links(q: Question) {
  return [q, ...(q.versions || [])]
}
export function chooseLink(q: Question, host: string, edge?: Edge) {
  const versions = links(q)
  return versions.find((v) => (host ? platform(v.url) === host : v.url === edge?.practice))?.url || q.url
}
export const evidenceNames = [
  'Candidate report',
  'Internship',
  'Campus placement',
  'New grad',
  'Online assessment',
  'Company lists',
  'Code360 tags',
]
export function matchesEvidence(edge: Edge, kind: string) {
  const mentions = edge.reports ?? []
  if (kind === 'Internship') return !!edge.intern
  if (kind === 'Online assessment') return edge.oa
  if (kind === 'Campus placement') return edge.campus
  if (kind === 'New grad') return edge.grad
  if (kind === 'Candidate report') return mentions.length > 0
  if (kind === 'Company lists')
    return edge.sources.some((s) => ['companies', 'legacy', 'history', 'snapshot'].includes(s))
  if (kind === 'Code360 tags') return edge.sources.includes('cross')
  return true
}

export function relevance(edge: Edge | undefined) {
  // A tier is a tie-break order, never a score to show or average.
  if (!edge) return 0
  const reports = edge.reports ?? []
  if (reports.some((r) => r.match === 'named')) return 9
  if (reports.length) return 8
  if (edge.sources.includes('snapshot')) {
    if ('30' in edge.scores) return 7
    if ('3m' in edge.scores) return 6
    if ('6m' in edge.scores) return 5
    return 4
  }
  if (edge.sources.includes('companies')) return 3
  if (
    edge.sources.includes('cross') ||
    edge.sources.includes('campus') ||
    Object.keys(edge.imports || {}).length
  )
    return 2
  return 1
}

export function scoreScale(name: string, dates: Index['sources']) {
  if (name === 'snapshot') return 'Keshav Jha · ' + dates.snapshot
  if (name === 'companies') return 'Aman Anand · ' + dates.companies
  return name + ' · ' + dates[name]
}
export function scoreHint(source: string, dates: Index['sources'], window: string) {
  const note =
    source === 'snapshot'
      ? 'The list publishes Frequency % for each problem within a company and a reporting window. Shortlist removes the percent sign and displays that value unchanged.'
      : source === 'companies'
        ? 'This CSV lists up to 100 questions per company. Shortlist displays its original Frequency value. The reporting window is unspecified.'
        : 'This is the numeric frequency in your imported list. Its scale is defined by that file.'
  return (
    scoreScale(source, dates) +
    ' · ' +
    window +
    '. ' +
    note +
    ' Higher values rank higher in this list. The scale describes relative frequency. It cannot predict interview probability. A dash means no comparable score. Each source and window sorts separately.'
  )
}
export function Practice({ item, db, edge }: { item: Question; db: Index; edge?: Edge }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const versions = links(item)
  const reports = edge?.report
  const newest = edge?.reports?.[0]
  const stage = [
    newest?.stage || (edge?.intern ? 'Internship' : ''),
    newest && 'Posted ' + newest.reported,
    newest?.match === 'equivalent' ? 'Variant' : '',
  ].filter(Boolean)
  const sources = edge?.employer ? item.origins || [] : edge?.sources || item.origins || []
  const site = platform(item.url)
  const premium = !!(item.paid && item.id && site === 'LeetCode')
  return (
    <div className="practiceLine">
      <span>{site}</span>
      {versions.length > 1 && (
        <span>
          +{versions.length - 1} {versions.length === 2 ? 'link' : 'links'}
        </span>
      )}
      {stage.map((t) => (
        <span className="stageTag" key={String(t)}>
          {t}
        </span>
      ))}
      <button
        type="button"
        className="evidence"
        aria-label={'Practice links and sources for ' + item.title}
        onClick={() => dialog.current?.showModal()}
      >
        <Info />
      </button>
      <dialog
        ref={dialog}
        aria-label="Practice links and sources"
        onClick={(e) => {
          if (e.currentTarget === e.target) dialog.current?.close()
        }}
      >
        <div className="practiceDialog" tabIndex={-1}>
          <div className="sectionTitle">
            <h2>{item.title}</h2>
            <button
              className="icon"
              aria-label="Close question details"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {versions.map((v) => (
            <a className="venue" key={v.url} href={v.url} target="_blank" rel="noopener noreferrer">
              <span>
                <b>
                  {platform(v.url)} {premium && v.url === item.url && ' · Premium'}
                </b>
                <small>{v.title}</small>
              </span>
              <ExternalLink size={16} />
            </a>
          ))}
          {edge?.reports?.map((r) => (
            <a key={r.url} className="reportLink" href={r.url} target="_blank" rel="noopener noreferrer">
              <strong>
                {r.employer} {r.stage} ·{' '}
                {r.match === 'equivalent' ? 'Reported variant' : 'Named problem'}
              </strong>
              <span>
                Posted {r.reported} ·{' '}
                {r.event || r.eventMonth
                  ? 'Interview ' + (r.event || r.eventMonth)
                  : 'Interview date unspecified'}{' '}
                <ExternalLink size={14} />
              </span>
            </a>
          ))}
          {sources.length > 0 && (
            <>
              <h3>{edge && !edge.employer ? 'Company evidence' : 'Catalog sources'}</h3>
              {sources.map((s) => (
                <div key={s} className="between">
                  <span>{sourceLabel(s)}</span>
                  <small>
                    {s === 'campus' && reports?.endsWith('2021')
                      ? '2021-09-23'
                      : s === 'experiences'
                        ? edge?.latest
                        : db.sources[s]}
                  </small>
                </div>
              ))}
            </>
          )}
          {reports && (
            <a
              className="link mt-3"
              target="_blank"
              rel="noopener noreferrer"
              href={'https://www.geeksforgeeks.org/interview-experiences/' + reports + '/'}
            >
              Read the campus report <ExternalLink />
            </a>
          )}

          {edge?.sources.includes('cross') && (
            <p>The company tag comes from Code360. The association refers to the Code360 exercise.</p>
          )}

          <p>
            Company tags and interview reports are community observations. Dataset dates describe the
            source release.
          </p>
        </div>
      </dialog>
    </div>
  )
}
export function ScoreHelp({ copy }: { copy: string }) {
  return (
    <details className="explain" data-info={copy}>
      <summary aria-label="About Frequency Score">
        <Info />
      </summary>
      <div role="tooltip">{copy}</div>
    </details>
  )
}
