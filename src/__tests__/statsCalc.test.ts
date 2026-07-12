import { describe, expect, it } from 'vitest'
import {
  epley,
  e1rmTrend,
  movePRs,
  recentPRs,
  weeklyTonnage,
  tonnageByGroup,
  tonnageByHeight,
  pushPullRatio,
  repRangeDistribution,
  restStats,
  asymmetryTrend,
} from '../statsCalc'

const DAY = 86400000

// Local-noon anchor keeps calendar-day math stable in any test timezone.
const day0 = Date.parse('2026-07-01T12:00:00')
const at = (days: number) => day0 + days * DAY

interface EntrySpec {
  move_name?: string
  reps?: number
  weight?: number
  performed_at?: number
  side?: string
}

const workout = (startedAt: number, entries: EntrySpec[], durationS = 3600) => ({
  started_at: startedAt,
  duration_seconds: durationS,
  entries: entries.map((e, i) => ({
    move_name: 'Squat',
    reps: 5,
    weight: 100,
    performed_at: startedAt + i * 60000,
    side: 'BOTH',
    ...e,
  })),
})

describe('epley', () => {
  it('matches the spec formula weight * (1 + reps/30)', () => {
    expect(epley(100, 10)).toBeCloseTo(133.3333, 3)
    expect(epley(80, 1)).toBeCloseTo(82.6667, 3)
  })
})

describe('e1rmTrend', () => {
  it('takes the best e1RM per session over eligible sets only', () => {
    const w1 = workout(at(0), [
      { reps: 5, weight: 100 }, // 116.67
      { reps: 3, weight: 110 }, // 121
    ])
    const w2 = workout(at(2), [
      { reps: 20, weight: 100 }, // reps > 15 → excluded
      { reps: 5, weight: 0 }, // weight 0 → excluded
      { reps: 5, weight: 105 }, // 122.5
    ])
    const points = e1rmTrend([w2, w1], 'Squat')
    expect(points.length).toBe(2)
    expect(points[0][0]).toBe(at(0))
    expect(points[0][1]).toBeCloseTo(121, 3)
    expect(points[1][1]).toBeCloseTo(122.5, 3)
  })

  it('returns empty for unknown moves and empty history', () => {
    expect(e1rmTrend([], 'Squat')).toEqual([])
    expect(e1rmTrend([workout(at(0), [{}])], 'Bench')).toEqual([])
  })

  it('skips sessions with no eligible set', () => {
    const w = workout(at(0), [{ reps: 30, weight: 100 }])
    expect(e1rmTrend([w], 'Squat')).toEqual([])
  })
})

describe('movePRs', () => {
  it('reports max weight, best e1RM and max session volume', () => {
    const w1 = workout(at(0), [
      { reps: 5, weight: 100 },
      { reps: 5, weight: 100 },
    ]) // session volume 1000
    const w2 = workout(at(1), [
      { reps: 3, weight: 120 }, // e1rm 132, top weight
      { reps: 20, weight: 60 }, // ineligible for e1rm, still volume
    ]) // session volume 1560
    const prs = movePRs([w1, w2], 'Squat')
    expect(prs).not.toBeNull()
    expect(prs!.maxWeight).toBe(120)
    expect(prs!.bestE1rm).toBeCloseTo(132, 3)
    expect(prs!.maxSessionVolume).toBeCloseTo(1560, 3)
  })

  it('returns null when the move has no weighted sets', () => {
    expect(movePRs([], 'Squat')).toBeNull()
    expect(movePRs([workout(at(0), [{ weight: 0 }])], 'Squat')).toBeNull()
  })
})

describe('recentPRs', () => {
  it('emits newest-first events when an all-time max is newly set', () => {
    const w1 = workout(at(0), [{ reps: 5, weight: 100 }]) // first: weight + e1rm PRs
    const w2 = workout(at(1), [{ reps: 5, weight: 100 }]) // tie: nothing
    const w3 = workout(at(2), [{ reps: 3, weight: 105 }]) // weight PR only (e1rm 115.5 < 116.67)
    const events = recentPRs([w3, w1, w2])
    expect(events.map((e) => [e.date, e.kind])).toEqual([
      [at(2), 'weight'],
      [at(0), 'weight'],
      [at(0), 'e1rm'],
    ])
    expect(events[0].moveName).toBe('Squat')
    expect(events[0].value).toBe(105)
  })

  it('caps the list at the limit', () => {
    const w1 = workout(at(0), [{ reps: 5, weight: 100 }])
    const w2 = workout(at(1), [{ reps: 5, weight: 110 }])
    expect(recentPRs([w1, w2], 2).length).toBe(2)
  })

  it('returns empty without history', () => {
    expect(recentPRs([])).toEqual([])
  })
})

describe('weeklyTonnage', () => {
  it('sums reps*weight per week (same series as weeklyVolume)', () => {
    const w1 = workout(at(0), [{ reps: 10, weight: 50 }]) // 500
    const w2 = workout(at(1), [{ reps: 10, weight: 60 }]) // 600
    const { values } = weeklyTonnage([w1, w2], at(0), at(1))
    expect(values.reduce((a, b) => a + b, 0)).toBe(1100)
  })
})

describe('tonnage balance', () => {
  const moves = [
    { name: 'Bench', movement_group: 'PUSH', movement_height: 'UPPER' },
    { name: 'Row', movement_group: 'PULL', movement_height: 'UPPER' },
    { name: 'Squat', movement_group: 'LEGS', movement_height: 'LOWER' },
  ]
  const workouts = [
    workout(at(0), [
      { move_name: 'Bench', reps: 10, weight: 80 }, // 800 push upper
      { move_name: 'Row', reps: 10, weight: 40 }, // 400 pull upper
      { move_name: 'Squat', reps: 10, weight: 100 }, // 1000 legs lower
      { move_name: 'Mystery', reps: 10, weight: 10 }, // 100 → LEGS / LOWER defaults
    ]),
  ]

  it('splits tonnage by movement group with LEGS default', () => {
    expect(tonnageByGroup(workouts, moves, null)).toEqual({ PUSH: 800, PULL: 400, LEGS: 1100 })
  })

  it('splits tonnage by movement height with LOWER default', () => {
    expect(tonnageByHeight(workouts, moves, null)).toEqual({ UPPER: 1200, LOWER: 1100, CORE: 0 })
  })

  it('computes push:pull ratio and returns null without pull tonnage', () => {
    expect(pushPullRatio(workouts, moves, null)).toBeCloseTo(2, 5)
    expect(pushPullRatio([], moves, null)).toBeNull()
  })

  it('honours the since filter', () => {
    expect(tonnageByGroup(workouts, moves, at(1))).toEqual({ PUSH: 0, PULL: 0, LEGS: 0 })
  })
})

describe('repRangeDistribution', () => {
  it('buckets weighted sets into 1-5 / 6-12 / 13+', () => {
    const w = workout(at(0), [
      { reps: 3 },
      { reps: 5 },
      { reps: 8 },
      { reps: 12 },
      { reps: 15 },
      { reps: 20, weight: 0 }, // unweighted → ignored
      { reps: 0 }, // no reps → ignored
    ])
    expect(repRangeDistribution([w], null)).toEqual({ strength: 2, hypertrophy: 2, endurance: 1 })
  })

  it('returns zeros when empty', () => {
    expect(repRangeDistribution([], null)).toEqual({ strength: 0, hypertrophy: 0, endurance: 0 })
  })
})

describe('restStats', () => {
  it('takes the median gap under 15 min and averages sets per hour', () => {
    const w = workout(at(0), [
      { performed_at: at(0) },
      { performed_at: at(0) + 60_000 }, // 60 s gap
      { performed_at: at(0) + 180_000 }, // 120 s gap
      { performed_at: at(0) + 1_180_000 }, // 1000 s gap → ignored
    ]) // 4 sets in 3600 s → 4 sets/h
    const stats = restStats([w], null)
    expect(stats.medianRestS).toBe(90)
    expect(stats.setsPerHour).toBeCloseTo(4, 5)
  })

  it('is null-safe on sparse data', () => {
    expect(restStats([], null)).toEqual({ medianRestS: null, setsPerHour: null })
    const single = workout(at(0), [{ performed_at: at(0) }], 0)
    expect(restStats([single], null)).toEqual({ medianRestS: null, setsPerHour: null })
  })
})

describe('asymmetryTrend', () => {
  it('computes (bestLeft - bestRight) / max per session', () => {
    const w = workout(at(0), [
      { move_name: 'Split Squat', side: 'LEFT', weight: 40 },
      { move_name: 'Split Squat', side: 'LEFT', weight: 38 },
      { move_name: 'Split Squat', side: 'RIGHT', weight: 45 },
    ])
    const points = asymmetryTrend([w], 'Split Squat')
    expect(points.length).toBe(1)
    expect(points[0][1]).toBeCloseTo((40 - 45) / 45, 5)
  })

  it('skips sessions missing one side', () => {
    const w = workout(at(0), [{ move_name: 'Split Squat', side: 'LEFT', weight: 40 }])
    expect(asymmetryTrend([w], 'Split Squat')).toEqual([])
  })
})
