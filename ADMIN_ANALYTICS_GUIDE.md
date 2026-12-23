# Learnbit Analytics Guide (`/admin/analytics`)

## 1. Timezone & Date Range Presets
All time-series bucketing, daily AI counters, daily Python telemetry counters, and report intervals resolve in **IST (`Asia/Kolkata`, UTC+05:30)** inside `resolveIstDateRange()` (`src/server/admin/adminPhase03Store.ts`).

Supported presets:
- `today`
- `yesterday`
- `7d` (Last 7 days)
- `30d` (Last 30 days — default)
- `90d` (Last 90 days)
- `current_month` (Month to today in IST)
- `previous_month` (Full prior calendar month in IST)
- `custom` (Bounded IST start and end dates, max 366 days)

## 2. The 9 Analytics Views
1. **Overview**: Authoritative server KPIs (registered/verified accounts, range signups, exam attempts, unique certificate holders, pending queues).
2. **User Growth & Activity**: Daily registrations, exam starts, and certificate issuances + auth provider distribution.
3. **Learning Engagement**: Content override activity and learner volume grounded strictly in stored server records.
4. **Examination Performance**: Total/unique candidates, passed/failed/interrupted counts, pass rate %, average score %, and 5 score-band histogram (`0-49%` .. `90-100%`).
5. **Certificate Analytics**: Valid, reissued, superseded, revoked breakdown + correction approval/rejection rates.
6. **Support Operations**: Ticket status funnel, category breakdown, and student satisfaction average (when rated).
7. **Platform Usage**: Combined feature activity derived from stored telemetry buckets.
8. **Bitty AI Usage**: Daily requests/failures/rate-limits + feature bucket split (metadata only).
9. **Reliability & Errors**: Pyodide initialization success/failure and separation between student Python coding errors and platform faults.

## 3. Honest Data Coverage Policy
`buildAnalyticsReport()` explicitly returns `dataCoverage.retentionCohortsAvailable = false` with an explanatory notice when historical daily-active cohort snapshots are unavailable, avoiding synthetic/mock cohort numbers.
