import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useState } from 'react'
import {
  Bookmark,
  Building2,
  House,
  Layers,
  Moon,
  Settings,
  Sun,
  Shuffle,
  Search,
  X,
  ArrowUpRight,
  Database,
  Download,
  Upload,
} from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { LazyMotion, domAnimation } from 'motion/react'
import {
  inverse,
  catalog,
  empty,
  load,
  useLocal,
  toggle,
  path,
  popular,
  norm,
  download,
  sourceLabel,
  companyMatches,
  type Index,
  type Shared,
  type Personal,
} from './library'
import { Directory, Home, Logo, Cards } from './Companies'
import { platform } from './Practice'
import './style.css'
const Explorer = lazy(() => import('./Explorer'))
const links = [
  ['', 'Home', House],
  ['companies', 'Companies', Building2],
  ['questions', 'All questions', Layers],
  ['saved', 'Saved', Bookmark],
] as const
function Skeleton() {
  return (
    <div className="skeleton">
      <div />
      <div />
      <div />
    </div>
  )
}

function Palette({ db, close }: { db: Index; close: () => void }) {
  const [term, setTerm] = useState('')
  const [cursor, move] = useState(0)
  const [result, setResult] = useState<{ url: string; title: string }[]>([])
  const [failed, fail] = useState(false)
  const query = term
    .trim()
    .replace(/^facebook\b/i, 'Meta')
    .replace(/^jpmc\b/i, 'JP Morgan')
    .replace(/^gfg\b/i, 'GeeksforGeeks')
    .replace(/^lc\s*#?(?=\d+$)/i, '')
  useEffect(() => {
    let live = true
    if (query)
      Promise.all([catalog(), inverseSearch()])
        .then(([qs, search]) => {
          if (!live) return
          const found = search
            .search(query.replace(/^#/, ''), {
              prefix: !/^#?[0-9]+$/.test(query),
              combineWith: 'AND',
              boost: { title: 3, idText: 5 },
            })
            .filter((v) => !/^#?[0-9]+$/.test(query) || qs[v.id].id === query.replace(/^#/, ''))
            .sort((a, b) => {
              const rank = (i: number) =>
                qs[i].title.toLowerCase() === query.toLowerCase() || qs[i].id === query.replace(/^#/, '')
                  ? 2
                  : qs[i].title.toLowerCase().startsWith(query.toLowerCase())
                    ? 1
                    : 0
              return rank(b.id) - rank(a.id)
            })
            .slice(0, 8)
          setResult(found.map((r) => qs[r.id]))
        })
        .catch(() => fail(true))
    return () => {
      live = false
    }
  }, [query])
  const all = query
    ? db.companies
        .filter((c) => companyMatches(c, query))
        .sort(
          (a, b) =>
            Number(norm(b.name).startsWith(norm(query))) - Number(norm(a.name).startsWith(norm(query))),
        )
        .slice(0, 5)
    : popular(db.companies).slice(0, 4)
  useEffect(() => {
    document.getElementById('option-' + cursor)?.scrollIntoView({ block: 'nearest' })
  }, [cursor])
  const options = [
    ...all.map((c) => ({ href: path(c), name: c.name, c })),
    ...(query ? result.map((q) => ({ href: q.url, name: q.title, c: null })) : []),
    {
      href: query ? '#/questions?q=' + encodeURIComponent(query) : '#/questions',
      name: query ? 'Search all questions for “' + query + '”' : 'Browse all questions',
      c: null,
    },
  ]
  return (
    <div
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          move((cursor + (e.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length)
        }
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement)
          document.getElementById('option-' + Math.min(cursor, options.length - 1))?.click()
      }}
    >
      <label className="paletteInput">
        <Search />
        <input
          autoFocus
          value={term}
          placeholder="Search companies, questions, or topics..."
          onChange={(e) => {
            setTerm(e.target.value)
            move(0)
            setResult([])
          }}
        />
        <button className="icon" aria-label="Close search" onClick={close}>
          <X />
        </button>
      </label>
      <div className="options">
        <div className="caption">{query ? 'Results' : 'Popular companies'}</div>
        {options.map(({ href, name, c }, i) => (
          <a
            key={href}
            id={'option-' + i}
            className={cursor === i ? 'highlight' : ''}
            onMouseMove={() => move(i)}
            href={href}
            onClick={close}
            target={href.startsWith('#') ? undefined : '_blank'}
            rel="noopener noreferrer"
          >
            {c ? <Logo c={c} /> : href.startsWith('#') ? <Search /> : <ArrowUpRight />}
            {name}
            {c && <small>{c.total} questions</small>}
          </a>
        ))}
        {failed && <p>Couldn’t load question search. Try reloading the page.</p>}
      </div>
    </div>
  )
}
let indexPromise: ReturnType<typeof makeSearch> | undefined
async function makeSearch() {
  const [{ default: MiniSearch }, qs, companyIds, db] = await Promise.all([
    import('minisearch'),
    catalog(),
    inverse(),
    load<Index>('index'),
  ])
  const index = new MiniSearch({
    fields: ['title', 'idText', 'topics', 'companies'],
    tokenize: (value) =>
      value
        .normalize('NFKD')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean),
  })
  await index.addAllAsync(
    qs.map((q, id) => ({
      id,
      title: [
        q.title,
        ...(q.versions ?? []).map((v) => v.title),
        platform(q.url),
        ...(q.versions ?? []).map((v) => platform(v.url)),
      ].join(' '),
      idText: q.id || q.uid,
      topics: q.topics.join(' '),
      companies: companyIds[id].map((i) => db.companies[i].name).join(' '),
    })),
    { chunkSize: 650 },
  )
  return index
}
function inverseSearch() {
  return (indexPromise ??= makeSearch().catch((err) => {
    indexPromise = undefined
    throw err
  }))
}
function Preferences({
  db,
  p,
  restore,
  close,
  notify,
}: Omit<Shared, 'flip'> & { restore: (p: Personal) => void; close: () => void }) {
  const [pending, setPending] = useState<Personal>()
  const [error, setError] = useState('')
  return (
    <div className="settings">
      <div className="sectionTitle">
        <h2>Settings</h2>
        <button className="icon" aria-label="Close settings" onClick={close}>
          <X />
        </button>
      </div>
      <h3>Local progress</h3>
      <p>
        {p.done.length} solved · {p.saved.length} saved questions · {p.stars.length} favourite companies
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn"
          onClick={() =>
            download(
              JSON.stringify({ version: 1, ...p }, null, 2),
              'shortlist-progress.json',
              'application/json',
            )
          }
        >
          <Download />
          Export progress
        </button>
        <label className="btn cursor-pointer">
          {' '}
          <Upload />
          Import progress
          <input
            type="file"
            accept=".json"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                const raw = JSON.parse(await file.text())
                const valid: Personal = { ...empty }
                for (const k of Object.keys(empty) as (keyof Personal)[]) {
                  if (
                    raw.version !== 1 ||
                    !Array.isArray(raw[k]) ||
                    !raw[k].every((v: unknown) => typeof v === 'string')
                  )
                    throw Error()
                  valid[k] = Array.from(new Set<string>(raw[k]))
                }
                setPending(valid)
                setError('')
              } catch {
                setError('Choose a valid Shortlist progress backup.')
                setPending(undefined)
              }
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {pending && (
        <div className="confirm">
          <p>
            Replace local progress with {pending.done.length} solved, {pending.saved.length} saved and{' '}
            {pending.stars.length} favourites?
          </p>
          <button
            className="btn primary"
            onClick={() => {
              restore(pending)
              notify('Progress imported')
              close()
            }}
          >
            Replace progress
          </button>{' '}
          <button className="btn" onClick={() => setPending(undefined)}>
            Cancel
          </button>
        </div>
      )}
      <h3>Source dates</h3>
      <div className="sourceDates">
        {Object.entries(db.sources)
          .sort((a, b) => b[1].localeCompare(a[1]))
          .map(([s, d]) => (
            <div key={s} className="between">
              <span>{sourceLabel(s)}</span>
              <time>{d}</time>
            </div>
          ))}
      </div>
      <p>
        Frequency Score is the value published for one company and window. Each list uses its own scale.
        Report age uses publication dates. List windows end at the dataset snapshot. A company tag alone
        gives no interview date.
      </p>
      <a className="link" href={import.meta.env.BASE_URL + 'v2-sources.txt'} target="_blank" rel="noreferrer">
        <Database />
        V2 sources and licences <ArrowUpRight />
      </a>
      <a className="link" href={import.meta.env.BASE_URL + 'sources.txt'} target="_blank">
        <Database />
        Sources and licences <ArrowUpRight />
      </a>
    </div>
  )
}
function App({ db }: { db: Index }) {
  const [hash, route] = useState(location.hash)
  const [mode, setMode] = useState('')
  const [dark, setDark] = useLocal('theme', 'light')
  const [p, save] = useLocal<Personal>('progress', empty)
  const [notice, notify] = useState('')
  const [page, code] = hash.split('?')[0].slice(2).split('/')
  const current = db.companies.find((c) => c.code === code)
  const shared: Shared = {
    p,
    db,
    flip: (k, id) => save((old) => ({ ...old, [k]: toggle(old[k], id) })),
    notify,
  }
  async function randomQuestion() {
    const tab = window.open('about:blank', '_blank')
    try {
      const qs = await catalog()
      const dest = qs[Math.floor(Math.random() * qs.length)].url
      if (tab) {
        tab.opener = null
        tab.location.replace(dest)
      } else location.assign(dest)
    } catch {
      tab?.close()
      notify('Couldn’t load questions')
    }
  }
  const search = () => setMode('search')
  const close = () => setMode('')
  useEffect(() => {
    const change = () => {
      route(location.hash)
      close()
      window.scrollTo(0, 0)
    }
    const keyboard = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        search()
      }
      if (e.key === 'Escape') close()
    }
    const failed = () => notify('Browser storage unavailable. Changes are temporary.')
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', keyboard)
    document.addEventListener('storage-failed', failed)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', keyboard)
      document.removeEventListener('storage-failed', failed)
    }
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark === 'dark')
  }, [dark])
  useEffect(() => {
    if (current)
      save((prev) => ({
        ...prev,
        recent: [current.code, ...prev.recent.filter((x) => x !== current.code)].slice(0, 12),
      }))
    document.title = (current?.name || links.find((l) => l[0] === page)?.[1] || 'Home') + ' · Shortlist'
  }, [hash])
  useEffect(() => {
    const t = setTimeout(() => notify(''), 2600)
    return () => clearTimeout(t)
  }, [notice])
  useEffect(() => {
    document.body.style.overflow = mode ? 'hidden' : ''
  }, [mode])
  return (
    <LazyMotion features={domAnimation}>
      <header>
        <div className="wrap top">
          <a className="wordmark" href="#/">
            <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
            Shortlist
          </a>
          <nav>
            {links.map(([url, label, Icon]) => (
              <a key={url} aria-current={page === url ? 'page' : undefined} href={'#/' + url}>
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <div className="actions">
            {page && (
              <button className="icon" aria-label="Search library" onClick={search}>
                <Search />
              </button>
            )}
            <button className="btn random" aria-label="Random question" onClick={randomQuestion}>
              <Shuffle />
              Random question
            </button>
            <div className="divider" />
            <button
              className="icon"
              aria-label="Toggle theme"
              onClick={() => setDark(dark === 'dark' ? 'light' : 'dark')}
            >
              {dark === 'dark' ? <Sun /> : <Moon />}
            </button>
            <button className="icon" aria-label="Settings" onClick={() => setMode('settings')}>
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <m.div
          key={hash}
          initial={matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.17 }}
        >
          {!page ? (
            <Home shared={shared} search={search} />
          ) : page === 'companies' && !current ? (
            <Directory shared={shared} />
          ) : (
            <>
              {page === 'saved' && (
                <div className="inner">
                  <h1>Saved</h1>
                  <div className="sectionTitle">
                    <h2>Favourite companies</h2>
                  </div>
                  {p.stars.length ? (
                    <Cards
                      shared={shared}
                      items={db.companies.filter((c) => p.stars.includes(c.code))}
                    />
                  ) : (
                    <p className="muted">Use the bookmark on any company card to save it here.</p>
                  )}
                </div>
              )}
              <Suspense fallback={<Skeleton />}>
                <Explorer current={current} shared={shared} saved={page === 'saved'} />
              </Suspense>
            </>
          )}
        </m.div>
      </main>
      <footer className="wrap">
        <span>Shortlist</span>
        <button onClick={() => setMode('settings')}>
          <Database />
          Data sources & progress
        </button>
      </footer>
      <AnimatePresence>
        {mode && (
          <m.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) close()
            }}
          >
            <dialog
              ref={(el) => {
                if (el && !el.open) {
                  el.showModal()
                  el.querySelector('input')?.focus()
                }
              }}
              aria-label={mode}
              onCancel={close}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) close()
              }}
            >
              {mode === 'search' ? (
                <Palette db={db} close={close} />
              ) : (
                <Preferences db={db} p={p} notify={notify} restore={save} close={close} />
              )}
            </dialog>
          </m.div>
        )}
      </AnimatePresence>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </LazyMotion>
  )
}
const root = createRoot(document.getElementById('root')!)
load<Index>('index')
  .then((db) => root.render(<App db={db} />))
  .catch(() =>
    root.render(
      <div className="empty">
        Couldn’t load the directory.
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </div>,
    ),
  )
