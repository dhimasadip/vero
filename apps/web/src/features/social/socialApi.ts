import { api } from '../../lib/api/client'

export interface Person {
  id: string
  handle: string
  name: string
  following: boolean
}

export interface WorkoutSummary {
  name: string
  day: string
  minutes: number
  completedSets: number
}

export interface Reaction {
  liked: boolean
  likeCount: number
}

export interface Post extends Reaction {
  id: string
  author: Person
  workout: WorkoutSummary
  caption: string
  createdAt: string
}

export interface WorkoutShare {
  handle: string
  workout: WorkoutSummary
  revision: number
  post: Post | null
}

export interface SocialPage<T> {
  items: T[]
  next: string
}

export const socialRequests = {
  handle: () => api<{ handle: string }>('/social/handle'),
  saveHandle: (handle: string) => api<{ handle: string }>('/social/handle', { handle }, 'PUT'),
  follow: (person: Person) => api('/social/following/' + person.id, {}, person.following ? 'DELETE' : 'PUT'),
  like: (postID: string, liked: boolean) => api<Reaction>('/social/posts/' + postID + '/like', {}, liked ? 'PUT' : 'DELETE'),
  share: (id: string) => api<WorkoutShare>('/social/workouts/' + id),
  publish: (id: string, caption: string, revision: number) => api<Post>('/social/workouts/' + id, { caption, revision }, 'PUT'),
  remove: (id: string) => api('/social/workouts/' + id, {}, 'DELETE'),
}
