import { describe, expect, it } from 'vitest'
import {
  weeklyRunDistance,
  routeAttempts,
  routeTags,
  weekStart,
  bloodPressureSeries,
} from '../charts'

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

describe('bloodPressureSeries', () => {
  const readings = [
    { date: '2026-07-12', slot: 'evening', systolic: 125, diastolic: 81, pulse: 70 },
    { date: '2026-07-12', slot: 'morning', systolic: 128, diastolic: 82, pulse: 65 },
    { date: '2026-07-11', slot: 'evening', systolic: 131, diastolic: 86, pulse: null },
    { date: '2020-01-01', slot: 'morning', systolic: 140, diastolic: 90, pulse: null },
  ]

  it('orders by date then morning-before-evening', () => {
    const s = bloodPressureSeries(readings, 0)
    expect(s.labels).toEqual(['2020-01-01 am', '2026-07-11 pm', '2026-07-12 am', '2026-07-12 pm'])
    expect(s.systolic).toEqual([140, 131, 128, 125])
    expect(s.diastolic).toEqual([90, 86, 82, 81])
  })

  it('filters readings older than sinceMs', () => {
    const s = bloodPressureSeries(readings, Date.parse('2026-07-12'))
    expect(s.labels).toEqual(['2026-07-12 am', '2026-07-12 pm'])
  })
})
