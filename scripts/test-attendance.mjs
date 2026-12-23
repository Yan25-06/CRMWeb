import assert from 'node:assert/strict'
import {
  toDateKey, dateKeyToISO, isSessionApplicable, summarizeAttendance, attendanceStatus,
} from '../src/utils/attendance.js'

let passed = 0
const test = (name, fn) => { fn(); passed++; console.log('  ✓', name) }

// 8 buổi cũ (tháng 10) + 2 buổi sau khi học sinh vào lớp (tháng 11)
const sessions = [
  ...Array.from({ length: 8 }, (_, i) => ({ id: `old${i + 1}`, date: `2026-10-${String(i * 3 + 1).padStart(2, '0')}` })),
  { id: 'new1', date: '2026-11-05' },
  { id: 'new2', date: '2026-11-08' },
]
const lateEnroll = { enrolledAt: new Date(2026, 10, 3, 9, 30).toISOString(), droppedAt: null }

test('toDateKey: giữ nguyên chuỗi ngày', () => {
  assert.equal(toDateKey('2026-11-03'), '2026-11-03')
})

test('toDateKey: ISO → ngày theo giờ địa phương', () => {
  assert.equal(toDateKey(new Date(2026, 10, 3, 0, 15).toISOString()), '2026-11-03')
  assert.equal(toDateKey(new Date(2026, 10, 3, 23, 50).toISOString()), '2026-11-03')
})

test('toDateKey: giá trị rỗng/hỏng → null', () => {
  assert.equal(toDateKey(null), null)
  assert.equal(toDateKey('abc'), null)
})

test('dateKeyToISO: ngày khác hôm nay → 00:00 địa phương, đọc lại đúng ngày', () => {
  assert.equal(toDateKey(dateKeyToISO('2026-10-01')), '2026-10-01')
})

test('isSessionApplicable: buổi trước ngày vào lớp → không áp dụng', () => {
  assert.equal(isSessionApplicable('2026-11-02', lateEnroll), false)
})

test('isSessionApplicable: buổi đúng ngày vào lớp → áp dụng', () => {
  assert.equal(isSessionApplicable('2026-11-03', lateEnroll), true)
})

test('isSessionApplicable: có bản ghi tường minh → luôn áp dụng', () => {
  assert.equal(isSessionApplicable('2026-10-01', lateEnroll, true), true)
})

test('isSessionApplicable: sau ngày nghỉ → không áp dụng; đúng ngày nghỉ vẫn áp dụng', () => {
  const dropped = { enrolledAt: '2026-10-01', droppedAt: new Date(2026, 9, 10, 15).toISOString() }
  assert.equal(isSessionApplicable('2026-10-10', dropped), true)
  assert.equal(isSessionApplicable('2026-10-11', dropped), false)
})

test('isSessionApplicable: không có enrollment → áp dụng', () => {
  assert.equal(isSessionApplicable('2026-10-01', null), true)
})

test('summarizeAttendance: vào lớp sau 8 buổi, vắng cả 2 buổi sau → 0/2, không phải 8/10', () => {
  const recs = new Map([['new1', { present: false }], ['new2', { present: false }]])
  const r = summarizeAttendance(sessions, lateEnroll, id => recs.get(id))
  assert.equal(r.total, 2)
  assert.equal(r.present, 0)
  assert.equal(r.rate, 0)
  assert.deepEqual(r.absentDates, ['2026-11-05', '2026-11-08'])
})

test('summarizeAttendance: thiếu bản ghi = chưa điểm danh, không tính vào chuyên cần', () => {
  const r = summarizeAttendance(sessions, lateEnroll, () => undefined)
  assert.equal(r.total, 0)
  assert.equal(r.present, 0)
  assert.equal(r.unmarked, 2)
  assert.equal(r.rate, null)
})

test('summarizeAttendance: bản ghi chỉ có ghi chú (present null) = chưa điểm danh', () => {
  const recs = new Map([['new1', { present: true }], ['new2', { present: null, note: 'Đến muộn?' }]])
  const r = summarizeAttendance(sessions, lateEnroll, id => recs.get(id))
  assert.equal(r.total, 1)
  assert.equal(r.unmarked, 1)
  assert.equal(r.rate, 1)
})

test('summarizeAttendance: 1 có mặt + 1 vắng + buổi chưa điểm danh → 50%', () => {
  const recs = new Map([['new1', { present: true }], ['new2', { present: false }]])
  const r = summarizeAttendance(
    [...sessions, { id: 'new3', date: '2026-11-12' }], lateEnroll, id => recs.get(id)
  )
  assert.equal(r.total, 2)
  assert.equal(r.absent, 1)
  assert.equal(r.unmarked, 1)
  assert.equal(r.rate, 0.5)
})

test('attendanceStatus: true/false/null/undefined', () => {
  assert.equal(attendanceStatus({ present: true }), 'present')
  assert.equal(attendanceStatus({ present: false }), 'absent')
  assert.equal(attendanceStatus({ present: null }), null)
  assert.equal(attendanceStatus(undefined), null)
})

test('summarizeAttendance: bản ghi cũ trước ngày vào lớp vẫn được tính', () => {
  const recs = new Map([['old8', { present: true }], ['new1', { present: true }]])
  const r = summarizeAttendance(sessions, lateEnroll, id => recs.get(id))
  assert.equal(r.total, 2)
  assert.equal(r.unmarked, 1)  // new2 áp dụng nhưng chưa điểm danh
})

test('summarizeAttendance: không có buổi áp dụng → rate null', () => {
  const r = summarizeAttendance(sessions.slice(0, 8), lateEnroll, () => undefined)
  assert.equal(r.total, 0)
  assert.equal(r.rate, null)
})

test('summarizeAttendance: học sinh từ đầu khóa → mọi buổi áp dụng (đều chưa điểm danh)', () => {
  const r = summarizeAttendance(sessions, { enrolledAt: '2026-09-01' }, () => undefined)
  assert.equal(r.unmarked, 10)
  assert.equal(r.total, 0)
})

console.log(`\n${passed} test passed`)
