/* PSCS historical results — published figures for the survey years that ran
 * before this portal existed (2022, 2023, 2024).
 *
 * SOURCES (all SOPS Hospital Survey 2.0, so directly comparable to the
 * portal's own scoring — same items, same % positive definition):
 *   2022, 2023 — AHRQ/Westat "SOPS Hospital Survey Version 2.0 Individual
 *                Hospital Feedback Report", Hospital Al-Sultan Abdullah UiTM.
 *   2024       — HASA "Patient Safety Culture Survey 2024" internal report,
 *                which also restates the 2022 and 2023 item-level figures.
 *
 * These are published, fixed numbers — they do not change, so they live in
 * code rather than the database. Survey years from 2026 onward are real
 * campaigns in `pscs_campaigns` and are read live, so no yearly edit is
 * needed here: the trend view merges this history with the DB campaigns.
 *
 * Values are "% positive" as reported, rounded to whole numbers.
 * A null means the figure was not published for that year.
 */

export interface PscsHistoryYear {
  year: number
  label: string
  respondents: number
  /** Response rate as published, e.g. 0.27. Null where not reported. */
  responseRate: number | null
  /** Composite code (matches pscs_composites.code) → % positive */
  composites: Record<string, number>
  /** Question id (matches pscs_questions.id) → % positive */
  items: Record<string, number>
  /** AHRQ "Composite Measure Average" — mean of the 10 composite scores, as published */
  compositeAverage: number
  /** D3: % who reported at least one patient safety event */
  eventsReportedPositive: number
  /** E1: % rating their unit Excellent or Very Good */
  safetyRatingPositive: number
}

export const PSCS_HISTORY: PscsHistoryYear[] = [
  {
    year: 2022,
    label: '2022',
    respondents: 301,
    responseRate: 0.27,
    composites: {
      SUPV: 71, TEAM: 79, COMM_OP: 73, REP_FREQ: 59, ORG_LEARN: 77,
      COMM_AE: 83, HSM: 51, RESP: 36, HOFF: 48, STAFF: 39,
    },
    items: {
      B1: 73, B3: 83, B2: 56,
      A1: 89, A8: 87, A9: 60,
      C4: 84, C5: 76, C6: 72, C7: 60,
      D1: 55, D2: 64,
      A4: 78, A12: 76, A14: 78,
      C1: 74, C2: 88, C3: 86,
      F1: 76, F2: 56, F3: 22,
      A10: 75, A6: 7, A7: 23, A13: 38,
      F6: 59, F4: 37, F5: 49,
      A2: 41, A3: 9, A5: 49, A11: 58,
    },
    compositeAverage: 62,
    eventsReportedPositive: 41,
    safetyRatingPositive: 37,
  },
  {
    year: 2023,
    label: '2023',
    respondents: 399,
    responseRate: 0.29,
    composites: {
      SUPV: 67, TEAM: 67, COMM_OP: 65, REP_FREQ: 48, ORG_LEARN: 78,
      COMM_AE: 80, HSM: 47, RESP: 39, HOFF: 49, STAFF: 40,
    },
    items: {
      B1: 66, B3: 75, B2: 60,
      A1: 87, A8: 90, A9: 25,
      C4: 74, C5: 69, C6: 59, C7: 58,
      D1: 47, D2: 50,
      A4: 82, A12: 73, A14: 80,
      C1: 74, C2: 88, C3: 78,
      F1: 65, F2: 48, F3: 29,
      A10: 77, A6: 6, A7: 33, A13: 41,
      F6: 44, F4: 47, F5: 58,
      A2: 40, A3: 11, A5: 52, A11: 58,
    },
    compositeAverage: 58,
    eventsReportedPositive: 35,
    safetyRatingPositive: 42,
  },
  {
    year: 2024,
    label: '2024',
    respondents: 418,
    responseRate: null,
    composites: {
      SUPV: 70, TEAM: 81, COMM_OP: 71, REP_FREQ: 50, ORG_LEARN: 80,
      COMM_AE: 84, HSM: 43, RESP: 45, HOFF: 54, STAFF: 48,
    },
    items: {
      B1: 74, B3: 82, B2: 55,
      A1: 89, A8: 88, A9: 66,
      C4: 83, C5: 77, C6: 59, C7: 64,
      D1: 43, D2: 57,
      A4: 82, A12: 78, A14: 80,
      C1: 80, C2: 90, C3: 84,
      F1: 61, F2: 47, F3: 20,
      A10: 65, A6: 32, A7: 31, A13: 50,
      F6: 61, F4: 46, F5: 54,
      A2: 56, A3: 9, A5: 61, A11: 65,
    },
    compositeAverage: 62,
    eventsReportedPositive: 36,
    safetyRatingPositive: 57,
  },
]

/** Composite display order for the trend view (weakest-first is decided at render). */
export const HISTORY_COMPOSITE_ORDER = [
  'SUPV', 'TEAM', 'COMM_OP', 'REP_FREQ', 'ORG_LEARN',
  'COMM_AE', 'HSM', 'RESP', 'HOFF', 'STAFF',
] as const

/* Caveat shown wherever the trend is displayed. The 2026 sample is ~2.6x
 * larger than any previous year and its staff mix differs, so part of any
 * movement reflects who responded rather than a change in culture. We state
 * this rather than adjusting the figures. */
export const HISTORY_CAVEAT_EN =
  'All years used SOPS Hospital Survey 2.0, so items and scoring are comparable. '
  + 'Note that respondent numbers and staff mix differ between years, so some movement '
  + 'may reflect who responded rather than a change in culture. Figures for 2022–2024 '
  + 'are taken from the published AHRQ/Westat and HASA reports.'

export const HISTORY_CAVEAT_MS =
  'Semua tahun menggunakan SOPS Hospital Survey 2.0, jadi item dan pemarkahan boleh dibandingkan. '
  + 'Ambil perhatian bahawa bilangan responden dan komposisi staf berbeza antara tahun, '
  + 'jadi sebahagian perubahan mungkin mencerminkan siapa yang menjawab dan bukan perubahan budaya. '
  + 'Angka 2022–2024 diambil daripada laporan AHRQ/Westat dan laporan HASA yang diterbitkan.'
