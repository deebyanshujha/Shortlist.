import { useEffect, useMemo, useState, useDeferredValue } from 'react'
import {
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Shuffle,
  Search,
  Download,
  LockKeyhole,
  Copy,
  ExternalLink,
  X,
  Building2,
  Tags,
} from 'lucide-react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type ColumnDef,
} from '@tanstack/react-table'
import {
  catalog,
  detail,
  inverse,
  levels,
  path,
  fmt,
  toggle,
  useLocal,
  download,
  norm,
  sourceLabel,
  type Shared,
  type Company,
  type Question,
  type Edge,
} from './library'
import { Empty, Logo, Star } from './Companies'

import {
  relevance,
  Practice,
  ScoreHelp,
  platform,
  chooseLink,
  links,
  evidenceNames,
  scoreHint,
  matchesEvidence,
} from './Practice'
type Row = Question & { companies: Company[]; edge?: Edge; score?: number }
type Filters = {
  platform?: string
  kind?: string
  dataset?: string
  order?: string
  reported?: string
  query: string
  topics: string[]
  companies: string[]
  difficulty: string
  status: string
  window: string
  sorting: SortingState
}
const initial: Filters = {
  query: '',
  topics: [],
  companies: [],
  difficulty: '',
  status: '',
  window: '',
  sorting: [],
}
const windows: Record<string, string> = {
  '30': '30 days',
  '60': '60 days',
  '90': '90 days',
  '3m': '3 months',
  '6m': '6 months',
}
function shiftMonths(stamp: number, months: number) {
  const d = new Date(stamp)
  const target = d.getUTCMonth() - months
  const last = new Date(Date.UTC(d.getUTCFullYear(), target + 1, 0))
  return Date.UTC(d.getUTCFullYear(), target, Math.min(d.getUTCDate(), last.getUTCDate()))
}

function Multi({
  label,
  values,
  options,
  set,
}: {
  label: string
  values: string[]
  options: [string, string][]
  set: (v: string[]) => void
}) {
  const [open, show] = useState(false)
  const [term, search] = useState('')
  const matches = useMemo(() => {
    const input = norm(term)
    const token = input === 'facebook' ? 'meta' : input === 'jpmc' ? 'jpmorgan' : input
    return options
      .filter(([, title]) => norm(title).includes(token))
      .sort(
        (a, b) =>
          Number(values.includes(b[0])) - Number(values.includes(a[0])) ||
          Number(norm(b[1]) === token) - Number(norm(a[1]) === token) ||
          Number(norm(b[1]).startsWith(token)) - Number(norm(a[1]).startsWith(token)),
      )
  }, [options, term, values])
  return (
    <div
      className="multi"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') show(false)
      }}
    >
      <button
        className={'btn ' + (values.length ? 'active' : '')}
        aria-expanded={open}
        onClick={() => {
          show(!open)
          search('')
        }}
      >
        {label === 'Topics' ? <Tags /> : <Building2 />}
        {label}
        {values.length ? ' (' + values.length + ')' : ''}
        <ChevronDown />
      </button>
      {open && (
        <div className="options menu">
          <input
            autoFocus
            className="input"
            type="search"
            value={term}
            onChange={(e) => search(e.target.value)}
            placeholder={'Find ' + label.toLowerCase() + '...'}
          />
          {matches.slice(0, 80).map(([value, name]) => (
            <button
              key={value}
              aria-pressed={values.includes(value)}
              onClick={() => set(toggle(values, value))}
            >
              {name}
              {values.includes(value) && <Check />}
            </button>
          ))}
          {matches.length > 80 && <p className="muted">Type to narrow {fmt(matches.length)} matches.</p>}
          {!matches.length && <p>No matches</p>}
        </div>
      )}
    </div>
  )
}

function Picker({
  title,
  choices,
  value,
  set,
}: {
  title: string
  choices: string[]
  value: string
  set: (s: string) => void
}) {
  return (
    <label className={'btn ' + (value ? 'active' : '')}>
      <select aria-label={title} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{title}</option>
        {choices.map((v) => (
          <option key={v} value={v}>
            {windows[v] || v}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  )
}

function Associations({ list }: { list: Company[] }) {
  const [more, expand] = useState(false)
  if (!list.length) return <span className="muted">—</span>
  return (
    <div className="tags">
      {list.slice(0, more ? undefined : 2).map((c) => (
        <a href={path(c)} key={c.code}>
          {c.name}
        </a>
      ))}
      {list.length > 2 && (
        <button onClick={() => expand(!more)}>{more ? 'Less' : '+' + (list.length - 2)}</button>
      )}
    </div>
  )
}

const core = getCoreRowModel<Row>(),
  sortRows = getSortedRowModel<Row>(),
  paginate = getPaginationRowModel<Row>()
const csvCell = (value: string | number = '') => {
  const v = String(value)
  return '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
}
// Keep dates and role labels scoped to the company selection.
function describe(q: Question, companies: Company[], evidence: Edge[]): Row {
  if (!evidence.length) return { ...q, companies, edge: undefined }
  const reports = evidence
    .flatMap((e) =>
      (e.reports || []).map((note) => ({
        ...note,
        employer: companies.find((c) => c.code === e.employer)?.name,
      })),
    )
    .sort((a, b) => b.reported.localeCompare(a.reported))
  const edge = {
    ...evidence[0],
    sources: [...new Set(evidence.flatMap((e) => e.sources))],
    scores: {},
    reports,
    latest: reports[0]?.reported,
    intern: evidence.some((e) => e.intern),
    oa: evidence.some((e) => e.oa),
    grad: evidence.some((e) => e.grad),
    campus: evidence.some((e) => e.campus),
  }
  return { ...q, companies, edge }
}
function exportTable(rows: Row[], name: string, done: Set<string>, window: string, scoring: string) {
  const lines = [
    [
      'ID',
      'Title',
      'Difficulty',
      'Topics',
      'Companies',
      'URL',
      'Solved',
      'Frequency Score',
      'Window',
      'Score source',
      'Sources',
      'Last reported',
      'Report links',
    ],
    ...rows.map((r) => [
      r.id,
      r.title,
      r.difficulty,
      r.topics.join(' | '),
      r.companies.map((c) => c.name).join(' | '),
      r.url,
      done.has(r.uid) ? 'Yes' : 'No',
      r.score ?? '',
      windows[window] || '',
      r.score != null ? scoring : '',
      r.edge?.sources.join(' | ') || '',
      r.edge?.latest || '',
      r.edge?.reports?.map((r) => r.url).join(' | ') || '',
    ]),
  ]
  download(
    '\ufeff' + lines.map((line) => line.map(csvCell).join(',')).join('\r\n'),
    name + '.csv',
    'text/csv',
  )
}

type Props = { shared: Shared; current?: Company; saved: boolean }
export default function Explorer(props: Props) {
  const {
    current,
    shared: { db },
  } = props
  const [rows, fill] = useState<Row[]>()
  const [error, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let live = true
    async function collect() {
      const [qs, edges] = await Promise.all([catalog(), current ? detail(current.code) : inverse()])
      if (!live) return
      if (current) fill((edges as Edge[]).map((edge) => ({ ...qs[edge.q], edge, companies: [current] })))
      else
        fill(
          qs.map((q, i) => {
            const companies = (edges as number[][])[i].map((n) => db.companies[n])
            return describe(q, companies, q.evidence || [])
          }),
        )
    }
    collect().catch(() => {
      if (live) fail(true)
    })
    return () => {
      live = false
    }
  }, [current, attempt])
  if (error)
    return (
      <div className="empty">
        Couldn’t load questions.
        <button
          className="btn"
          onClick={() => {
            fail(false)
            retry(attempt + 1)
          }}
        >
          Retry
        </button>
      </div>
    )
  if (!rows)
    return (
      <div className="skeleton">
        <div />
        <div />
        <div />
      </div>
    )
  return <Table {...props} rows={rows} />
}

function Table({ shared, current, saved, rows: catalogRows }: Props & { rows: Row[] }) {
  const { p, db, flip, notify } = shared
  const params = new URLSearchParams(location.hash.split('?')[1])
  const [remember, set] = useLocal<Filters>(
    'filter:' + (current?.code || (saved ? 'saved' : 'all')),
    initial,
  )
  const [f, change] = useState<Filters>(() =>
    params.size
      ? { ...initial, query: params.get('q') || '', topics: params.getAll('topic') }
      : { ...initial, ...remember, sorting: remember.sorting?.filter((x) => x.id !== 'count') || [] },
  )
  const rows = useMemo(() => {
    if (current || !f.companies.length) return catalogRows
    const selected = new Set(f.companies)
    return catalogRows.map((row) =>
      row.evidence?.length
        ? describe(
            row,
            row.companies,
            row.evidence.filter((e) => selected.has(e.employer)),
          )
        : row,
    )
  }, [catalogRows, current, f.companies])
  const [page, go] = useState(0)
  const update = (patch: Partial<Filters>) => {
    go(0)
    change((prev) => ({ ...prev, ...patch }))
  }
  useEffect(() => {
    if (!params.size) set(f)
  }, [f])
  const done = useMemo(() => new Set(p.done), [p.done])
  const bookmarks = useMemo(() => new Set(p.saved), [p.saved])
  const available = useMemo(
    () => (saved ? rows.filter((q) => bookmarks.has(q.uid)) : rows),
    [rows, bookmarks, saved],
  )
  const topics = useMemo(() => Array.from(new Set(rows.flatMap((q) => q.topics))).sort(), [rows])
  const platforms = useMemo(
    () => Array.from(new Set(rows.flatMap((q) => links(q).map((v) => platform(v.url))))).sort(),
    [rows],
  )
  const host = platforms.includes(f.platform ?? '') ? f.platform! : ''
  const kinds = useMemo(
    () => evidenceNames.filter((label) => rows.some((q) => q.edge && matchesEvidence(q.edge, label))),
    [current, rows],
  )
  const kind = kinds.includes(f.kind ?? '') ? f.kind! : ''
  const editions = useMemo(
    () =>
      current
        ? current.sources.filter((s) =>
            rows.some((r) => {
              const edge = r.edge
              return s === 'snapshot'
                ? edge && Object.values(edge.scores).some((v) => v != null)
                : s === 'companies'
                  ? edge?.prior != null
                  : edge?.imports?.[s]
            }),
          )
        : [],
    [rows, current],
  )
  const preferred = editions.includes('snapshot') ? 'snapshot' : editions[0] || ''
  const edition = editions.includes(f.dataset || '') ? f.dataset! : preferred
  const getScores = (e?: Edge) =>
    edition === 'snapshot'
      ? e?.scores
      : edition === 'companies'
        ? e?.prior != null
          ? { '': e.prior }
          : undefined
        : e?.imports?.[edition]
  const today = new Date()
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const reportCutoffs = useMemo(
    () =>
      Object.entries({
        '30 days': day - 29 * 86400000,
        '60 days': day - 59 * 86400000,
        '90 days': day - 89 * 86400000,
        '6 months': shiftMonths(day, 6),
      })
        .map(([label, t]) => [label, new Date(t).toISOString().slice(0, 10)] as const)
        .filter(([, t]) => rows.some((q) => q.edge?.latest && q.edge.latest >= t)),
    [rows, day],
  )
  const cutoff = reportCutoffs.find(([key]) => key === f.reported)?.[1]
  const periods = useMemo(
    () => Object.keys(windows).filter((k) => rows.some((q) => k in (getScores(q.edge) ?? {}))),
    [rows, edition],
  )
  const period = periods.includes(f.window) ? f.window : ''
  const hint = scoreHint(edition, db.sources, windows[period] || 'Full list')
  const rowsById = useMemo(() => new Map(rows.map((q) => [q.uid, q])), [rows])
  const searchIndex = useMemo(() => {
    const out = new Map<string, string>()
    for (const q of rows) {
      const raw = [
        q.title,
        q.uid,
        q.difficulty,
        ...q.topics,
        ...q.companies.map((c) => c.name),
        ...links(q).flatMap((v) => [v.title, platform(v.url)]),
      ]
        .join(' ')
        .toLowerCase()
      out.set(q.uid, raw + ' ' + norm(q.title) + ' ' + q.companies.map((c) => c.code).join(' '))
    }
    return out
  }, [rows])
  const query = useDeferredValue(f.query)
  const latestPost = useMemo(
    () =>
      rows.reduce(
        (latest, q) => (q.edge?.latest && q.edge.latest > latest ? q.edge.latest : latest),
        '',
      ),
    [rows],
  )
  const datasetDate = current?.sources
    .filter((s) => s !== 'experiences' && s !== 'campus')
    .map((s) => db.sources[s])
    .filter((d) => d && d !== 'Undated')
    .sort()
    .at(-1)
  const auto = latestPost && f.order === 'Most recent' ? 'Most recent' : 'Recommended'
  const filtered = useMemo(() => {
    const terms = query
      .toLowerCase()
      .replace(/^facebook\b/, 'meta')
      .replace(/^jpmc\b/, 'jpmorgan')
      .replace(/^(?:gfg|geeks for geeks)\b/, 'geeksforgeeks')
      .replace(/^lc\s*(?=\d+$)/, '')
      .replace(/^#/, '')
      .trim()
      .split(/\s+/)
    const matches = available
      .filter((q) => {
        if (
          (cutoff && (!q.edge?.latest || q.edge.latest < cutoff)) ||
          (f.difficulty && q.difficulty !== f.difficulty) ||
          (period && !(period in (getScores(q.edge) ?? {}))) ||
          (host && !links(q).some((v) => platform(v.url) === host)) ||
          (kind && (!q.edge || !matchesEvidence(q.edge, kind)))
        )
          return false
        if (
          (f.status === 'Solved' && !done.has(q.uid)) ||
          (f.status === 'Unsolved' && done.has(q.uid)) ||
          (f.status === 'Saved' && !bookmarks.has(q.uid))
        )
          return false
        if (
          !f.topics.every((t) => q.topics.includes(t)) ||
          !f.companies.every((code) => q.companies.some((c) => c.code === code))
        )
          return false
        if (!terms[0]) return true
        if (/^(?:#|lc\s*)?[0-9]+$/i.test(query.trim())) return q.id === terms[0]
        const text = searchIndex.get(q.uid)!
        return terms.every((t) => text.includes(t))
      })
      .map((q) => ({
        ...q,
        url: chooseLink(q, host, q.edge),
        score: current ? (getScores(q.edge)?.[period] ?? undefined) : undefined,
      }))
    const needle = query.toLowerCase().trim()
    function titleRank(q: Row) {
      const title = q.title.toLowerCase()
      if (title === needle) return 3
      if (title.startsWith(needle)) return 2
      return Number(title.includes(needle))
    }
    // Keep true exact title queries above looser matches in the default view.
    return matches.sort((a, b) => {
      const byName = needle ? titleRank(b) - titleRank(a) : 0
      const latest = (b.edge?.latest || '').localeCompare(a.edge?.latest || '')
      if (auto === 'Most recent') return latest
      if (!current) return byName || latest
      const byScore =
        a.score === undefined
          ? Number(b.score !== undefined)
          : b.score === undefined
            ? -1
            : b.score - a.score
      return (
        byName ||
        relevance(b.edge) - relevance(a.edge) ||
        latest ||
        byScore ||
        a.title.localeCompare(b.title)
      )
    })
  }, [
    available,
    query,
    period,
    f.difficulty,
    f.status,
    f.topics,
    f.companies,
    done,
    bookmarks,
    host,
    kind,
    edition,
    searchIndex,
    auto,
    current,
    cutoff,
  ])
  const hasFreq = !!current && rows.some((q) => getScores(q.edge)?.[period] != null)
  const cols = useMemo<ColumnDef<Row>[]>(
    () => [
      {
        id: 'done',
        header: 'Solved',
        enableSorting: false,
        cell: ({ row: { original: r } }) => (
          <button
            className={'check ' + (done.has(r.uid) ? 'checked' : '')}
            aria-label={'Solved ' + r.title}
            aria-pressed={done.has(r.uid)}
            onClick={() => flip('done', r.uid)}
          >
            {done.has(r.uid) && <Check size={13} />}
          </button>
        ),
      },
      {
        id: 'title',
        header: 'Question',
        accessorKey: 'title',
        cell: ({ row: { original: r } }) => (
          <>
            <a className="titleLink" href={r.url} target="_blank" rel="noopener noreferrer">
              {r.id && platform(r.url) === 'LeetCode' && <span>{r.id}.</span>} {r.title}{' '}
              {r.paid && platform(r.url) === 'LeetCode' && (
                <LockKeyhole aria-label="Premium" size={13} />
              )}{' '}
              <ExternalLink size={13} />
            </a>
            <Practice item={rowsById.get(r.uid)!} db={db} edge={r.edge} />
          </>
        ),
      },
      {
        id: 'difficulty',
        header: 'Difficulty',
        accessorFn: (r) => levels.indexOf(r.difficulty),
        cell: ({ row: { original: r } }) => (
          <span className={'difficulty ' + r.difficulty.toLowerCase()}>{r.difficulty}</span>
        ),
      },
      {
        id: 'topics',
        header: 'Topics',
        enableSorting: false,
        cell: ({ row: { original: r } }) => (
          <div className="tags">
            {r.topics.slice(0, 2).map((t) => (
              <button
                key={t}
                className={f.topics.includes(t) ? 'active' : ''}
                onClick={() => update({ topics: toggle(f.topics, t) })}
              >
                {t}
              </button>
            ))}
            {!r.topics.length && '—'}
          </div>
        ),
      },
      ...(!current
        ? [
            {
              id: 'companies',
              header: 'Companies',
              accessorFn: (r: Row) => r.companies.length,
              cell: ({ row: { original: r } }: { row: { original: Row } }) => (
                <Associations list={r.companies} />
              ),
            },
          ]
        : []),
      ...(hasFreq
        ? [
            {
              id: 'score',
              header: 'Frequency Score',
              accessorKey: 'score',
              sortDescFirst: true,
              sortUndefined: 'last' as const,
              cell: ({ row: { original: r } }: { row: { original: Row } }) =>
                r.score ?? (
                  <span aria-label="Score unavailable" className="unknownScore">
                    —
                  </span>
                ),
            },
          ]
        : []),
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row: { original: r } }) => (
          <div className="flex items-center justify-end">
            <button
              className="icon"
              aria-label={'Copy link to ' + r.title}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(r.url)
                  notify('Link copied')
                } catch {
                  window.prompt('Copy practice link', r.url)
                }
              }}
            >
              <Copy />
            </button>
            <button
              aria-label={'Save ' + r.title}
              aria-pressed={bookmarks.has(r.uid)}
              className={'icon ' + (bookmarks.has(r.uid) ? 'marked' : '')}
              onClick={() => flip('saved', r.uid)}
            >
              <Bookmark fill={bookmarks.has(r.uid) ? 'currentColor' : 'none'} />
            </button>
          </div>
        ),
      },
    ],
    [current, done, bookmarks, f.topics, hasFreq, periods, db],
  )
  const sortMode =
    f.sorting[0]?.id === 'score' && f.sorting[0].desc && hasFreq
      ? 'Highest frequency'
      : f.sorting[0]?.id === 'difficulty' && !f.sorting[0].desc
        ? 'Difficulty'
        : f.sorting.length
          ? 'Column order'
          : auto
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(filtered.length / 25) - 1))
  const table = useReactTable({
    data: filtered,
    columns: cols,
    getCoreRowModel: core,
    getSortedRowModel: sortRows,
    getPaginationRowModel: paginate,
    state: {
      sorting: f.sorting.filter((s) => s.id !== 'count' && (s.id !== 'score' || hasFreq)),
      pagination: { pageIndex, pageSize: 25 },
    },
    onSortingChange: (v) => update({ sorting: typeof v === 'function' ? v(f.sorting) : v }),
    autoResetPageIndex: false,
  })
  const active = !!(
    auto !== 'Recommended' ||
    cutoff ||
    host ||
    kind ||
    edition !== preferred ||
    f.query ||
    f.status ||
    f.difficulty ||
    period ||
    f.topics.length ||
    f.companies.length ||
    f.sorting.length
  )
  const label = current?.name || (saved ? 'Saved questions' : 'All questions')
  const normal = !current && !saved
  function advance(n: number) {
    go(n)
    document.querySelector('.toolbar')?.scrollIntoView({ block: 'start' })
  }
  return (
    <div className={saved ? 'block' : 'inner'}>
      {current ? (
        <>
          <a className="crumb" href="#/companies">
            <ChevronLeft />
            Companies
          </a>
          <div className="companyTitle">
            <Logo c={current} />
            <h1>{label}</h1>
            <Star c={current} {...shared} />
          </div>
          <div className="summary">
            <b>{fmt(current.total)} questions</b>
            {levels.map((l, i) => (
              <span key={l}>
                <i className={l.toLowerCase()} />
                {current.levels[i]} {l}
              </span>
            ))}
            {current.levels.reduce((a, b) => a + b, 0) < current.total && (
              <span>{current.total - current.levels.reduce((a, b) => a + b, 0)} Unknown</span>
            )}
            {datasetDate && <span>Latest dataset · {datasetDate}</span>}
            <span>{latestPost ? 'Latest post · ' + latestPost : 'No dated candidate reports'}</span>
          </div>
        </>
      ) : saved ? (
        <h2>{label}</h2>
      ) : (
        <h1>
          {label} <small>{fmt(available.length)}</small>
        </h1>
      )}
      <div className="toolbar">
        <label className="input grow">
          <Search />
          <input
            type="search"
            placeholder={
              current
                ? 'Search title, ID or topic...'
                : 'Search title, ID, topic, difficulty or company...'
            }
            value={f.query}
            onChange={(e) => update({ query: e.target.value })}
          />
        </label>
        {!current && (
          <Multi
            label="Companies"
            options={db.companies.map((c) => [c.code, c.name])}
            values={f.companies}
            set={(companies) => update({ companies })}
          />
        )}
        <Picker
          title="Difficulty"
          choices={rows.some((q) => q.difficulty === 'Unknown') ? [...levels, 'Unknown'] : levels}
          value={f.difficulty}
          set={(difficulty) => update({ difficulty })}
        />
        <Multi
          label="Topics"
          options={topics.map((t) => [t, t])}
          values={f.topics}
          set={(topics) => update({ topics })}
        />
        <Picker
          title="Status"
          choices={saved ? ['Solved', 'Unsolved'] : ['Solved', 'Unsolved', 'Saved']}
          value={f.status}
          set={(status) => update({ status })}
        />
        {platforms.length > 1 && (
          <Picker
            title="Platform"
            choices={platforms}
            value={host}
            set={(platform) => update({ platform })}
          />
        )}
        {kinds.length > 0 && (
          <Picker title="Evidence" choices={kinds} value={kind} set={(kind) => update({ kind })} />
        )}
        {periods.length > 0 && (
          <Picker
            title="List window"
            choices={periods}
            value={period}
            set={(window) => update({ window })}
          />
        )}
      </div>
      {current && (
        <div className="sourceRow">
          {editions.length > 0 && (
            <>
              <label>
                Score list{' '}
                {editions.length > 1 ? (
                  <select
                    aria-label="Score source"
                    value={edition}
                    onChange={(e) => update({ dataset: e.target.value, window: '', sorting: [] })}
                  >
                    {editions.map((s) => (
                      <option key={s} value={s}>
                        {s === 'snapshot'
                          ? 'Jul 2026 · K. Jha'
                          : s === 'companies'
                            ? 'Dec 2025 · Kaggle'
                            : sourceLabel(s)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <b>{db.sources[edition]}</b>
                )}
              </label>
              <ScoreHelp copy={hint} />
            </>
          )}
          {reportCutoffs.length > 0 && (
            <label>
              Report age
              <select
                aria-label="Report age"
                value={cutoff ? f.reported : ''}
                onChange={(e) => update({ reported: e.target.value })}
              >
                <option value="">All time</option>
                {reportCutoffs.map(([v]) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          <details className="rankGuide">
            <summary>How ranking works</summary>
            <div>
              Recommended puts named candidate reports first, followed by reported variants, snapshot
              windows from shortest to longest, other list entries and older tags. Ties use the newest
              report, then the selected score within that group. Historical counts stay out of ranking.
            </div>
          </details>
          <details>
            <summary>Sources &amp; dates</summary>
            <div>
              {current.sources.map((s) => (
                <p key={s}>
                  <span>{sourceLabel(s)}</span>
                  <b>{s === 'experiences' ? latestPost : db.sources[s]}</b>
                </p>
              ))}
            </div>
          </details>
        </div>
      )}
      <div className="results">
        <span>
          {fmt(filtered.length)} {filtered.length === 1 ? 'question' : 'questions'}
        </span>
        {active && (
          <button className="link" onClick={() => update(initial)}>
            <X />
            Clear filters
          </button>
        )}
        {!current && reportCutoffs.length > 0 && (
          <Picker
            title="Report age"
            choices={reportCutoffs.map(([v]) => v)}
            value={cutoff ? f.reported || '' : ''}
            set={(reported) => update({ reported })}
          />
        )}
        <div className="grow" />
        <label className="orderBy btn">
          <ArrowUpDown />
          <select
            aria-label="Sort questions"
            value={sortMode}
            onChange={(e) => {
              const v = e.target.value
              update({
                order: v === 'Most recent' ? v : 'Recommended',
                sorting:
                  v === 'Highest frequency'
                    ? [{ id: 'score', desc: true }]
                    : v === 'Difficulty'
                      ? [{ id: 'difficulty', desc: false }]
                      : [],
              })
            }}
          >
            <option>Recommended</option>
            {latestPost && <option>Most recent</option>}
            {hasFreq && <option>Highest frequency</option>}
            <option>Difficulty</option>
            {sortMode === 'Column order' && <option disabled>Column order</option>}
          </select>
          <ChevronDown />
        </label>
        <button
          className="btn"
          disabled={!filtered.length}
          onClick={() =>
            window.open(
              filtered[Math.floor(Math.random() * filtered.length)].url,
              '_blank',
              'noopener,noreferrer',
            )
          }
        >
          <Shuffle />
          Random
        </button>
        <button
          className="btn"
          disabled={!filtered.length}
          onClick={() =>
            exportTable(
              table.getSortedRowModel().rows.map((r) => r.original),
              label,
              done,
              period,
              sourceLabel(edition) + ' ' + (db.sources[edition] || ''),
            )
          }
        >
          <Download />
          Export
        </button>
      </div>
      {(f.companies.length > 0 || f.topics.length > 0) && (
        <div className="tags selection">
          {f.companies.length > 1 && <span>Shared by all</span>}
          {f.companies.map((v) => (
            <button key={v} onClick={() => update({ companies: toggle(f.companies, v) })}>
              {db.companies.find((c) => c.code === v)?.name || v} <X />
            </button>
          ))}
          {f.topics.map((v) => (
            <button key={v} onClick={() => update({ topics: toggle(f.topics, v) })}>
              {v}
              <X />
            </button>
          ))}
        </div>
      )}
      {sortMode === 'Most recent' && (
        <div className="sortGuide">
          Sorted by the candidate’s publication date. Undated questions follow dated reports. Dataset
          release dates do not indicate when a question was asked.
        </div>
      )}
      {!filtered.length ? (
        <Empty
          title={saved && !available.length ? 'No saved questions yet' : 'No matching questions'}
          text={
            saved && !available.length
              ? 'Bookmark a question to practise it later.'
              : 'Try a different search or clear your filters.'
          }
        />
      ) : (
        <>
          <div className="tableBox">
            <table>
              <thead>
                {table.getHeaderGroups().map((g) => (
                  <tr key={g.id}>
                    {g.headers.map((h) => {
                      const sorted = h.column.getIsSorted()
                      const Icon =
                        sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                      return (
                        <th
                          key={h.id}
                          className={h.id}
                          title={h.id === 'score' ? hint : undefined}
                          aria-sort={
                            sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined
                          }
                        >
                          {h.column.getCanSort() ? (
                            <button onClick={h.column.getToggleSortingHandler()}>
                              {flexRender(h.column.columnDef.header, h.getContext())}
                              <Icon />
                            </button>
                          ) : (
                            flexRender(h.column.columnDef.header, h.getContext())
                          )}
                        </th>
                      )
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.original.uid} className={done.has(row.original.uid) ? 'solved' : ''}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={cell.column.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="results">
            <span>
              Page {pageIndex + 1} of {table.getPageCount()}
            </span>
            <div className="grow" />
            <button
              className="btn"
              disabled={!table.getCanPreviousPage()}
              onClick={() => advance(pageIndex - 1)}
            >
              <ChevronLeft />
              Previous
            </button>
            <button
              className="btn"
              disabled={!table.getCanNextPage()}
              onClick={() => advance(pageIndex + 1)}
            >
              Next
              <ChevronRight />
            </button>
          </div>
        </>
      )}
      {current && (
        <p className="note">
          {hasFreq && 'A dash means the selected list supplied no score. '} Open the info icon on a
          question to see its practice links and sources.
        </p>
      )}
      {normal && (
        <p className="note">
          Company filters match every selected company. Questions without a reported company are included
          in the full catalog.
        </p>
      )}
    </div>
  )
}
