import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Heart, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/AppProvider'
import { Empty, Heading } from '../../components/ui'
import { api, APIError } from '../../lib/api/client'
import { socialRequests, type Person, type Post, type SocialPage } from './socialApi'
import { WorkoutPostSummary } from './WorkoutPostSummary'

function useSocialPage<T>(path: string, cursor: 'after' | 'before') {
  const [data, setData] = useState<SocialPage<T>>({ items: [], next: '' })
  const [pending, setPending] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setPending(true)
    setError('')
    void api<SocialPage<T>>(path).then(
      page => { if (active) setData(page) },
      (err: Error) => { if (active) setError(err.message) },
    ).finally(() => { if (active) setPending(false) })
    return () => { active = false }
  }, [path, attempt])

  async function loadMore() {
    if (pending || !data.next) return
    setPending(true)
    setError('')
    try {
      const separator = path.includes('?') ? '&' : '?'
      const page = await api<SocialPage<T>>(path + separator + cursor + '=' + encodeURIComponent(data.next))
      setData(current => ({ items: [...current.items, ...page.items], next: page.next }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  function updateItems(change: (items: T[]) => T[]) {
    setData(current => ({ ...current, items: change(current.items) }))
  }

  return { ...data, pending, error, loadMore, retry: () => setAttempt(value => value + 1), updateItems }
}

function PostCard({ post, timezone, unavailable }: { post: Post; timezone: string; unavailable: () => void }) {
  const { toast } = useApp()
  const [reaction, setReaction] = useState({ liked: post.liked, likeCount: post.likeCount })
  const [busy, setBusy] = useState(false)

  async function toggleLike() {
    setBusy(true)
    try {
      setReaction(await socialRequests.like(post.id, !reaction.liked))
    } catch (err) {
      if (err instanceof APIError && err.status === 404) {
        unavailable()
        toast('This workout post is no longer available.')
      } else {
        toast((err as Error).message)
      }
    } finally {
      setBusy(false)
    }
  }

  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: timezone }).format(new Date(post.createdAt))
  return (
    <article className="panel content-card friend-post">
      <header className="friend-post-header">
        <span className="avatar" aria-hidden="true">{Array.from(post.author.name.trim())[0]?.toUpperCase() || 'V'}</span>
        <div className="friend-identity"><strong>{post.author.name}</strong><small>@{post.author.handle}</small></div>
        <time dateTime={post.createdAt}>{date}</time>
      </header>
      <WorkoutPostSummary workout={post.workout} />
      {post.caption && <p className="friend-caption">{post.caption}</p>}
      <div>
        <button
          className="button secondary"
          aria-label={`Like ${post.workout.name}, ${reaction.likeCount} ${reaction.likeCount === 1 ? 'like' : 'likes'}`}
          aria-pressed={reaction.liked}
          disabled={busy}
          onClick={() => void toggleLike()}
        >
          <Heart size={17} fill={reaction.liked ? 'currentColor' : 'none'} aria-hidden="true" /> {reaction.likeCount}
        </button>
      </div>
    </article>
  )
}

function Feed() {
  const { data } = useApp()
  const page = useSocialPage<Post>('/social/feed', 'before')
  return (
    <div className="friends-list">
      {page.items.map(post => <PostCard key={post.id} post={post} timezone={data.profile.timezone}
        unavailable={() => page.updateItems(items => items.filter(item => item.id !== post.id))} />)}
      {!page.items.length && !page.pending && !page.error && <Empty title="No workout posts yet"
        detail="Follow people to see the workouts they share. Your own shared workouts will appear here too."
        action={<Link className="button primary" to="/friends?view=people">Find people</Link>} />}
      {page.pending && <p className="muted" role="status">Loading workouts…</p>}
      {page.error && <p className="negative" role="alert">{page.error}</p>}
      {page.next && <button className="button secondary align-start" disabled={page.pending} onClick={() => void page.loadMore()}>More posts</button>}
      {page.error && !page.next && <button className="button secondary align-start" onClick={page.retry}>Retry</button>}
    </div>
  )
}

type PeopleView = 'search' | 'followers' | 'following'
const peopleViews = { search: 'Find people', followers: 'Followers', following: 'Following' } as const
const handleHint = 'Use 3–24 letters, numbers, or underscores.'

function HandleEditor({ handle, saved }: { handle: string; saved: (value: string) => void }) {
  const [editing, setEditing] = useState(!handle)
  const [input, setInput] = useState(handle)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const value = await socialRequests.saveHandle(input)
      setInput(value.handle)
      saved(value.handle)
      setEditing(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel content-card friends-handle" aria-labelledby="your-handle">
      <div className="section-head">
        <h2 id="your-handle">Your handle</h2>
        {!editing && <button className="button quiet" onClick={() => setEditing(true)}>Edit handle</button>}
      </div>
      {editing ? <form className="form-stack" onSubmit={event => void submit(event)}>
        <p className="muted">Choose a handle to follow people. Anyone who searches for your handle can see your display name.</p>
        <div className="social-field">
          <label>Handle<input autoCapitalize="none" autoComplete="off" spellCheck={false} required value={input}
            aria-describedby="handle-hint" onChange={event => setInput(event.target.value)} placeholder="@yourhandle" /></label>
          <small id="handle-hint" className="muted">{handleHint}</small>
        </div>
        {error && <p className="negative" role="alert">{error}</p>}
        <div className="quick-actions">
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save handle'}</button>
          {handle && <button type="button" className="button quiet" disabled={busy} onClick={() => {
            setInput(handle)
            setError('')
            setEditing(false)
          }}>Cancel</button>}
        </div>
      </form> : <p><strong>@{handle}</strong></p>}
    </section>
  )
}

function PersonRow({ person, canFollow, changed }: { person: Person; canFollow: boolean; changed: () => void }) {
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)

  async function toggleFollow() {
    setBusy(true)
    try {
      await socialRequests.follow(person)
      changed()
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="list-line">
      <div className="friend-identity"><strong>{person.name}</strong><small>@{person.handle}</small></div>
      <button className={`button ${person.following ? 'secondary' : 'primary'}`}
        aria-label={`${person.following ? 'Unfollow' : 'Follow'} ${person.name}`}
        disabled={!canFollow || busy} onClick={() => void toggleFollow()}>
        {person.following ? 'Unfollow' : 'Follow'}
      </button>
    </li>
  )
}

function PeopleResults({ view, query, canFollow }: { view: PeopleView; query: string; canFollow: boolean }) {
  const path = '/social/people?view=' + view + (view === 'search' ? '&handle=' + encodeURIComponent(query) : '')
  const page = useSocialPage<Person>(path, 'after')
  return (
    <div className="friends-list">
      {page.items.length > 0 && <ul className="panel content-card friend-people">
        {page.items.map(person => <PersonRow key={person.id} person={person} canFollow={canFollow} changed={() => {
          page.updateItems(items => view === 'following'
            ? items.filter(item => item.id !== person.id)
            : items.map(item => item.id === person.id ? { ...item, following: !item.following } : item))
        }} />)}
      </ul>}
      {!page.items.length && !page.pending && !page.error && <p className="muted">
        {view === 'search' ? 'No one found with that handle.' : view === 'followers' ? 'You have no followers yet.' : 'You aren’t following anyone yet.'}
      </p>}
      {page.pending && <p className="muted" role="status">Loading people…</p>}
      {page.error && <p className="negative" role="alert">{page.error}</p>}
      {page.next && <button className="button secondary align-start" disabled={page.pending} onClick={() => void page.loadMore()}>More people</button>}
      {page.error && !page.next && <button className="button secondary align-start" onClick={page.retry}>Retry</button>}
    </div>
  )
}

function People() {
  const [handle, setHandle] = useState<string>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<PeopleView>('search')
  const [input, setInput] = useState('')
  const [search, setSearch] = useState({ query: '', count: 0 })

  useEffect(() => {
    let active = true
    setError('')
    void socialRequests.handle().then(
      value => { if (active) setHandle(value.handle) },
      (err: Error) => { if (active) setError(err.message) },
    )
    return () => { active = false }
  }, [attempt])

  return (
    <div className="friends-list">
      {handle !== undefined ? <HandleEditor handle={handle} saved={setHandle} /> : error
        ? <div><p className="negative" role="alert">{error}</p><button className="button secondary" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>
        : <p className="muted" role="status">Loading your handle…</p>}
      <div className="segment" role="group" aria-label="People views">
        {(Object.keys(peopleViews) as PeopleView[]).map(value => (
          <button key={value} aria-pressed={view === value} onClick={() => setView(value)}>{peopleViews[value]}</button>
        ))}
      </div>
      {view === 'search' && <form className="friends-search" onSubmit={event => {
        event.preventDefault()
        setSearch(previous => ({ query: input.trim(), count: previous.count + 1 }))
      }}>
        <label className="search-box"><Search size={17} aria-hidden="true" /><span className="visually-hidden">Search by handle</span>
          <input type="search" placeholder="@handle" required value={input} autoCapitalize="none" spellCheck={false}
            onChange={event => setInput(event.target.value)} />
        </label>
        <button className="button secondary">Search</button>
      </form>}
      {(view !== 'search' || search.query) && <PeopleResults key={view + ':' + search.count} view={view} query={search.query} canFollow={!!handle} />}
    </div>
  )
}

export function Friends() {
  const [params] = useSearchParams()
  const people = params.get('view') === 'people'
  return (
    <div className="page stack friends-page">
      <Heading title="Friends" detail="See the workouts people you follow choose to share." />
      <nav className="segment friends-tabs" aria-label="Friends">
        <Link to="/friends" aria-current={people ? undefined : 'page'}>Feed</Link>
        <Link to="/friends?view=people" aria-current={people ? 'page' : undefined}>People</Link>
      </nav>
      {people ? <People /> : <Feed />}
    </div>
  )
}
