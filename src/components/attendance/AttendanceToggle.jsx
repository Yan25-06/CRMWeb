import { clsx } from 'clsx'

// Ô điểm danh 3 trạng thái: `present` = true (Có mặt) | false (Vắng) |
// null/undefined (Chưa điểm danh — cả hai nút để trống). Không có trạng thái
// mặc định: giáo viên phải tự bấm. Bấm lại nút đang chọn không đổi gì.
const OPTIONS = [
  {
    value: true,
    label: 'Có mặt',
    active: 'bg-emerald-600 text-white border-emerald-600',
    idle: 'text-navy-600 hover:bg-emerald-50 hover:text-emerald-700',
  },
  {
    value: false,
    label: 'Vắng',
    active: 'bg-red-600 text-white border-red-600',
    idle: 'text-navy-600 hover:bg-red-50 hover:text-red-700',
  },
]

export const AttendanceToggle = ({ present, onChange, disabled }) => (
  <div
    role="radiogroup"
    aria-label="Điểm danh"
    className={clsx(
      'inline-flex rounded-full border border-navy-200 bg-white p-0.5',
      disabled && 'opacity-60'
    )}
  >
    {OPTIONS.map(opt => {
      const selected = present === opt.value
      return (
        <button
          key={opt.label}
          type="button"
          role="radio"
          aria-checked={selected}
          disabled={disabled}
          onClick={() => { if (!selected) onChange(opt.value) }}
          className={clsx(
            'pressable px-3 py-1 rounded-full border border-transparent text-xs font-semibold whitespace-nowrap select-none',
            selected ? opt.active : opt.idle,
            disabled && 'cursor-not-allowed hover:bg-transparent'
          )}
        >
          {opt.label}
        </button>
      )
    })}
  </div>
)
