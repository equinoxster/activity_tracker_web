import { expect, it } from 'vitest'
import { videoId, youtubeId, watchUrl } from './moveVideo'
import videos from './moveVideos.json'

it('resolves built-in names and honors an explicit clear', () => {
  expect(Object.keys(videos)).toHaveLength(89)
  for (const [name, id] of Object.entries(videos)) {
    expect(videoId({ name: name.toUpperCase() })).toBe(id)
    expect(youtubeId(watchUrl(id))).toBe(id)
    expect(videoId({ name, youtube_url: '' })).toBeUndefined()
  }
})

it('only embeds validated video IDs from YouTube', () => {
  const id = 'CayG6UYqL8g'
  expect(videoId({ name: 'Plank', youtube_url: 'https://youtu.be/' + id + '?si=test' })).toBe(id)
  expect(youtubeId('https://youtube.com/shorts/' + id)).toBe(id)
  expect(youtubeId('https://youtube.com.invalid/watch?v=' + id)).toBeUndefined()
  expect(youtubeId('https://youtu.be/' + id + '/abc')).toBeUndefined()
  expect(youtubeId('javascript:alert(1)')).toBeUndefined()
})
