import {
  Bookmark,
  Search,
  ArrowRight,
  ArrowUpDown,
  LayoutGrid,
  List,
  History,
  Building2,
  Layers,
  ArrowUpRight,
  X,
} from 'lucide-react'
import { useState } from 'react'
import Terrain from './Terrain'
import {
  fmt,
  levels,
  companyMatches,
  path,
  popular,
  useLocal,
  type Company,
  type Shared,
} from './library'

const colors = [
  ['#e2f2f4', '#126376'],
  ['#e5effe', '#285695'],
  ['#fbeadd', '#a74820'],
  ['#efece2', '#806029'],
  ['#e8f3e9', '#297548'],
]
function brand(code: string) {
  const [bg, color] = colors[Array.from(code).reduce((n, ch) => n + ch.charCodeAt(0), 0) % colors.length]
  return { background: bg, color, letterSpacing: '-.04em' }
}
export function Logo({ c }: { c: Company }) {
  return c.logo ? (
    <img
      alt=""
      className={'logo ' + c.code}
      loading="lazy"
      decoding="async"
      src={import.meta.env.BASE_URL + 'logos/' + c.code + '.svg'}
    />
  ) : (
    <span className="logo fallback" style={brand(c.code)}>
      {c.name.split(/\s+/).length === 1
        ? c.name.slice(0, 2).toUpperCase()
        : c.name
            .split(/\s+/)
            .slice(0, 2)
            .map((n) => n[0])
            .join('')
            .toUpperCase()}
    </span>
  )
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty">
      <div>
        <Bookmark size={22} />
      </div>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
    </div>
  )
}

export function Star({ c, p, flip }: Pick<Shared, 'p' | 'flip'> & { c: Company }) {
  const active = p.stars.includes(c.code)
  return (
    <button
      className={'icon star ' + (active ? 'marked' : '')}
      aria-label={(active ? 'Unsave ' : 'Save ') + c.name}
      aria-pressed={active}
      onClick={() => flip('stars', c.code)}
    >
      <Bookmark size={18} fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
export function Cards({
  items,
  shared,
  list = false,
}: {
  items: Company[]
  shared: Shared
  list?: boolean
}) {
  return (
    <div className={list ? 'cards list' : 'cards'}>
      {items.map((c) => (
        <article className="company" key={c.code}>
          <a href={path(c)}>
            <div className="brandRow">
              <Logo c={c} />
              <div>
                <h3 title={c.name}>{c.name}</h3>
                <span>
                  {fmt(c.total)} {c.total === 1 ? 'question' : 'questions'}
                </span>
              </div>
            </div>
            <div className="mix">
              <div className="distribution">
                {levels.map((l, i) => (
                  <span
                    hidden={!c.levels[i]}
                    key={l}
                    className={l.toLowerCase()}
                    style={{ width: (c.levels[i] / c.total) * 100 + '%' }}
                  />
                ))}
              </div>
              <div className="legend">
                {levels.map((l, i) => (
                  <span key={l}>
                    <i className={l.toLowerCase()} />
                    {c.levels[i]} <span>{l}</span>
                  </span>
                ))}
              </div>
            </div>
          </a>
          <Star c={c} {...shared} />
        </article>
      ))}
    </div>
  )
}

export function Home({ shared, search }: { shared: Shared; search: () => void }) {
  const { db, p } = shared
  const recent = p.recent
    .map((v) => db.companies.find((c) => c.code === v))
    .filter((c) => !!c)
    .slice(0, 4)
  return (
    <>
      <section className="hero">
        <Terrain />
        <div className="intro">
          <h1>
            Practice by company<span>.</span>
          </h1>
          <div className="stats">
            <span>
              <Building2 />
              {fmt(db.companies.length)} companies
            </span>
            <b />
            <span>
              <Layers />
              {fmt(db.total)} questions
            </span>
          </div>
          <button className="global" onClick={search}>
            <Search />
            Search companies, questions, or topics...<kbd>Ctrl K</kbd>
          </button>
        </div>
      </section>
      <section className="block">
        <div className="sectionTitle">
          <h2>Popular companies</h2>
          <a href="#/companies">
            View all companies <ArrowRight />
          </a>
        </div>
        <Cards shared={shared} items={popular(db.companies)} />
      </section>
      {recent.length > 0 && (
        <section className="block">
          <div className="sectionTitle">
            <h2>
              <History />
              Recently visited
            </h2>
          </div>
          <Cards shared={shared} items={recent} />
        </section>
      )}
      <section className="block topics">
        <div className="sectionTitle">
          <h2>Browse by topic</h2>
          <a href="#/questions">
            All questions <ArrowRight />
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            'Array',
            'String',
            'Hash Table',
            'Dynamic Programming',
            'Two Pointers',
            'Binary Search',
            'Tree',
            'Greedy',
            'Linked List',
            'Stack',
            'Sorting',
            'Backtracking',
          ].map((t) => (
            <a key={t} className="btn" href={'#/questions?topic=' + encodeURIComponent(t)}>
              {t}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      </section>
    </>
  )
}

// Editorial shortcuts, independent of the employer associations.
const india = new Set(
  'tcs infosys wipro hcl techmahindra cognizant accenture ltimindtree capgemini dell flipkart swiggy meesho zepto zomato cred sharechat uber phonepe paytm google myntra payu delhivery nykaa ola olacabs zoho freshworks dream11 tatadigital razorpay blinkit cisco samsung sap groww makemytrip browserstack paytm microsoft interviewbit gojek slice tata1mg infosys wipro deloitte atlassian salesforce gfg geeksforgeeks nagarro'.split(
    ' ',
  ),
)
const startups = new Set(
  'meesho zepto cred groww blinkit dunzo urbancompany sharechat phonepe razorpay postman openai anthropic figma notion ramp stripe scaleai canva plaid rippling browserstack zeta acko zerodha snapdeal ola olacabs keploy demandbase navi'.split(
    ' ',
  ),
)
export function Directory({ shared }: { shared: Shared }) {
  const { db, p } = shared
  const [view, setView] = useLocal('directory', { list: false, sort: 'name', favorites: false })
  const [query, setQuery] = useState('')
  const [letter, setLetter] = useState('')
  const [limit, setLimit] = useState(48)
  const [focus, focusOn] = useState('')
  const data = db.companies.filter(
    (c) =>
      (!view.favorites || p.stars.includes(c.code)) &&
      companyMatches(c, query) &&
      (!focus ||
        (focus === 'Online assessments'
          ? c.hasOA
          : focus === 'Campus'
            ? c.campus
            : focus === 'New grads'
              ? c.grad
              : focus === 'Internships'
                ? c.internships
                : focus === 'India picks'
                  ? india.has(c.code)
                  : startups.has(c.code))),
  )
  const items = data.filter(
    (c) => !letter || (c.name.match(/[A-Za-z]/)?.[0] || '#').toUpperCase() === letter,
  )
  if (view.sort === 'count') items.sort((a, b) => b.total - a.total)
  else
    items.sort((a, b) =>
      a.name
        .replace(/^[^a-z0-9]+/i, '')
        .localeCompare(b.name.replace(/^[^a-z0-9]+/i, ''), 'en', { numeric: true, sensitivity: 'base' }),
    )
  return (
    <div className="inner">
      <h1>
        Companies <small>{fmt(db.companies.length)}</small>
      </h1>
      <div className="toolbar">
        <label className="input grow">
          <Search />
          <input
            type="search"
            placeholder="Search companies..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLetter('')
            }}
          />
        </label>
        <button
          className={'btn ' + (view.favorites ? 'active' : '')}
          onClick={() => setView({ ...view, favorites: !view.favorites })}
        >
          <Bookmark />
          Favourites
        </button>
        <label className="btn">
          <ArrowUpDown />
          <select
            aria-label="Sort companies"
            value={view.sort}
            onChange={(e) => setView({ ...view, sort: e.target.value })}
          >
            <option value="name">Name A–Z</option>
            <option value="count">Most questions</option>
          </select>
        </label>
        <div className="seg">
          {[LayoutGrid, List].map((Icon, i) => (
            <button
              key={i}
              className={'icon ' + (view.list === !!i ? 'on' : '')}
              aria-label={i ? 'List view' : 'Grid view'}
              onClick={() => setView({ ...view, list: !!i })}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className="directoryFocus">
        {[
          'India picks',
          'Startup picks',
          'Internships',
          'Campus',
          'New grads',
          'Online assessments',
        ].map((f) => (
          <button
            key={f}
            aria-pressed={f === focus}
            onClick={() => {
              focusOn(f === focus ? '' : f)
              setLetter('')
              setLimit(48)
            }}
          >
            {f}
          </button>
        ))}
        {(focus || query || letter || view.favorites) && <small>{fmt(items.length)} matches</small>}
      </div>
      <div className="alphabet">
        {['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((l) => (
          <button
            key={l}
            disabled={
              !!l && !data.some((c) => (c.name.match(/[A-Za-z]/)?.[0] || '#').toUpperCase() === l)
            }
            className={l === letter ? 'active' : ''}
            onClick={() => setLetter(l)}
          >
            {l || 'All'}
          </button>
        ))}
      </div>
      <Cards items={items.slice(0, limit)} shared={shared} list={view.list} />
      {!items.length && (
        <Empty title="No matching companies" text="Try a different search or clear your filters." />
      )}
      <div className="center">
        {items.length > limit && (
          <button className="btn" onClick={() => setLimit(limit + 48)}>
            Show more ({items.length - limit} left)
          </button>
        )}
        {(query || letter || view.favorites || focus) && (
          <button
            className="btn"
            onClick={() => {
              setLetter('')
              setQuery('')
              focusOn('')
              setView({ ...view, favorites: false })
            }}
          >
            <X />
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
