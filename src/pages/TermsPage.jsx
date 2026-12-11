import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import LegalNav from '../components/LegalNav';

export default function TermsPage() {
  const { lang } = useLang();

  if (lang === 'en') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
        <LegalNav />
        <div className="card p-6 sm:p-8 space-y-6 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <div className="inline-block px-2.5 py-0.5 mb-2 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-400">
              LEGAL DOCUMENT • TERMS OF SERVICE
            </div>
            <h1 className="text-2xl font-bold text-slate-100">Terms of Service (TOS)</h1>
            <p className="text-xs text-slate-400 mt-1">
              Effective Date: November 2026 • Platform: LVT Online Judge (LVTOJ)
            </p>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">1. Acceptance of Terms</h2>
            <p>
              Welcome to <strong>LVT Online Judge (LVTOJ)</strong>. By creating an account, browsing problem statements, taking exams, or utilizing any feature of LVTOJ, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service, our End User License Agreement (EULA), and our Privacy Policy.
            </p>
            <p>
              If you do not agree to these terms, you must discontinue using LVTOJ immediately.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">2. Account Registration, Approval &amp; Security</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Eligibility &amp; Age Groups:</strong> LVTOJ is an educational programming platform open to students, teachers, and learners. Users <strong>under 16</strong> must confirm parent or legal guardian permission before registering; users aged <strong>16–17</strong> have independent capacity for ordinary educational study under the Vietnamese Civil Code 2015 while retaining minor privacy protections.
              </li>
              <li>
                <strong>Admin Verification:</strong> To maintain a clean and safe learning environment, newly registered accounts are subject to manual review and approval by an Administrator before full access is granted.
              </li>
              <li>
                <strong>Single Active Session:</strong> To prevent account sharing during exams, LVTOJ enforces a single active session policy; logging into a new device automatically invalidates earlier sessions.
              </li>
              <li>
                <strong>Two-Factor Authentication (2FA):</strong> Users are strongly encouraged to enable Two-Factor Authentication via standard TOTP Authenticator apps (Google Authenticator, Microsoft Authenticator, Authy) or Zalo Bot OTP to protect their account credentials.
              </li>
              <li>
                <strong>Responsibility:</strong> You are solely responsible for maintaining the confidentiality of your login credentials and for all actions taken under your account.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">3. Academic Integrity &amp; Contest Fair Play</h2>
            <p>
              LVTOJ upholds the highest standards of academic honesty. During official contests, mock competitions, and team evaluations:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>No Plagiarism:</strong> Solutions must be your own work. Copying code from other participants, searching internet forums for matching test inputs, or sharing code during an active contest is strictly forbidden.
              </li>
              <li>
                <strong>Automated Proctoring (Contest Proctor):</strong> When participating in monitored contests, students must remain in fullscreen mode. Tab switching, screen blurring, and copy/paste actions are monitored. Excessive violations may trigger automated suspension from the contest.
              </li>
              <li>
                <strong>No Solution Leaks:</strong> Discussing problem solutions, test cases, or hints in public channels (including Discord, Zalo, or Facebook groups) before the contest has concluded is prohibited.
              </li>
              <li>
                <strong>Penalties:</strong> Violations will result in immediate disqualification, cancellation of submissions, deduction of ranking points, and potential suspension or permanent ban.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">4. Community Guidelines &amp; Discussion Conduct</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Respectful Interactions:</strong> Comments under problems must be civil, constructive, and free of insults, profanity, harassment, or discriminatory language.
              </li>
              <li>
                <strong>No Spoilers in General Comments:</strong> Please do not paste complete solution code in public problem comment sections; use the designated &quot;Share AC Code&quot; feature instead.
              </li>
              <li>
                <strong>Automated &amp; Human Moderation:</strong> All user-generated text is processed by automated moderation filters and subject to admin review. Violating comments will be hidden and the author may be temporarily muted.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">5. Sandboxed Code Execution &amp; Resource Limits</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Isolated Environment:</strong> Code submitted to LVTOJ is compiled and executed inside sandboxed containers with strict CPU, memory, and wall-clock time limits.
              </li>
              <li>
                <strong>Fair Use:</strong> Submitting repeated infinite loops, fork bombs, or deliberate attempts to overwhelm judging queues is prohibited and monitored in real-time.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">6. Account Suspension &amp; Deletion</h2>
            <p>
              LVTOJ administrators reserve the right to suspend or terminate any user account without prior notice if the user violates these Terms of Service. Users may also request voluntary account deletion at any time by contacting the administration.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">7. Modifications to Terms</h2>
            <p>
              We may revise these Terms of Service from time to time. Material changes will be announced on the platform. Continued use of LVTOJ after revisions take effect constitutes acceptance of the new terms.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">8. Governing Law</h2>
            <p>
              These Terms of Service are governed by and construed in accordance with the laws of the Socialist Republic of Vietnam.
            </p>
          </section>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/eula" className="btn-secondary text-xs">EULA License Agreement →</Link>
            <Link to="/privacy" className="btn-secondary text-xs">Privacy Policy →</Link>
            <Link to="/problems" className="btn-secondary text-xs">Problems</Link>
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
            VĂN BẢN PHÁP LÝ • TERMS OF SERVICE
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Điều khoản Dịch vụ (Terms of Service)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Hiệu lực từ: Tháng 11/2026 • Nền tảng: LVT Online Judge (LVTOJ)
          </p>
        </div>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">1. Chấp thuận Điều khoản</h2>
          <p>
            Chào mừng bạn đến với <strong>LVT Online Judge (LVTOJ)</strong>. Bằng việc đăng ký tài khoản, đăng nhập, nộp bài tập, tham gia các kỳ thi hoặc sử dụng bất kỳ dịch vụ nào trên hệ thống, bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ toàn bộ các Điều khoản Dịch vụ này, Thỏa thuận Cấp phép EULA và Chính sách Quyền riêng tư của chúng tôi.
          </p>
          <p>
            Nếu bạn không đồng ý với bất kỳ điều khoản nào, vui lòng ngưng sử dụng nền tảng LVTOJ.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">2. Đăng ký Tài khoản, Phê duyệt &amp; Bảo mật</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Độ tuổi &amp; Người giám hộ:</strong> LVTOJ là nền tảng giáo dục lập trình dành cho học sinh và người học. Học sinh <strong>dưới 16 tuổi</strong> khi đăng ký cần xác nhận có sự đồng ý của cha mẹ hoặc người giám hộ hợp pháp; người từ đủ <strong>16 đến dưới 18 tuổi</strong> có năng lực tự tham gia hoạt động học tập thông thường theo Bộ luật Dân sự 2015 và vẫn được áp dụng các biện pháp bảo vệ người chưa thành niên.
            </li>
            <li>
              <strong>Kiểm duyệt Tài khoản mới:</strong> Để đảm bảo môi trường học đường an toàn, tài khoản mới tạo sẽ ở trạng thái chờ Quản trị viên duyệt trước khi có thể đăng nhập và nộp bài.
            </li>
            <li>
              <strong>Chính sách Phiên duy nhất (Single Session):</strong> Mỗi tài khoản chỉ được duy trì 1 phiên đăng nhập hoạt động tại một thời điểm; khi đăng nhập trên thiết bị mới, phiên cũ sẽ tự động bị đăng xuất nhằm chống gian lận dùng chung tài khoản.
            </li>
            <li>
              <strong>Xác thực 2 bước (2FA):</strong> Người dùng được khuyến khích kích hoạt tính năng 2FA bằng ứng dụng Authenticator (Google Authenticator, Authy, v.v.) hoặc nhận mã OTP qua Zalo Bot để tối đa hóa an toàn tài khoản.
            </li>
            <li>
              <strong>Trách nhiệm bảo mật:</strong> Bạn có trách nhiệm bảo mật mật khẩu, mã khôi phục dự phòng và thiết bị của mình. Mọi thao tác được thực hiện từ tài khoản của bạn được coi là do chính bạn thực hiện.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">3. Liêm chính Học thuật &amp; Quy chế Thi cử (Fair Play)</h2>
          <p>
            LVTOJ đặc biệt đề cao sự trung thực trong học tập và rèn luyện. Trong các kỳ thi chính thức, kỳ thi thử hoặc bài kiểm tra đội tuyển:
          </p>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Tuyệt đối không sao chép (Anti-Plagiarism):</strong> Toàn bộ mã nguồn nộp lên phải do chính thí sinh tự suy nghĩ và viết. Nghiêm cấm hành vi chép code của thí sinh khác, tìm kiếm lời giải trên Internet hoặc chia sẻ bài giải trong thời gian kỳ thi đang diễn ra.
            </li>
            <li>
              <strong>Giám sát Thi cử (Contest Proctor):</strong> Khi tham gia phòng thi, thí sinh bắt buộc giữ chế độ toàn màn hình. Mọi hành vi chuyển tab, thoát toàn màn hình, bật công cụ kiểm tra (Inspect Element/DevTools) đều được ghi nhận vào nhật ký vi phạm.
            </li>
            <li>
              <strong>Bảo mật Đề thi:</strong> Tuyệt đối không phát tán đề bài, test cases hoặc thảo luận hướng giải trên các hội nhóm mạng xã hội (Facebook, Discord, Zalo) khi kỳ thi chưa kết thúc.
            </li>
            <li>
              <strong>Chế tài xử phạt:</strong> Vi phạm liêm chính học thuật sẽ bị hủy toàn bộ kết quả thi, trừ điểm xếp hạng, thông báo cho giáo viên quản lý hoặc khóa tài khoản vĩnh viễn.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">4. Chuẩn mực Trao đổi &amp; Bình luận Cộng đồng</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Văn minh &amp; Tôn trọng:</strong> Bình luận dưới các bài tập phải mang tính xây dựng, lịch sự, tôn trọng thầy cô và bạn bè; không sử dụng ngôn từ tục tĩu, công kích cá nhân hay quấy rối.
            </li>
            <li>
              <strong>Không tiết lộ lời giải (No Spoilers):</strong> Tránh đăng toàn bộ code giải thuật hoàn chỉnh trực tiếp vào phần bình luận bài tập; hãy sử dụng chức năng &quot;Chia sẻ code AC&quot; được tích hợp sẵn.
            </li>
            <li>
              <strong>Kiểm duyệt nội dung:</strong> Hệ thống sử dụng bộ lọc từ ngữ tự động và kiểm duyệt bởi Admin. Bình luận vi phạm sẽ bị xóa ngay lập tức và người vi phạm có thể bị tắt quyền bình luận (mute).
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">5. Môi trường Chấm bài Sandboxed &amp; Giới hạn Tài nguyên</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Chấm bài độc lập:</strong> Mã nguồn được biên dịch và chạy kiểm thử trong môi trường Docker Sandbox biệt lập với giới hạn nghiêm ngặt về thời gian chạy (Time Limit) và bộ nhớ (Memory Limit).
            </li>
            <li>
              <strong>Sử dụng hợp lý:</strong> Nghiêm cấm nộp liên tục mã nguồn chứa vòng lặp vô hạn, fork-bomb hoặc các lệnh gây quá tải hàng đợi chấm bài của hệ thống.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">6. Tạm dừng &amp; Xóa Tài khoản</h2>
          <p>
            Ban quản trị có quyền tạm khóa hoặc chấm dứt vĩnh viễn tài khoản mà không cần báo trước nếu phát hiện vi phạm nghiêm trọng các Điều khoản Dịch vụ này. Người dùng cũng có quyền yêu cầu xóa vĩnh viễn tài khoản và dữ liệu cá nhân bất kỳ lúc nào.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">7. Sửa đổi Điều khoản</h2>
          <p>
            Chúng tôi có thể cập nhật các Điều khoản này khi cần thiết để phù hợp với định hướng phát triển và quy định pháp luật. Những thay đổi quan trọng sẽ được thông báo trên thanh tin tức của hệ thống. Việc tiếp tục sử dụng LVTOJ sau khi điều khoản được cập nhật đồng nghĩa với việc bạn chấp thuận các điều khoản mới.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">8. Luật Áp dụng</h2>
          <p>
            Các Điều khoản Dịch vụ này được điều chỉnh và giải thích theo quy định của pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.
          </p>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <Link to="/eula" className="btn-secondary text-xs">Thỏa thuận Cấp phép EULA →</Link>
          <Link to="/privacy" className="btn-secondary text-xs">Chính sách riêng tư →</Link>
          <Link to="/problems" className="btn-secondary text-xs">Danh sách bài</Link>
        </div>
      </div>
    </div>
  );
}
