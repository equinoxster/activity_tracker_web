import { describe, expect, it } from 'vitest'
import { weeklyRunDistance, routeAttempts, routeTags, weekStart } from '../charts'

const run = (startedAt, distanceM, tag = '') => ({
  started_at: startedAt,
  distance_m: distanceM,
  duration_s: 1800,
  route_tag: tag,
})

describe('run chart helpers', () => {
  it('buckets weekly distance in km with one decimal', () => {
    const monday = weekStart(Date.parse('2026-07-08T12:00:00'))
    const runs = [run(monday + 1000, 5210), run(monday + 86400000, 3100)]
    const { labels, values } = weeklyRunDistance(runs, monday, monday + 2 * 86400000)
    expect(labels.length).toBe(1)
    expect(values[0]).toBeCloseTo(8.3, 5)
  })

  it('returns empty series without runs', () => {
    expect(weeklyRunDistance([], null, Date.now())).toEqual({ labels: [], values: [] })
  })

  it('filters route attempts case-insensitively and sorts ascending', () => {
    const runs = [run(3000, 5000, 'Lake Loop'), run(1000, 5000, 'lake loop'), run(2000, 5000, 'other')]
    const attempts = routeAttempts(runs, 'LAKE LOOP')
    expect(attempts.map((a) => a.started_at)).toEqual([1000, 3000])
  })

  it('dedupes route tags keeping the first spelling', () => {
    const runs = [run(1, 1, 'Lake Loop'), run(2, 1, 'lake loop'), run(3, 1, 'commute'), run(4, 1, '')]
    expect(routeTags(runs)).toEqual(['commute', 'Lake Loop'])
  })
})
