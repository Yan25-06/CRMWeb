-- Điểm danh tường minh: bỏ "mặc định có mặt".
--
-- Trước đây thiếu bản ghi attendance = có mặt, nên không phân biệt được
-- "đã điểm danh, cả lớp đủ" với "chưa ai điểm danh". Từ migration này mỗi ô
-- điểm danh có 3 trạng thái:
--   present = true   → Có mặt
--   present = false  → Vắng
--   không có dòng / present IS NULL → Chưa điểm danh (không tính vào chuyên cần)
--
-- 1) `present` cho phép NULL và bỏ default false: ghi chú có thể lưu trước khi
--    giáo viên tích trạng thái mà không bị ngầm đánh "Vắng".
-- 2) Backfill: với mọi buổi TRƯỚC hôm nay, tạo bản ghi present = true cho học
--    sinh đang ở trong lớp vào ngày đó mà chưa có bản ghi — giữ nguyên số liệu
--    chuyên cần cũ (vốn tính các ô trống là có mặt). Buổi hôm nay và tương lai
--    để trống cho giáo viên tự tích.
--
-- Rollback: delete các bản ghi backfill không khả thi để phân biệt; nếu cần,
--   update attendance set present = true where present is null;
--   alter table public.attendance alter column present set default false,
--     alter column present set not null;

alter table public.attendance
  alter column present drop not null,
  alter column present drop default;

insert into public.attendance (session_id, student_id, date, present)
select s.id, e.student_id, s.date, true
from public.sessions s
join public.enrollments e on e.class_id = s.class_id
where s.date < (now() at time zone 'Asia/Ho_Chi_Minh')::date
  and (e.enrolled_at is null
       or (e.enrolled_at at time zone 'Asia/Ho_Chi_Minh')::date <= s.date)
  and (e.dropped_at is null
       or (e.dropped_at at time zone 'Asia/Ho_Chi_Minh')::date >= s.date)
on conflict (session_id, student_id) do nothing;
