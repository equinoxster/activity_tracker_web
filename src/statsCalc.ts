// Pure statistics computations for the expanded Stats/Measurements pages.
// Formulas follow docs/superpowers/specs/2026-07-12-stats-expansion-design.md
// (normative) and mirror the Android app's StatsMath. Parameter types are
// structural subsets of the contract types so the helpers stay testable with
// lean fixtures (same convention as charts.ts).

import type { Move } from './types'

export { weeklyVolume as weeklyTonnage } from './charts'

const DAY_MS = 86400000

// ── shared structural inputs ────────────────────────────────────────────────

export interface StatsEntry {
  move_name: string
  reps: number
  weight: number
  performed_at?: number
  side?: string
}

export interface StatsWorkout {
  started_at: number
  duration_seconds?: number
  entries: StatsEntry[]
}

type MoveMeta = Pick<Move, 'name' | 'movement_group' | 'movement_height'>

const inRange = (startedAt: number, sinceMs: number | null): boolean => !sinceMs || startedAt >= sinceMs

/** Eligible for e1RM per the spec: a weighted set of 1–15 reps. */
const e1rmEligible = (e: StatsEntry): boolean => e.weight > 0 && e.reps >= 1 && e.reps <= 15

// ── strength ────────────────────────────────────────────────────────────────

/** Epley estimated 1RM: weight × (1 + reps/30). */
export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30)
}

/** Best e1RM per session for one move, ascending [startedAt, e1rm] pairs. */
export function e1rmTrend(workouts: StatsWorkout[], moveName: string): Array<[number, number]> {
  const points: Array<[number, number]> = []
  for (const w of workouts) {
    const values = w.entries
      .filter((e) => e.move_name === moveName && e1rmEligible(e))
      .map((e) => epley(e.weight, e.reps))
    if (values.length) points.push([w.started_at, Math.max(...values)])
  }
  points.sort((a, b) => a[0] - b[0])
  return points
}

export interface MovePRs {
  maxWeight: number
  bestE1rm: number | null
  maxSessionVolume: number
}

/** All-time PRs for one move; null when it has no weighted sets. */
export function movePRs(workouts: StatsWorkout[], moveName: string): MovePRs | null {
  let maxWeight = 0
  let bestE1rm: number | null = null
  let maxSessionVolume = 0
  for (const w of workouts) {
    let sessionVolume = 0
    for (const e of w.entries) {
      if (e.move_name !== moveName || e.weight <= 0) continue
      sessionVolume += e.reps * e.weight
      if (e.weight > maxWeight) maxWeight = e.weight
      if (e1rmEligible(e)) {
        const v = epley(e.weight, e.reps)
        if (bestE1rm === null || v > bestE1rm) bestE1rm = v
      }
    }
    if (sessionVolume > maxSessionVolume) maxSessionVolume = sessionVolume
  }
  if (maxWeight <= 0) return null
  return { maxWeight, bestE1rm, maxSessionVolume }
}

export interface PrEvent {
  date: number
  moveName: string
  kind: 'weight' | 'e1rm'
  value: number
}

/**
 * Newest-first PR events: one per session/move/kind whenever the per-move
 * all-time max weight or e1RM is newly set (the first entry counts).
 */
export function recentPRs(workouts: StatsWorkout[], limit = 10): PrEvent[] {
  return allPrEvents(workouts).sort((a, b) => b.date - a.date).slice(0, limit)
}

function allPrEvents(workouts: StatsWorkout[]): PrEvent[] {
  const events: PrEvent[] = []
  const maxWeight = new Map<string, number>()
  const maxE1rm = new Map<string, number>()
  const chronological = [...workouts].sort((a, b) => a.started_at - b.started_at)
  for (const w of chronological) {
    const sessionWeight = new Map<string, number>()
    const sessionE1rm = new Map<string, number>()
    for (const e of w.entries) {
      if (e.weight > 0 && e.weight > (sessionWeight.get(e.move_name) ?? 0)) {
        sessionWeight.set(e.move_name, e.weight)
      }
      if (e1rmEligible(e)) {
        const v = epley(e.weight, e.reps)
        if (v > (sessionE1rm.get(e.move_name) ?? 0)) sessionE1rm.set(e.move_name, v)
      }
    }
    for (const [move, value] of sessionWeight) {
      const prev = maxWeight.get(move)
      if (prev === undefined || value > prev) {
        maxWeight.set(move, value)
        events.push({ date: w.started_at, moveName: move, kind: 'weight', value })
      }
    }
    for (const [move, value] of sessionE1rm) {
      const prev = maxE1rm.get(move)
      if (prev === undefined || value > prev) {
        maxE1rm.set(move, value)
        events.push({ date: w.started_at, moveName: move, kind: 'e1rm', value })
      }
    }
  }
  return events
}

function tonnageBy(
  workouts: StatsWorkout[],
  moves: MoveMeta[],
  sinceMs: number | null,
  keyOf: (m: MoveMeta | undefined) => string,
  buckets: string[],
): Record<string, number> {
  const byName = new Map(moves.map((m) => [m.name.toLowerCase(), m]))
  const out: Record<string, number> = Object.fromEntries(buckets.map((b) => [b, 0]))
  for (const w of workouts) {
    if (!inRange(w.started_at, sinceMs)) continue
    for (const e of w.entries) {
      if (e.weight <= 0 || e.reps <= 0) continue
      const key = keyOf(byName.get(e.move_name.toLowerCase()))
      out[key] = (out[key] || 0) + e.reps * e.weight
    }
  }
  return out
}

/** Tonnage split by movement group; unknown moves default to LEGS (groupComposition idiom). */
export function tonnageByGroup(
  workouts: StatsWorkout[],
  moves: MoveMeta[],
  sinceMs: number | null,
): Record<string, number> {
  return tonnageBy(workouts, moves, sinceMs, (m) => m?.movement_group || 'LEGS', ['PUSH', 'PULL', 'LEGS'])
}

/** Tonnage split by movement height; unknown moves default to LOWER (move-editor default). */
export function tonnageByHeight(
  workouts: StatsWorkout[],
  moves: MoveMeta[],
  sinceMs: number | null,
): Record<string, number> {
  return tonnageBy(workouts, moves, sinceMs, (m) => m?.movement_height || 'LOWER', ['UPPER', 'LOWER', 'CORE'])
}

/** pushTonnage / pullTonnage in range; null when there is no pull tonnage. */
export function pushPullRatio(workouts: StatsWorkout[], moves: MoveMeta[], sinceMs: number | null): number | null {
  const groups = tonnageByGroup(workouts, moves, sinceMs)
  const pull = groups.PULL || 0
  if (pull <= 0) return null
  return (groups.PUSH || 0) / pull
}

export interface RepRanges {
  strength: number
  hypertrophy: number
  endurance: number
}

/** Weighted-set counts in the 1–5 / 6–12 / 13+ rep ranges. */
export function repRangeDistribution(workouts: StatsWorkout[], sinceMs: number | null): RepRanges {
  const out: RepRanges = { strength: 0, hypertrophy: 0, endurance: 0 }
  for (const w of workouts) {
    if (!inRange(w.started_at, sinceMs)) continue
    for (const e of w.entries) {
      if (e.weight <= 0 || e.reps < 1) continue
      if (e.reps <= 5) out.strength++
      else if (e.reps <= 12) out.hypertrophy++
      else out.endurance++
    }
  }
  return out
}

export interface RestStats {
  medianRestS: number | null
  setsPerHour: number | null
}

/**
 * Median rest between consecutive sets (gaps ≥ 15 min ignored) and average
 * sets-per-hour across workouts in range.
 */
export function restStats(workouts: StatsWorkout[], sinceMs: number | null): RestStats {
  const gaps: number[] = []
  const setRates: number[] = []
  for (const w of workouts) {
    if (!inRange(w.started_at, sinceMs)) continue
    const times = w.entries
      .map((e) => e.performed_at)
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t) && t > 0)
      .sort((a, b) => a - b)
    for (let i = 1; i < times.length; i++) {
      const gapS = (times[i] - times[i - 1]) / 1000
      if (gapS < 900) gaps.push(gapS)
    }
    const durationS = w.duration_seconds ?? 0
    if (durationS > 0 && w.entries.length) setRates.push(w.entries.length / (durationS / 3600))
  }
  return {
    medianRestS: median(gaps),
    setsPerHour: setRates.length ? setRates.reduce((a, b) => a + b, 0) / setRates.length : null,
  }
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Per-session unilateral imbalance for one move:
 * (bestLeft − bestRight) / max(bestLeft, bestRight), ascending pairs.
 */
export function asymmetryTrend(workouts: StatsWorkout[], moveName: string): Array<[number, number]> {
  const points: Array<[number, number]> = []
  for (const w of workouts) {
    let bestLeft = 0
    let bestRight = 0
    for (const e of w.entries) {
      if (e.move_name !== moveName || e.weight <= 0) continue
      if (e.side === 'LEFT' && e.weight > bestLeft) bestLeft = e.weight
      if (e.side === 'RIGHT' && e.weight > bestRight) bestRight = e.weight
    }
    if (bestLeft > 0 && bestRight > 0) {
      points.push([w.started_at, (bestLeft - bestRight) / Math.max(bestLeft, bestRight)])
    }
  }
  points.sort((a, b) => a[0] - b[0])
  return points
}
