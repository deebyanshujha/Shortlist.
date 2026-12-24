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

import {Practice,ScoreHelp,platform,chooseLink,links,evidenceNames,scoreHint,matchesEvidence} from './Practice'
type Row = Question & { companies: Company[]; edge?: Edge; score?: number }
type Filters = {
  platform?:string
  kind?:string
  dataset?:string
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
  const matches = options.filter(([, title]) => norm(title).includes(norm(term)))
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
          {matches.slice(0,80).map(([value, name]) => (
            <button
              key={value}
              aria-pressed={values.includes(value)}
              onClick={() => set(toggle(values, value))}
            >
              {name}
              {values.includes(value) && <Check />}
            </button>
          ))}
          {matches.length>80&&<p className='muted'>Type to narrow {fmt(matches.length)} matches.</p>}{!matches.length && <p>No matches</p>}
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
function exportTable(rows: Row[], name: string, done: Set<string>, window: string, scoring:string) {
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
      r.score!=null ? scoring : '',
      r.edge?.sources.join(' | ') || '',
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
          qs.map((q, i) => ({ ...q, companies: (edges as number[][])[i].map((n) => db.companies[n]) })),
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

function Table({ shared, current, saved, rows }: Props & { rows: Row[] }) {
  const { p, db, flip, notify } = shared
  const params = new URLSearchParams(location.hash.split('?')[1])
  const [remember, set] = useLocal<Filters>(
    'filter:' + (current?.code || (saved ? 'saved' : 'all')),
    initial,
  )
  const [f, change] = useState<Filters>(() =>
    params.size
      ? { ...initial, query: params.get('q') || '', topics: params.getAll('topic') }
      : {...initial,...remember,sorting:remember.sorting.filter(x=>x.id!=='count')},
  )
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
  const platforms=useMemo(()=>Array.from(new Set(rows.flatMap(q=>links(q).map(v=>platform(v.url))))).sort(),[rows])
  const host=platforms.includes(f.platform??'')?f.platform!:''
  const kinds=useMemo(()=>current?evidenceNames.filter(label=>rows.some(q=>q.edge&&matchesEvidence(q.edge,label))):[],[current,rows])
  const kind=kinds.includes(f.kind??'')?f.kind!:''
  const editions=useMemo(()=>current?current.sources.filter(s=>rows.some(r=>{
    const edge=r.edge
    return s==='snapshot'?edge&&Object.keys(edge.scores).length:s==='companies'?edge?.prior!=null:edge?.imports?.[s]
  })):[],[rows,current])
  const preferred=editions.includes('snapshot')?'snapshot':editions[0]||''
  const edition=editions.includes(f.dataset||'')?f.dataset!:preferred
  const getScores=(e?:Edge)=>edition==='snapshot'?e?.scores:edition==='companies'?(e?.prior!=null?{'':e.prior}:undefined):e?.imports?.[edition]
  const periods=useMemo(()=>Object.keys(windows).filter(k=>rows.some(q=>k in (getScores(q.edge)??{}))),[rows,edition])
  const period=periods.includes(f.window)?f.window:''
  const hint=scoreHint(edition,db.sources,windows[period]||'Full list')
  const rowsById=useMemo(()=>new Map(rows.map(q=>[q.uid,q])),[rows])
  const searchMap=useMemo(()=>rows.map(q=>[q.title,q.uid,q.difficulty,...q.topics,...q.companies.map(c=>c.name),...links(q).flatMap(v=>[v.title,platform(v.url)])].join(' ').toLowerCase()),[rows])
  const searchIndex=useMemo(()=>new Map(rows.map((q,i)=>[q.uid,searchMap[i]])),[rows,searchMap])
  const query = useDeferredValue(f.query)
  const filtered = useMemo(() => {
    const terms = query.toLowerCase().replace(/^(?:gfg|geeks for geeks)\b/,'geeksforgeeks').replace(/^lc\s*(?=\d+$)/,'').replace(/^#/, '').trim().split(/\s+/)
    return available
      .filter((q) => {
        if (
          (f.difficulty && q.difficulty !== f.difficulty) ||
          (period && !(period in (getScores(q.edge)??{})))||
 (host && !links(q).some(v=>platform(v.url)===host))||
 (kind&&(!q.edge||!matchesEvidence(q.edge,kind)))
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
        if (/^#?[0-9]+$/.test(query.trim())) return q.id === terms[0]
        const text=searchIndex.get(q.uid)!
        return terms.every(t=>text.includes(t))
      })
      .map(q=>({...q,url:chooseLink(q,host,q.edge),score:getScores(q.edge)?.[period]??undefined}))
  },[available, query, period, f.difficulty, f.status, f.topics, f.companies, done, bookmarks,host,kind,edition,searchIndex])
  const hasFreq=rows.some(q=>getScores(q.edge)?.[period]!=null)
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
          <><a className="titleLink" href={r.url} target="_blank" rel="noopener noreferrer">
            {r.id && platform(r.url)==='LeetCode' && <span>{r.id}.</span>} {r.title}{' '}
            {r.paid && platform(r.url)==='LeetCode' && <LockKeyhole aria-label="Premium" size={13} />} <ExternalLink size={13} />
          </a><Practice item={rowsById.get(r.uid)!} db={db} edge={r.edge}/></>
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
            {r.topics.slice(0,2).map((t) => (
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
              cell: ({ row: { original: r } }: { row: { original: Row } }) => r.score ?? '—',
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
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(filtered.length / 25) - 1))
  const table = useReactTable({
    data: filtered,
    columns: cols,
    getCoreRowModel: core,
    getSortedRowModel: sortRows,
    getPaginationRowModel: paginate,
    state: { sorting: f.sorting.filter(s=>s.id!=='count' && (s.id!=='score'||hasFreq)), pagination: { pageIndex, pageSize: 25 } },
    onSortingChange: (v) => update({ sorting: typeof v === 'function' ? v(f.sorting) : v }),
    autoResetPageIndex: false,
  })
  const active = !!(
    host || kind || edition!==preferred || f.query ||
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
            <span title={current.sources.map(s=>sourceLabel(s)+' · '+db.sources[s]).join('\n')}>
             Latest list · {current.sources.map(s=>db.sources[s]).filter(d=>d&&d!=='Undated').sort().at(-1)||'Undated'}
            </span>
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
              current ? 'Search title, ID or topic...' : 'Search title, ID, topic, difficulty or company...'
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
        {platforms.length>1&&<Picker title="Platform" choices={platforms} value={host} set={platform=>update({platform})}/>}
        {kinds.length>0&&<Picker title="Evidence" choices={kinds} value={kind} set={kind=>update({kind})}/>}
        {periods.length > 0 && (
          <Picker
            title="Recency"
            choices={periods}
            value={period}
            set={(window) => update({ window })}
          />
        )}
      </div>
      {current&&<div className="sourceRow">
        {editions.length>0&&<>
          <label>Score list {editions.length>1?<select aria-label="Score source" value={edition} onChange={e=>update({dataset:e.target.value,window:'',sorting:[]})}>
          {editions.map(s=><option key={s} value={s}>{s==='snapshot'?'Jul 2026 · K. Jha':s==='companies'?'Dec 2025 · Kaggle':sourceLabel(s)}</option>)}</select>:<b>{db.sources[edition]}</b>}</label>
          <ScoreHelp copy={hint}/>
          </>}
        <details><summary>Sources &amp; dates</summary><div>{current.sources.map(s=><p key={s}><span>{sourceLabel(s)}</span><b>{db.sources[s]}</b></p>)}</div></details>
      </div>}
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
        <div className="grow" />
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
              period,sourceLabel(edition)+" "+(db.sources[edition]||""),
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
                          title={h.id==="score"?hint:undefined}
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
          {hasFreq && 'A dash means the selected list supplied no score. '} Open the info icon on a question to see its practice links and sources.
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
