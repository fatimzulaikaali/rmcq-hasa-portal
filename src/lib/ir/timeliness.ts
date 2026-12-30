/**
 * RCA / Internal Investigation timeliness, computed from dates.
 *
 * Previously the portal only stored the status *text* produced by formulas in
 * the IR workbook ("Internal Investigation - Submitted late", etc). That told
 * us which cases were late but never by how many days, and it meant a broken
 * formula in any future year's workbook would be imported silently.
 *
 * Everything here is derived from three dates that already exist in the
 * workbook, so the file itself needs no change:
 *
 *   date_reported    "Date Reported"    — start of the clock
 *   action_due_date  "Action Due Date"  — the deadline
 *   submission_date  "Submission Date"  — when the report was actually filed
 *
 * When those dates are missing we fall back to the workbook's status text, so
 * older rows keep working.
 */

import type { Incident } from './dashboard-helpers'

/**
 * Local copy of the status-text reader. Deliberately not imported from
 * dashboard-helpers: that module imports this one, and a cycle between them
 * is fragile under bundling.
 */
function readStatusText(s: string | null, kind: 'RCA' | 'II'): CaseState | 'N/A' {
  const lo = (s ?? '').trim().toLowerCase()
  if (!lo) return 'Unknown'
  if (kind === 'RCA' ? lo.includes('non-rca') : (lo.includes('non-internal') || lo === 'non-ii')) return 'N/A'
  if (lo.includes('overdue')) return 'Overdue'
  if (lo.includes('pending')) return 'Pending'
  if (lo.includes('on time') || lo.includes('on-time')) return 'On Time'
  if (lo.includes('late')) return 'Late'
  return 'Unknown'
}

export type CaseKind = 'RCA' | 'II'

/** Same vocabulary the dashboard already uses, so this can swap in cleanly. */
export type CaseState = 'On Time' | 'Late' | 'Overdue' | 'Pending' | 'Unknown'

export interface CaseTimeliness {
  /** False when this incident does not require this kind of investigation. */
  applicable: boolean
  state: CaseState
  /** True once the report has been submitted (on time or late). */
  submitted: boolean
  /** Days allowed: due − reported. */
  daysAllowed: number | null
  /** Days actually taken: submitted − reported. Null while outstanding. */
  daysTaken: number | null
  /** Days past the deadline at submission. Null unless submitted late. */
  daysLate: number | null
  /** Days past the deadline as of today. Null unless outstanding and overdue. */
  daysOverdue: number | null
  /** Days left before the deadline. Null unless outstanding and still in time. */
  daysRemaining: number | null
  /** Whether the state came from the dates or from the workbook's status text. */
  source: 'dates' | 'text'
}

const NA: CaseTimeliness = {
  applicable: false, state: 'Unknown', submitted: false,
  daysAllowed: null, daysTaken: null, daysLate: null,
  daysOverdue: null, daysRemaining: null, source: 'text',
}

/** Parse YYYY-MM-DD as a UTC day. Timezone-independent, like the importer. */
function day(s: string | null | undefined): number | null {
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s).trim())
  if (!m) return null
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(t) ? null : Math.floor(t / 86400000)
}

/** Today as a UTC day number. */
export function todayDay(now: Date = new Date()): number {
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000)
}

/**
 * Timeliness of one case. `today` is injectable so the figures are
 * deterministic in tests.
 */
export function caseTimeliness(
  r: Pick<Incident, 'is_rca' | 'is_ii' | 'rca_status' | 'ii_status' | 'action_due_date' | 'submission_date'> & {
    date_reported?: string | null
  },
  kind: CaseKind,
  today: number = todayDay(),
): CaseTimeliness {
  const flagged = kind === 'RCA' ? r.is_rca === 1 : r.is_ii === 1
  const text = readStatusText(kind === 'RCA' ? r.rca_status : r.ii_status, kind)

  // Not flagged and the workbook agrees it does not apply — nothing to track.
  if (!flagged && (text === 'N/A' || text === 'Unknown')) return NA

  const due = day(r.action_due_date)
  const rep = day(r.date_reported ?? null)
  const sub = day(r.submission_date)

  const daysAllowed = due !== null && rep !== null ? due - rep : null

  // Preferred path: we know the deadline, so the state follows from the dates.
  if (due !== null) {
    if (sub !== null) {
      const diff = sub - due
      return {
        applicable: true,
        state: diff > 0 ? 'Late' : 'On Time',
        submitted: true,
        daysAllowed,
        daysTaken: rep !== null ? sub - rep : null,
        daysLate: diff > 0 ? diff : null,
        daysOverdue: null,
        daysRemaining: null,
        source: 'dates',
      }
    }
    // No submission date recorded. Before calling it outstanding, check what
    // the workbook says: if its status text reports the case as submitted, we
    // believe it. Only the day counts are unavailable. Without this, a row
    // whose Submission Date column was never imported would be reported as
    // overdue even though the report was filed.
    if (text === 'On Time' || text === 'Late') {
      return {
        applicable: true,
        state: text,
        submitted: true,
        daysAllowed,
        daysTaken: null,
        daysLate: null,
        daysOverdue: null,
        daysRemaining: null,
        source: 'text',
      }
    }

    const past = today - due
    return {
      applicable: true,
      state: past > 0 ? 'Overdue' : 'Pending',
      submitted: false,
      daysAllowed,
      daysTaken: null,
      daysLate: null,
      daysOverdue: past > 0 ? past : null,
      daysRemaining: past > 0 ? null : -past,
      source: 'dates',
    }
  }

  // Fallback: no deadline recorded, so trust the workbook's status text.
  const state: CaseState = text === 'N/A' ? 'Unknown' : text
  return {
    applicable: true,
    state,
    submitted: state === 'On Time' || state === 'Late',
    daysAllowed,
    daysTaken: null,
    daysLate: null,
    daysOverdue: null,
    daysRemaining: null,
    source: 'text',
  }
}

export interface TurnaroundStats {
  kind: CaseKind
  /** Cases requiring this kind of investigation. */
  total: number
  onTime: number
  late: number
  overdue: number
  pending: number
  unknown: number
  /** Of those submitted, the share that met the deadline. */
  onTimeRate: number | null
  /** Days taken, for submitted cases. */
  takenMedian: number | null
  takenMean: number | null
  takenMax: number | null
  takenN: number
  /** Days late, for cases submitted after the deadline. */
  lateMedian: number | null
  lateMax: number | null
  lateN: number
  /** Days overdue right now, for outstanding cases past the deadline. */
  overdueMedian: number | null
  overdueMax: number | null
  /** Median of the allowed window (due − reported). */
  allowedMedian: number | null
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)
const max = (xs: number[]) => (xs.length ? Math.max(...xs) : null)

/** Aggregate timeliness across a set of incidents. */
export function turnaroundStats(
  rows: Incident[],
  kind: CaseKind,
  today: number = todayDay(),
): TurnaroundStats {
  let onTime = 0, late = 0, overdue = 0, pending = 0, unknown = 0, total = 0
  const taken: number[] = []
  const lateBy: number[] = []
  const overdueBy: number[] = []
  const allowed: number[] = []

  for (const r of rows) {
    const t = caseTimeliness(r, kind, today)
    if (!t.applicable) continue
    total++
    if (t.daysAllowed !== null) allowed.push(t.daysAllowed)
    switch (t.state) {
      case 'On Time': onTime++; break
      case 'Late':    late++;   break
      case 'Overdue': overdue++; break
      case 'Pending': pending++; break
      default:        unknown++; break
    }
    if (t.daysTaken !== null) taken.push(t.daysTaken)
    if (t.daysLate !== null) lateBy.push(t.daysLate)
    if (t.daysOverdue !== null) overdueBy.push(t.daysOverdue)
  }

  const submitted = onTime + late
  return {
    kind,
    total, onTime, late, overdue, pending, unknown,
    onTimeRate: submitted > 0 ? Math.round((onTime / submitted) * 100) : null,
    takenMedian: median(taken), takenMean: mean(taken), takenMax: max(taken), takenN: taken.length,
    lateMedian: median(lateBy), lateMax: max(lateBy), lateN: lateBy.length,
    overdueMedian: median(overdueBy), overdueMax: max(overdueBy),
    allowedMedian: median(allowed),
  }
}

/** Outstanding cases, worst first — the countdown list. */
export function outstandingCases(
  rows: Incident[],
  kind: CaseKind,
  today: number = todayDay(),
): { row: Incident; t: CaseTimeliness }[] {
  return rows
    .map((row) => ({ row, t: caseTimeliness(row, kind, today) }))
    .filter((x) => x.t.applicable && !x.t.submitted && x.t.state !== 'Unknown')
    .sort((a, b) => (b.t.daysOverdue ?? -(b.t.daysRemaining ?? 0)) - (a.t.daysOverdue ?? -(a.t.daysRemaining ?? 0)))
}
