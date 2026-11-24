# LVTOJ Frontend (React + Vite + Tailwind + Monaco Editor)

Giao diện người dùng hiện đại, tốc độ cao dành cho nền tảng lập trình thi đấu **LVT Online Judge (LVTOJ)**. Tích hợp bộ biên dịch và chấm bài Client-Side WebAssembly (WASM), trình soạn thảo Monaco Editor chuyên nghiệp, hỗ trợ công thức toán học KaTeX và hệ thống giao diện tối ưu cho học sinh ôn thi HSG / Đội tuyển.

---

## 🛠️ Công nghệ sử dụng

- **Core:** React 18, Vite, React Router v6
- **Styling:** Tailwind CSS v4, Dark Mode mặc định, hiệu ứng hoạt hoạ mượt mà (`fade-in-up`, `modal-backdrop`)
- **Code Editor:** `@monaco-editor/react` (tích hợp đầy đủ phím tắt, gợi ý code, đa dạng theme và font chữ)
- **Math & Markdown:** `react-markdown`, `remark-math`, `rehype-katex` với chuẩn công thức LaTeX
- **WASM Client Judge:**
  - Python: `Pyodide` (Web Worker)
  - C/C++17: `wasm-clang` (Clang + LLVM WebAssembly)
- **Deployment:** Vercel (Auto-deploy qua nhánh `main`)

---

## 🌟 Tính năng nổi bật

1. **Trang chi tiết bài tập & Chấm bài:**
   - Hỗ trợ xem đề bài định dạng Markdown chuẩn LaTeX.
   - Bảng hướng dẫn soạn thảo Markdown & LaTeX tương tác trực tiếp với Live Preview.
   - Chấm điểm chi tiết theo từng **Subtask** và test case.
   - **Menu Meatball (•••)** tích hợp các công cụ học tập:
     - ⭐ Yêu thích / Bỏ yêu thích bài tập.
     - 📊 Khảo sát đánh giá độ khó 3 mức: **Dễ (🟢), Trung bình (🟡), Khó (🔴)**.
     - 📝 Ghi chú cá nhân riêng tư cho từng bài toán.
     - 🔓 Kho mã nguồn AC do cộng đồng thành viên chia sẻ (tự động ẩn khi đang thi trong phòng thi).

2. **Playground thực thi code tự do:**
   - Hỗ trợ đa ngôn ngữ (C++14, C++17, C++20, C++26, Python 3).
   - Phím tắt thực thi nhanh: **`Cmd + Enter`** (trên macOS) hoặc **`Ctrl + Enter`** (trên Windows/Linux) ở cả trong trình soạn thảo lẫn ngoài ô nhập `stdin`.
   - Bảng điều khiển I/O trực quan, đo thời gian chạy và bộ nhớ chính xác.

3. **Phòng thi trực tuyến & Giám sát chống gian lận (Anti-Cheat):**
   - Chế độ khoá toàn màn hình bắt buộc (`ContestProctor.jsx`).
   - Cảnh báo và tự động nộp bài khi cố tình chuyển tab hoặc thoát toàn màn hình.
   - Ẩn bảng xếp hạng và bài nộp của người khác trong thời gian diễn ra kỳ thi.

4. **Hệ thống Thông báo & Hộp thoại In-App:**
   - 100% hộp thoại thông báo và xác nhận thao tác là giao diện in-app (`appAlert`, `appConfirm`) đồng nhất với hiệu ứng lướt êm ái `modalFadeInUp`.
   - Thông báo hệ thống quan trọng sẽ **chặn toàn màn hình** (Blocking Modal) và **lưu trữ vĩnh viễn trong Chuông thông báo 🔔** để xem lại bất cứ lúc nào.
   - Hỗ trợ xoá từng thông báo hoặc xoá toàn bộ thông báo.

5. **Khu vực Quản trị (Admin Panel):**
   - Quản lý bài tập, import đề Themis, bóc tách đề từ PDF/Word bằng OCR & AI.
   - Phân test Subtask tự động bằng AI cho từng bài hoặc toàn bộ thư viện.
   - Quản lý kỳ thi, người dùng, phê duyệt tài khoản mới, tạo mật khẩu tạm thời.
   - Phát thông báo đẩy Push Notification và quản lý lịch sử thông báo đã gửi.

---

## 📂 Cấu trúc thư mục

```
frontend/
├── src/
│   ├── api.js                   # Client gọi API backend với JWT tự động
│   ├── auth.jsx                 # Context xác thực người dùng, lưu phiên đăng nhập
│   ├── i18n.jsx                 # Hỗ trợ đa ngôn ngữ (Tiếng Việt / English)
│   ├── theme.jsx                # Quản lý theme giao diện
│   ├── index.css                # Tailwind utility classes và keyframes animation
│   ├── components/              # Các component dùng chung
│   │   ├── AppDialog.jsx        # Hộp thoại in-app thay thế alert/confirm
│   │   ├── ContestProctor.jsx   # Giám sát toàn màn hình phòng thi
│   │   ├── Navbar.jsx           # Thanh điều hướng trên cùng
│   │   ├── NotificationBell.jsx # Chuông thông báo, blocking modal, VAPID push
│   │   ├── SubmissionModal.jsx  # Xem chi tiết bài nộp & log chấm
│   │   └── ui.jsx               # Button, badge, spinner, markdown renderer
│   ├── pages/                   # Các trang chức năng chính
│   │   ├── AdminPage.jsx        # Bảng điều khiển quản trị viên
│   │   ├── ProblemDetailPage.jsx# Xem đề, soạn code, chấm bài, menu meatball
│   │   ├── PlaygroundPage.jsx   # Môi trường chạy code độc lập
│   │   ├── ContestsPage.jsx     # Danh sách kỳ thi trực tuyến
│   │   ├── ContestDetailPage.jsx# Phòng thi, làm bài, bảng xếp hạng
│   │   ├── SubmissionsPage.jsx  # Lịch sử nộp bài toàn hệ thống
│   │   └── ProfilePage.jsx      # Thống kê cá nhân, heatmap luyện tập, độ khó
│   └── wasm/                    # Web Workers biên dịch & chạy C++/Python trên trình duyệt
├── public/                      # Static assets, sw.js (Service Worker Web Push)
├── package.json                 # Cấu hình dependencies & scripts
└── vite.config.js               # Cấu hình Vite bundler & reverse proxy
```

---

## ⚙️ Cài đặt & Chạy cục bộ (Local Development)

### Yêu cầu
- Node.js (v18 trở lên)
- npm hoặc pnpm

### Các bước thực hiện

```bash
cd frontend

# 1. Cài đặt các gói phụ thuộc
npm install

# 2. Khởi động máy chủ phát triển
npm run dev
```

Truy cập trang web tại [http://localhost:5173](http://localhost:5173). Máy chủ Vite sẽ tự động proxy các request `/api/*` tới backend tại `http://localhost:8000`.

---

## 🏗️ Build & Triển khai (Production)

Để kiểm tra build trước khi đẩy lên git:

```bash
cd frontend
npm run build
```

Mỗi khi commit và push lên nhánh `main`, Vercel sẽ tự động kích hoạt tiến trình build và deploy phiên bản mới nhất lên địa chỉ: [https://oj.thetechdude.io.vn](https://oj.thetechdude.io.vn).
