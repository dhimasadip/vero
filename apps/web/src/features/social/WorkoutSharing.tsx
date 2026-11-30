import { useEffect, useState } from 'react'
import { Share2, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../../app/AppProvider'
import { Modal } from '../../components/ui'
import { APIError } from '../../lib/api/client'
import type { Workout } from '../../lib/api/types'
import { socialRequests, type WorkoutShare } from './socialApi'
import { WorkoutPostSummary } from './WorkoutPostSummary'

export function WorkoutSharing({ workout }: { workout: Workout }) {
  const { workoutPending, toast } = useApp()
  const pending = workoutPending(workout.id)
  const online = navigator.onLine
  const { id, revision } = workout
  const [preview, setPreview] = useState<WorkoutShare>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [mode, setMode] = useState<'share' | 'remove' | null>(null)
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const captionLength = [...caption].length

  useEffect(() => {
    if (!online || pending) return
    let active = true
    setLoadError('')
    setPreview(undefined)
    void socialRequests.share(id).then(
      value => { if (active) setPreview(value) },
      (err: Error) => { if (active) setLoadError(err.message) },
    )
    return () => { active = false }
  }, [id, online, pending, refresh, revision])

  async function save() {
    if (!preview || !mode || busy || pending || !online) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'share') {
        const post = await socialRequests.publish(id, caption, preview.revision)
        setPreview({ ...preview, post })
        setCaption('')
        toast('Workout shared with your followers.')
      } else {
        await socialRequests.remove(id)
        setPreview({ ...preview, post: null })
        toast('Workout post removed.')
      }
      setMode(null)
    } catch (err) {
      setError((err as Error).message)
      if (err instanceof APIError && err.status === 409) {
        setMode(null)
        setRefresh(value => value + 1)
      }
    } finally {
      setBusy(false)
    }
  }

  function open(next: 'share' | 'remove') {
    setError('')
    setMode(next)
  }

  const share = online && !pending ? preview : undefined
  const detail = pending
    ? 'Sharing is available once this workout syncs.'
    : !online
      ? 'Connect to the internet to share or manage this post.'
      : share?.post
        ? 'Shared with your followers.'
        : 'Share a workout summary with your followers.'
  return (
    <section className="panel content-card share-workout" aria-labelledby="workout-post-title">
      <div>
        <h2 id="workout-post-title">Workout post</h2>
        <p className="muted">{detail}</p>
        {online && !pending && loadError && <p className="negative" role="alert">{loadError}</p>}
        {!mode && error && <p className="negative" role="alert">{error}</p>}
      </div>
      {share?.post
        ? <button className="button quiet danger-text" onClick={() => open('remove')}><Trash2 size={17} /> Remove post</button>
        : share?.handle
          ? <button className="button secondary" onClick={() => open('share')}><Share2 size={17} /> Share workout</button>
          : share
            ? <Link to="/friends?view=people" className="button secondary">Set a handle</Link>
            : online && !pending && loadError
              ? <button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Retry</button>
              : <button className="button secondary" disabled><Share2 size={17} /> Share workout</button>}
      {mode === 'share' && preview && <Modal title="Share workout" close={() => { if (!busy) setMode(null) }}>
        <form className="form-stack" onSubmit={event => { event.preventDefault(); void save() }}>
          <WorkoutPostSummary workout={preview.workout} />
          <p className="muted">Your followers will see this summary and any caption you add.</p>
          <div className="social-field">
            <label>Caption (optional)
              <textarea value={caption} onChange={event => setCaption(event.target.value)} aria-describedby="share-caption-counter" />
            </label>
            <small id="share-caption-counter" className={captionLength > 280 ? 'negative' : 'muted'}>{captionLength} / 280</small>
          </div>
          {!online && <p className="muted">Connect to publish this workout.</p>}
          {error && <p className="negative" role="alert">{error}</p>}
          <button className="button primary wide" disabled={busy || !share || captionLength > 280}>{busy ? 'Sharing…' : 'Share with followers'}</button>
        </form>
      </Modal>}
      {mode === 'remove' && <Modal title="Remove workout post?" close={() => { if (!busy) setMode(null) }}>
        <p>The post and its likes will be removed. You can still find your workout in history.</p>
        {!online && <p className="muted">Connect to remove the post.</p>}
        {error && <p className="negative" role="alert">{error}</p>}
        <button className="button danger wide" disabled={busy || !share} onClick={() => void save()}>{busy ? 'Removing…' : 'Remove post'}</button>
      </Modal>}
    </section>
  )
}
