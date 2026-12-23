import { useState, useEffect, useMemo } from 'react'
import { clsx } from 'clsx'
import { CheckCircle2, XCircle, CircleDashed, CalendarCheck } from 'lucide-react'
import { attendanceService } from '@/services/attendanceService'
import { sessionService } from '@/services/sessionService'
import { enrollmentService } from '@/services/enrollmentService'
import { attendanceStatus, isSessionApplicable } from '@/utils/attendance'

const fmtDate = (d) => {
  const dt = new Date(d)
  return `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`
}

/**
 * AttendancePanel — list of sessions + attendance % for a student within dateRange.
 * Props: studentId, classId, dateRange = { fromDate, toDate }
 *
 * Điểm danh tường minh: mỗi buổi là Có mặt / Vắng / Chưa điểm danh. Danh sách
 * gồm các buổi trong khoảng mà học sinh đã ở trong lớp (từ ngày vào lớp, xem
 * utils/attendance.js); mẫu số chuyên cần chỉ gồm buổi đã điểm danh.
 */
export const AttendancePanel = ({ studentId, classId, dateRange }) => {
  const { fromDate, toDate } = dateRange

  const [sessions, setSessions] = useState([])
  const [records, setRecords] = useState([])
  const [ratePct, setRatePct] = useState(null)
  const [enrollment, setEnrollment] = useState(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      sessionService.getByClass(classId),
      attendanceService.getByRange(studentId, classId, fromDate, toDate),
      attendanceService.getRateByRange(studentId, classId, fromDate, toDate),
      enrollmentService.getByClass(classId),
    ])
      .then(([allSessions, recs, rate, enrolls]) => {
        if (cancelled) return
        setSessions(allSessions.filter(s => s.date >= fromDate && s.date <= toDate))
        setRecords(recs)
        setRatePct(rate?.pct ?? null)
        setEnrollment(enrolls.find(e => e.studentId === studentId) ?? null)
      })
      .catch(() => {
        if (!cancelled) { setSessions([]); setRecords([]); setRatePct(null); setEnrollment(null) }
      })
    return () => { cancelled = true }
  }, [studentId, classId, fromDate, toDate])

  const items = useMemo(() => {
    const bySession = new Map(records.map(r => [r.sessionId, r]))
    return sessions
      .filter(s => isSessionApplicable(s.date, enrollment, bySession.has(s.id)))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(s => {
        const rec = bySession.get(s.id)
        return { id: s.id, date: s.date, status: attendanceStatus(rec), note: rec?.note ?? '' }
      })
  }, [sessions, records, enrollment])

  const present = items.filter(i => i.status === 'present').length
  const total   = items.filter(i => i.status !== null).length

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-navy-100 shadow-navy-sm p-6 flex flex-col items-center justify-center gap-2 text-center">
        <CalendarCheck size={24} className="text-navy-200" />
        <p className="text-sm text-navy-400">Chưa có dữ liệu điểm danh trong khoảng thời gian này</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-navy-100 shadow-navy-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-navy-50 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-navy-800">Điểm danh</p>
          <p className="text-xs text-navy-500">
            {present}/{total} buổi đã điểm danh
            {ratePct !== null && (
              <> — <span className={clsx('font-semibold', ratePct >= 80 ? 'text-emerald-600' : ratePct >= 60 ? 'text-amber-600' : 'text-red-600')}>{ratePct}% chuyên cần</span></>
            )}
          </p>
        </div>
        <span className={clsx(
          'text-sm font-bold px-3 py-1 rounded-full',
          ratePct === null ? 'bg-navy-50 text-navy-500'
            : ratePct >= 80 ? 'bg-emerald-100 text-emerald-700'
            : ratePct >= 60 ? 'bg-amber-100 text-amber-700'
            : 'bg-red-100 text-red-700'
        )}>
          {ratePct === null ? '—' : `${ratePct}%`}
        </span>
      </div>

      {/* Session list */}
      <div className="divide-y divide-navy-50 max-h-52 overflow-y-auto">
        {items.map(rec => (
          <div key={rec.id} className="flex items-center gap-3 px-4 py-2.5">
            {rec.status === 'present' && <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />}
            {rec.status === 'absent'  && <XCircle      size={15} className="text-red-400 shrink-0" />}
            {rec.status === null      && <CircleDashed size={15} className="text-navy-300 shrink-0" />}
            <span className="text-sm text-navy-700 flex-1">{fmtDate(rec.date)}</span>
            <span className={clsx(
              'text-xs font-medium px-2 py-0.5 rounded-full',
              rec.status === 'present' ? 'bg-emerald-50 text-emerald-700'
                : rec.status === 'absent' ? 'bg-red-50 text-red-600'
                : 'bg-navy-50 text-navy-600'
            )}>
              {rec.status === 'present' ? 'Có mặt' : rec.status === 'absent' ? 'Vắng' : 'Chưa điểm danh'}
            </span>
            {rec.status === 'absent' && rec.note && (
              <span className="text-xs text-navy-500 italic truncate max-w-[100px]" title={rec.note}>{rec.note}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
