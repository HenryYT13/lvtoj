import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function PrivacyPage() {
  const { lang } = useLang();

  if (lang === 'en') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
        <div className="card p-6 sm:p-8 space-y-5 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h1 className="text-2xl font-bold text-slate-100">Privacy Policy — LVTOJ</h1>
            <p className="text-xs text-slate-400 mt-1">Last updated: November 2026</p>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">1. Information We Collect</h2>
            <p>LVTOJ only collects minimal information necessary to operate an educational online judge:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Account information:</strong> Username, optional display name, hashed password (bcrypt), and assigned group role.</li>
              <li><strong>Learning activity:</strong> Source code submissions, test verdicts, execution time, and optional user bio ("About Me").</li>
              <li><strong>Local browser storage:</strong> Authentication token, UI theme/language preference, and unsaved code drafts in <code>localStorage</code>.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">2. How We Use Information</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>To evaluate programming solutions, maintain contest/problem leaderboards, and support teachers/coaches in mentoring students.</li>
              <li>We <strong>never sell</strong> or share student personal information with third-party advertisers.</li>
              <li>Personal student identifiers are stripped before any problem statement processing.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">3. Parental / Guardian Consent</h2>
            <p>
              Students under 18 must obtain permission from a parent or legal guardian before creating an account. All new registrations require administrator approval before activation.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">4. Data Security &amp; User Rights</h2>
            <p>
              Passwords are encrypted using bcrypt. Team-restricted ("H/S đội tuyển LVT") submissions keep source code private to the submitter and administrators. You may request account or submission deletion via an administrator at any time.
            </p>
          </section>

          <div className="pt-2">
            <Link to="/register" className="btn-secondary text-xs">← Back to Registration</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
      <div className="card p-6 sm:p-8 space-y-5 border-slate-800">
        <div className="border-b border-slate-800 pb-4">
          <h1 className="text-2xl font-bold text-slate-100">Chính sách Quyền riêng tư (Privacy Policy) — LVTOJ</h1>
          <p className="text-xs text-slate-400 mt-1">Cập nhật lần cuối: Tháng 11/2026</p>
        </div>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">1. Thông tin chúng tôi thu thập</h2>
          <p>LVTOJ là nền tảng học tập &amp; rèn luyện lập trình thuật toán cho học sinh. Chúng tôi chỉ thu thập dữ liệu tối thiểu cần thiết:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Thông tin tài khoản:</strong> Tên đăng nhập (username), tên hiển thị (tùy chọn), mật khẩu đã mã hoá một chiều (bcrypt), và phân loại nhóm học tập.</li>
            <li><strong>Dữ liệu học tập:</strong> Mã nguồn bài nộp, kết quả chấm bài (verdict, thời gian chạy, số test đạt), bình luận bài tập và phần giới thiệu bản thân (About Me).</li>
            <li><strong>Lưu trữ cục bộ trên trình duyệt:</strong> Token đăng nhập, giao diện (AMOLED/White), ngôn ngữ (VI/EN) và bản nháp code lưu trong <code>localStorage</code>.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">2. Mục đích sử dụng dữ liệu</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Chấm bài tự động trong môi trường sandbox, thống kê tiến độ học tập và hiển thị bảng xếp hạng.</li>
            <li>Hỗ trợ giáo viên / quản trị viên theo dõi quá trình ôn luyện của học sinh và đội tuyển.</li>
            <li>Chúng tôi <strong>không bán, không trao đổi và không chia sẻ</strong> dữ liệu cá nhân của học sinh cho bên thứ ba vì mục đích thương mại.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">3. Sự đồng ý của Phụ huynh / Người giám hộ</h2>
          <p>
            Học sinh dưới 18 tuổi khi tạo tài khoản trên LVTOJ cần được sự đồng ý của phụ huynh hoặc người giám hộ hợp pháp. Mọi tài khoản đăng ký mới đều phải được Quản trị viên xét duyệt trước khi kích hoạt.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">4. Bảo mật &amp; Quyền của người dùng</h2>
          <p>
            Mật khẩu được mã hoá bằng bcrypt. Đối với các bài tập / đề thi thuộc khu vực Đội tuyển LVT, mã nguồn bài nộp được bảo mật riêng tư (chỉ người nộp và Quản trị viên mới xem được). Học sinh hoặc phụ huynh có quyền yêu cầu chỉnh sửa hoặc xoá tài khoản, xoá bài nộp thông qua Quản trị viên bất kỳ lúc nào.
          </p>
        </section>

        <div className="pt-2">
          <Link to="/register" className="btn-secondary text-xs">← Quay lại trang Đăng ký</Link>
        </div>
      </div>
    </div>
  );
}
