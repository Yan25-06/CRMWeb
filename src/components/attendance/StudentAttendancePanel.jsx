import { useMemo, useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { clsx } from 'clsx'
import { AttendanceRingChart } from './AttendanceRingChart'
import { Badge, toast } from '@/components/ui'
import { sessionService } from '@/services/sessionService'
import { attendanceService } from '@/services/attendanceService'
import { enrollmentService } from '@/services/enrollmentService'
import { attendanceStatus, isSessionApplicable, toDateKey, todayKey } from '@/utils/attendance'

export const StudentAttendancePanel = ({ student, classId, onClose }) => {
  const [sessions, setSessions] = useState([])
  const [attendances, setAttendances] = useState([])
  const [enrollment, setEnrollment] = useState(null)

  useEffect(() => {
    if (!student?.id) return
    let cancelled = false
    Promise.all([
      sessionService.getByClass(classId),
      attendanceService.getByStudent(student.id),
      enrollmentService.getByClass(classId),
    ])
      .then(([classSessions, studentAtts, classEnrolls]) => {
        if (cancelled) return
        setSessions(classSessions)
        setAttendances(studentAtts)
        setEnrollment(classEnrolls.find(e => e.studentId === student.id) || null)
      })
      .catch(() => { if (!cancelled) toast.error('Không thể tải dữ liệu điểm danh') })
    return () => { cancelled = true }
  }, [student?.id, classId])

  // Ngày vào lớp (giờ địa phương) — không tính các buổi trước khi học viên vào lớp
  const enrolledDate = toDateKey(enrollment?.enrolledAt)

  // Lịch sử chỉ gồm các buổi áp dụng cho học viên (từ ngày vào lớp, hoặc buổi đã
  // có bản ghi tường minh). `no` giữ số thứ tự buổi theo cả lớp.
  const history = useMemo(() => {
    return sessions
      .map((session, i) => ({ session, no: sessions.length - i }))
      .map(({ session, no }) => {
        const att = attendances.find(a => a.sessionId === session.id)
        return {
          session,
          no,
          hasRecord: !!att,
          present: att?.present ?? null,  // null = chưa điểm danh
          note: att ? att.note : ''
        }
      })
      .filter(h => isSessionApplicable(h.session.date, enrollment, h.hasRecord))
  }, [sessions, attendances, enrollment])

  // Only count past sessions
  const relevantHistory = useMemo(() => {
    const today = todayKey()
    return history.filter(h => h.session.date <= today)
  }, [history])

  // Chỉ buổi đã điểm danh (có mặt/vắng) mới vào mẫu số chuyên cần.
  const presentCount = relevantHistory.filter(h => attendanceStatus(h) === 'present').length
  const unmarkedCount = relevantHistory.filter(h => attendanceStatus(h) === null).length
  const totalCount = relevantHistory.length - unmarkedCount
  const percent = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : null

  const formatDate = (isoStr) => {
    if (!isoStr) return ''
    const d = new Date(isoStr)
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  if (!student) return null

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-navy-950/40 backdrop-blur-sm z-40 animate-fade-in"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none">
        <div className={clsx(
          "bg-white shadow-navy-2xl rounded-2xl flex flex-col w-full max-w-xl max-h-[90vh] pointer-events-auto",
          "animate-scale-in"
        )}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-navy-50 flex items-center justify-between bg-white">
          <h2 className="text-lg font-display font-bold text-navy-900">{student.name}</h2>
          <button
            onClick={onClose}
            className="p-1.5 text-navy-400 hover:text-navy-700 hover:bg-navy-100 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          {/* Overview */}
          <div className="bg-navy-50 rounded-2xl p-6 flex flex-col items-center justify-center gap-3">
            <AttendanceRingChart present={presentCount} total={totalCount} size={80} />
            <div className="text-center">
              <p className="font-semibold text-navy-800">
                Tỷ lệ chuyên cần: {percent === null ? '—' : `${percent}%`}
              </p>
              <p className="text-sm text-navy-500">Đã đi học {presentCount}/{totalCount} buổi đã điểm danh</p>
              {unmarkedCount > 0 && (
                <p className="text-xs text-amber-700 mt-0.5">{unmarkedCount} buổi chưa điểm danh (không tính)</p>
              )}
              {enrolledDate && (
                <p className="text-xs text-navy-500 mt-0.5">Vào lớp từ {formatDate(enrolledDate)}</p>
              )}
            </div>
          </div>

          {/* History Table */}
          <div>
            <h3 className="text-sm font-semibold text-navy-800 mb-3 uppercase tracking-wide">
              Lịch sử điểm danh
            </h3>
            <div className="border border-navy-100 rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-navy-50/50 border-b border-navy-100">
                    <th className="px-4 py-2 font-medium text-navy-600">Buổi / Chủ đề</th>
                    <th className="px-4 py-2 font-medium text-navy-600 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-6 text-center text-navy-400">
                        Chưa có dữ liệu
                      </td>
                    </tr>
                  ) : (
                    history.map(h => (
                      <tr key={h.session.id} className="hover:bg-navy-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium text-navy-800">
                              Buổi {h.no} · {formatDate(h.session.date)}
                            </span>
                            {h.session.topic && (
                              <span className="text-xs text-navy-500 line-clamp-1">
                                {h.session.topic}
                              </span>
                            )}
                            {h.note && (
                              <span className="text-xs text-amber-600 line-clamp-1 italic">
                                Ghi chú: {h.note}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {h.present === true && <Badge variant="success">Có mặt</Badge>}
                          {h.present === false && <Badge variant="danger">Vắng</Badge>}
                          {h.present == null && <Badge variant="gray">Chưa điểm danh</Badge>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        </div>
      </div>
    </>
  )
}
