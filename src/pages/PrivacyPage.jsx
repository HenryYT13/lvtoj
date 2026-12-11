import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import LegalNav from '../components/LegalNav';

export default function PrivacyPage() {
  const { lang } = useLang();

  if (lang === 'en') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
        <LegalNav />
        <div className="card p-6 sm:p-8 space-y-6 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <div className="inline-block px-2.5 py-0.5 mb-2 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-400">
              LEGAL DOCUMENT • PRIVACY POLICY
            </div>
            <h1 className="text-2xl font-bold text-slate-100">Privacy Policy — LVT Online Judge (LVTOJ)</h1>
            <p className="text-xs text-slate-400 mt-1">Effective Date: December 6, 2026 (Version 2026-12-06) • Applies to all users of LVTOJ</p>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">1. Scope &amp; Purpose of the Platform</h2>
            <p>
              LVT Online Judge (<strong>LVTOJ</strong>) is an educational competitive programming and algorithm training platform for students. We are committed to protecting student privacy, collecting only the minimum data necessary for learning, automated grading, security, and team mentoring.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">2. Information We Collect</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Account &amp; Identity Data:</strong> Username, optional display name, one-way encrypted password hash (bcrypt), assigned learning group role (e.g., <em>H/S đội tuyển LVT</em> or <em>Khác</em>), and account approval/moderation status.
              </li>
              <li>
                <strong>Two-Factor Authentication (2FA) Data:</strong> If you choose to enable 2FA, we store cryptographically secured base32 secrets for App 2FA (TOTP), one-way hashed emergency backup codes, and/or your Zalo Chat ID if linked via the official Zalo Bot. This data is used solely to authenticate your login sessions.
              </li>
              <li>
                <strong>Linked Google Account (Optional):</strong> If you choose to link a Google account in Settings, we store only your Google unique identifier (<code>sub</code>) and verified email address for authentication. We do not access your Google Drive, Gmail, contacts, or other Google services.
              </li>
              <li>
                <strong>Academic &amp; Submission Data:</strong> Source code submitted for problems/exams/contests, programming language, automated grading verdicts (AC, WA, TLE, RTE, CE), test pass counts, execution times, memory usage, optional profile bio (&quot;About Me&quot;), and discussion comments.
              </li>
              <li>
                <strong>Contest Proctoring Logs:</strong> During monitored official contests and examinations, the platform logs telemetry events (window focus loss, fullscreen exit, screen dimension changes, client IP address) to enforce academic integrity and prevent cheating.
              </li>
              <li>
                <strong>Browser Local Storage:</strong> We use <code>localStorage</code> strictly for essential functionality: authentication session token (<code>oj_token</code>), UI theme (<code>oj_theme</code>), language preference (<code>oj_lang_ui</code>), and unsaved code editor drafts. We do not use third-party advertising cookies or cross-site tracking.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">3. How We Use Information</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>To compile and evaluate submitted solutions inside an isolated Docker sandbox and return real-time test verdicts.</li>
              <li>To verify your identity upon login via password, Google OAuth, TOTP authenticator code, or Zalo Bot OTP.</li>
              <li>To display problem completion progress, exam scores, and contest/global leaderboards.</li>
              <li>To allow teachers and administrators to review student progress, approve registrations, approve username changes, and moderate inappropriate comments.</li>
              <li>We <strong>never sell, rent, or trade</strong> student personal information to advertisers or external commercial third parties.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">4. Data Security &amp; Isolation</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong>Password &amp; Secret Protection:</strong> Passwords and backup recovery codes are never stored in plain text; they are hashed with bcrypt or secure one-way hashing algorithms.</li>
              <li><strong>Sandboxed Execution:</strong> Submitted code is executed inside isolated, resource-limited Docker containers with strict memory, process, and time limits.</li>
              <li><strong>Team Privacy (&quot;Đội tuyển LVT&quot;):</strong> Problems, exams, and submissions restricted to the LVT Team are hidden from public lists, and source code is accessible only to the submitter and Administrators.</li>
              <li><strong>PII Stripping:</strong> Automated exam import pipelines strip student personally identifiable information (student names, exam IDs, school/class headers) before processing.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">5. Children&apos;s Privacy (&lt;16), Minors (16–17), and Unknown Age</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Children Under 16 (Law on Children 2016 &amp; Law 91/2025/QH15 Art. 24):</strong> LVTOJ may be used by students under 16 for programming education. We do <strong>not</strong> collect dates of birth or government ID documents. Under-16 accounts require self-declared parent/guardian permission acknowledgment during registration and default to a <strong>private profile</strong> (hidden from public directory). Publishing or disclosing private life/personal secrets of children aged 7+ requires consent of both the child and their legal representative.
              </li>
              <li>
                <strong>Minors Aged 16–17 (Civil Code 2015 Art. 21):</strong> Users aged 16–17 are not classified as children under the Law on Children, but remain minors under Vietnamese civil law with capacity for ordinary educational study activities. They receive full minor privacy protections and may independently exercise data-export and privacy settings.
              </li>
              <li>
                <strong>Unknown Age Accounts:</strong> Legacy or undeclared accounts are never silently treated as adults and retain privacy-protective defaults (no ad tracking, no public email exposure, private source code by default).
              </li>
              <li>
                <strong>External Processors &amp; Cross-Border Transfers:</strong> Student comments and login moderation run locally on our server. When optional features are used, data may be processed by Google OAuth (sign-in), Zalo Bot (2FA OTP), Discord (admin moderation alerts), or Groq/DeepSeek (admin-only exam PDF/test extraction after PII stripping).
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">6. Your Rights, Guardian Requests &amp; Data Retention</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong>Access &amp; Data Export:</strong> You can view your submissions, consent history, and download a full JSON export of your personal/educational data anytime in <em>Settings → Privacy &amp; Data</em>.</li>
              <li><strong>Consent Withdrawal &amp; Stop Processing:</strong> Users or legal representatives/guardians of minors may withdraw optional consent or request cessation of processing via <em>Settings → Privacy &amp; Data</em>.</li>
              <li><strong>Self-Service Account Deletion:</strong> Users may permanently delete their account and personal data in <em>Settings → Privacy &amp; Data</em> (requiring password confirmation). Automated encrypted backups rotate out within a maximum of <strong>30 days</strong>.</li>
            </ul>
          </section>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/eula" className="btn-secondary text-xs">EULA License Agreement →</Link>
            <Link to="/terms" className="btn-secondary text-xs">Terms of Service →</Link>
            <Link to="/register" className="btn-secondary text-xs">← Back to Registration</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
      <LegalNav />
      <div className="card p-6 sm:p-8 space-y-6 border-slate-800">
        <div className="border-b border-slate-800 pb-4">
          <div className="inline-block px-2.5 py-0.5 mb-2 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-400">
            VĂN BẢN PHÁP LÝ • PRIVACY POLICY
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Chính sách Quyền riêng tư (Privacy Policy) — LVTOJ</h1>
          <p className="text-xs text-slate-400 mt-1">Hiệu lực từ: 06/12/2026 (Phiên bản 2026-12-06) • Tuân thủ Luật 91/2025/QH15 &amp; Nghị định 356/2025/NĐ-CP</p>
        </div>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">1. Phạm vi &amp; Mục tiêu nền tảng</h2>
          <p>
            <strong>LVTOJ (LVT Online Judge)</strong> là nền tảng học tập, rèn luyện lập trình thuật toán và ôn thi học sinh giỏi (Tin học trẻ, Tuyển sinh 10 Chuyên, HSG THPT, Đội tuyển LVT). Chúng tôi cam kết tôn trọng quyền riêng tư của học sinh và chỉ thu thập lượng dữ liệu tối thiểu phục vụ cho việc học tập, chấm bài, bảo mật tài khoản và hướng dẫn chuyên môn.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">2. Các loại dữ liệu chúng tôi thu thập</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Thông tin tài khoản:</strong> Tên đăng nhập (<code>username</code>), tên hiển thị (tùy chọn), mật khẩu được băm một chiều (<code>bcrypt</code>), phân loại nhóm (<em>H/S đội tuyển LVT</em> hoặc <em>Khác</em>) và trạng thái phê duyệt/kiểm duyệt tài khoản.
            </li>
            <li>
              <strong>Dữ liệu Xác thực 2 bước (2FA):</strong> Nếu bạn bật xác thực hai bước, hệ thống lưu khóa bí mật base32 của ứng dụng TOTP, mã băm một chiều của các mã khôi phục dự phòng, và/hoặc định danh Zalo Chat ID nếu bạn liên kết qua Bot Zalo. Các dữ liệu này chỉ phục vụ duy nhất mục đích xác thực đăng nhập bảo mật.
            </li>
            <li>
              <strong>Liên kết tài khoản Google (Tùy chọn):</strong> Khi bạn chủ động liên kết Google trong mục <em>Cài đặt</em>, hệ thống chỉ lưu mã định danh Google (<code>sub</code>) và địa chỉ email đã xác minh để hỗ trợ đăng nhập. LVTOJ <strong>không</strong> truy cập Google Drive, Gmail, danh bạ hay bất kỳ dữ liệu riêng tư nào khác trên tài khoản Google của bạn.
            </li>
            <li>
              <strong>Dữ liệu học tập &amp; Chấm bài:</strong> Mã nguồn bài nộp (C++17 / Python 3), kết quả chấm bài (AC, WA, TLE, RTE, CE), số test đạt, thời gian thực thi, bộ nhớ sử dụng, bình luận thảo luận bài tập và nội dung giới thiệu bản thân (<em>About Me</em>).
            </li>
            <li>
              <strong>Nhật ký Giám sát Thi cử (Contest Proctor Logs):</strong> Trong các kỳ thi có giám sát, hệ thống ghi nhận thời điểm rời phòng thi, chuyển tab, thoát chế độ toàn màn hình và địa chỉ IP kết nối để đảm bảo tính công bằng học thuật.
            </li>
            <li>
              <strong>Lưu trữ cục bộ trên trình duyệt (<code>localStorage</code>):</strong> Chỉ dùng cho các chức năng thiết yếu gồm phiên đăng nhập (<code>oj_token</code>), giao diện (<code>oj_theme</code>), ngôn ngữ hiển thị (<code>oj_lang_ui</code>) và bản nháp code chưa nộp. Hệ thống không sử dụng cookie quảng cáo hay theo dõi chéo trang.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">3. Mục đích sử dụng dữ liệu</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>Biên dịch và chấm tự động mã nguồn trên máy chủ Docker Sandbox, trả về kết quả chi tiết từng test.</li>
            <li>Xác thực bảo mật phiên đăng nhập qua mật khẩu, Google OAuth, mã Authenticator TOTP hoặc mã OTP qua Zalo Bot.</li>
            <li>Lưu lịch sử luyện tập, tiến độ hoàn thành đề thi và tính điểm trên bảng xếp hạng.</li>
            <li>Hỗ trợ giáo viên / quản trị viên duyệt tài khoản mới, duyệt yêu cầu đổi username, theo dõi tiến độ đội tuyển và giữ môi trường bình luận văn minh.</li>
            <li>Chúng tôi <strong>tuyệt đối không bán, không cho thuê và không chia sẻ</strong> thông tin cá nhân của học sinh cho bên thứ ba vì mục đích thương mại hoặc quảng cáo.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">4. Bảo mật, Lưu trữ &amp; Cô lập dữ liệu</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li><strong>Bảo vệ mật khẩu &amp; Khóa bí mật:</strong> Mật khẩu và mã khôi phục dự phòng không bao giờ được lưu dạng văn bản thuần (plaintext); toàn bộ được băm bằng thuật toán an toàn một chiều.</li>
            <li><strong>Thực thi cô lập:</strong> Code của người dùng được chạy bên trong container Docker cô lập với giới hạn chặt chẽ về bộ nhớ, số tiến trình và thời gian chạy.</li>
            <li><strong>Quyền riêng tư Đội tuyển LVT:</strong> Các đề thi, bài tập và bài nộp thuộc nhóm <em>H/S đội tuyển LVT</em> được ẩn khỏi danh sách công khai; mã nguồn bài nộp chỉ hiển thị cho chính người nộp và Quản trị viên.</li>
            <li><strong>Loại bỏ thông tin cá nhân (PII):</strong> Hệ thống nhập đề tự động loại bỏ thông tin định danh thí sinh (họ tên, số báo danh, trường lớp) trước khi xử lý nội dung đề bài.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">5. Bảo vệ Dữ liệu Trẻ em (&lt;16), Người chưa thành niên (16–17) &amp; Độ tuổi chưa khai báo</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Trẻ em dưới 16 tuổi (Luật Trẻ em 2016 &amp; Điều 24 Luật 91/2025/QH15):</strong> LVTOJ có thể được học sinh dưới 16 tuổi sử dụng cho mục đích học tập lập trình. Hệ thống <strong>không</strong> thu thập ngày sinh hay giấy tờ tùy thân. Tài khoản tự khai báo dưới 16 tuổi cần xác nhận có sự đồng ý của cha mẹ/người giám hộ khi đăng ký và được mặc định đặt ở chế độ <strong>hồ sơ riêng tư</strong> (ẩn khỏi danh sách thành viên công khai). Việc công bố, tiết lộ thông tin đời sống riêng tư hoặc bí mật cá nhân của trẻ em từ đủ 07 tuổi trở lên chỉ thực hiện khi có sự đồng ý của cả trẻ em và người đại diện theo pháp luật.
            </li>
            <li>
              <strong>Người từ đủ 16 đến dưới 18 tuổi (Điều 21 Bộ luật Dân sự 2015):</strong> Nhóm tuổi này không còn là trẻ em theo Luật Trẻ em nhưng vẫn là người chưa thành niên theo pháp luật dân sự, có năng lực tự tham gia giao dịch học tập thông thường phù hợp lứa tuổi và vẫn được áp dụng đầy đủ các biện pháp bảo vệ quyền riêng tư (ẩn email Google, ẩn mã nguồn bài nộp mặc định).
            </li>
            <li>
              <strong>Tài khoản chưa rõ độ tuổi:</strong> Các tài khoản cũ hoặc chưa khai báo độ tuổi không bị mặc định coi là người thành niên và luôn được bảo vệ theo chế độ riêng tư tối thiểu.
            </li>
            <li>
              <strong>Xử lý qua bên thứ ba:</strong> Bình luận và kiểm duyệt tên đăng nhập chạy cục bộ trên máy chủ nội bộ. Các dịch vụ ngoài chỉ phát sinh khi dùng tính năng tương ứng: Google OAuth (đăng nhập), Zalo Bot (OTP 2FA), Discord (cảnh báo kiểm duyệt cho Admin), hoặc Groq/DeepSeek (chỉ dùng cho Admin tách đề/sinh test sau khi đã lọc PII).
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">6. Quyền của chủ thể dữ liệu, Người giám hộ &amp; Lưu trữ</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li><strong>Quyền truy cập &amp; Xuất dữ liệu:</strong> Bạn có thể xem lịch sử đồng ý và tải xuống toàn bộ dữ liệu cá nhân/học tập định dạng JSON bất kỳ lúc nào tại mục <em>Cài đặt → Quyền riêng tư &amp; Dữ liệu</em>.</li>
            <li><strong>Rút lại sự đồng ý &amp; Ngừng xử lý:</strong> Học sinh hoặc cha mẹ/người giám hộ hợp pháp có thể gửi yêu cầu rút lại sự đồng ý hoặc ngừng xử lý dữ liệu trực tiếp trong <em>Cài đặt → Quyền riêng tư &amp; Dữ liệu</em>.</li>
            <li><strong>Quyền tự xóa tài khoản:</strong> Bạn có thể tự thực hiện xóa vĩnh viễn tài khoản và dữ liệu cá nhân trong <em>Cài đặt</em> (yêu cầu xác thực lại mật khẩu). Các bản sao lưu dự phòng tự động sẽ hết hạn sau tối đa <strong>30 ngày</strong>.</li>
          </ul>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <Link to="/eula" className="btn-secondary text-xs">Thỏa thuận Cấp phép EULA →</Link>
          <Link to="/terms" className="btn-secondary text-xs">Điều khoản dịch vụ (TOS) →</Link>
          <Link to="/register" className="btn-secondary text-xs">← Quay lại trang Đăng ký</Link>
        </div>
      </div>
    </div>
  );
}
