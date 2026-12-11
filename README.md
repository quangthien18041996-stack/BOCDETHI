# Hệ thống Bốc Đề Thi Tốt Nghiệp THPT

Ứng dụng web bốc đề thi không trùng câu giữa các đề theo cấu trúc Kỳ thi Tốt nghiệp THPT từ năm 2025 (Bộ GD&ĐT), hỗ trợ phân quyền theo từng bộ môn và kho lưu trữ đề gốc của Admin.

## Tính năng chính
- **Phân quyền tài khoản**:
  - **10 tài khoản bộ môn mặc định** (`toan`, `vatli`, `hoahoc`, `sinhhoc`, `lichsu`, `diali`, `gdktpl`, `tinhoc`, `congnghe`, `tienganh` — mật khẩu mặc định: `123`): đăng nhập chỉ thấy và thao tác đúng môn của mình.
  - **Tài khoản Admin** (`admin` / `123`): theo dõi tiến độ nạp/bốc/nộp đề của tất cả các môn, lưu trữ & xem/tải các bộ đề gốc gửi về, quản lý tài khoản và thêm môn mới.
- **Nạp ngân hàng đề mã hóa đa định dạng**: hỗ trợ Word (`.docx` — đọc cả hình ảnh nhúng, đáp án gạch chân/tô đỏ/highlight), LaTeX (`.tex` chuẩn `ex_test`), `.txt`, `.md`, `.json`. Có sẵn nút tải **file Word mẫu (`.docx`)** đúng quy tắc chuẩn 3 phần.
- **Bốc nhiều đề 1 lần — Đảm bảo 0 câu trùng lặp**:
  - Áp dụng cấu trúc chuẩn THPT 2025 (Phần I: Trắc nghiệm 4 lựa chọn, Phần II: Đúng/Sai, Phần III: Trả lời ngắn) và hỗ trợ ma trận chi tiết theo Mã chuyên đề & Mức độ (NB/TH/VD).
  - Tự động kiểm tra ngân hàng đề trước khi bốc; nếu không đủ câu cho số lượng đề yêu cầu sẽ chặn bốc và báo chi tiết từng phần bị thiếu.
- **Xuất đề & Gửi về Admin**: xuất từng đề Word (`.docx` giữ nguyên hình ảnh), gói `.zip` tất cả đề + bảng đáp án, in/lưu PDF, và gửi bộ đề gốc trực tiếp về Kho lưu trữ Admin.

## Cài đặt & Chạy ứng dụng

```bash
npm install
npm start
```

Mở trình duyệt tại: `http://localhost:3005`
