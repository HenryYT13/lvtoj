import { Link } from 'react-router-dom';
import { useLang } from '../i18n';
import LegalNav from '../components/LegalNav';

export default function EulaPage() {
  const { lang } = useLang();

  if (lang === 'en') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6 animate-fade-in-up">
        <LegalNav />
        <div className="card p-6 sm:p-8 space-y-6 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <div className="inline-block px-2.5 py-0.5 mb-2 rounded bg-sky-500/10 border border-sky-500/30 text-[11px] font-mono text-sky-400">
              LEGAL DOCUMENT • EULA
            </div>
            <h1 className="text-2xl font-bold text-slate-100">End User License Agreement (EULA)</h1>
            <p className="text-xs text-slate-400 mt-1">
              Effective Date: November 2026 • Platform: LVT Online Judge (LVTOJ)
            </p>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">1. Acceptance of Agreement</h2>
            <p>
              This End User License Agreement (&quot;<strong>Agreement</strong>&quot; or &quot;<strong>EULA</strong>&quot;) is a legal contract between you (&quot;<strong>User</strong>&quot; or &quot;<strong>Licensee</strong>&quot;) and the administrators and developers of <strong>LVT Online Judge (LVTOJ)</strong> (&quot;<strong>Licensor</strong>&quot;, &quot;<strong>we</strong>&quot;, or &quot;<strong>us</strong>&quot;).
            </p>
            <p>
              By registering an account, accessing the website, submitting computer source code, taking online exams, or using any associated services, you agree to be bound by the terms of this Agreement. If you are under 18 years of age, your parent or legal guardian must review and consent to this Agreement on your behalf before you use the platform.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">2. Grant of License</h2>
            <p>
              Subject to your ongoing compliance with this Agreement, LVTOJ grants you a personal, non-exclusive, non-transferable, revocable, and royalty-free license to:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Access and use the LVTOJ web interface and online code editor (Monaco Editor) for algorithmic problem solving, computer science education, and competitive programming preparation.</li>
              <li>Submit source code in supported languages (such as C++17, C++20, and Python 3) for automated compilation and sandboxed testing.</li>
              <li>Participate in official contests, mock tests, and exams organized for student training and national examinations.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">3. Intellectual Property Rights</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Platform Software &amp; Assets:</strong> The LVTOJ software stack, web interface, styling, database architecture, automated judge engine integration, API endpoints, branding, and documentation are the exclusive intellectual property of the LVTOJ development team.
              </li>
              <li>
                <strong>Problem Statements &amp; Curated Tests:</strong> Problems, editorials, test case data, and metadata are protected by copyright law and are either authored by the LVTOJ content team or compiled with attribution from official Vietnamese and international competitive programming examinations (e.g., HSG Quốc gia, Tin học trẻ, Tuyển sinh 10 Chuyên). Unauthorized bulk scraping or re-hosting of problem test cases without written authorization is prohibited.
              </li>
              <li>
                <strong>User Submitted Code:</strong> You retain all intellectual property rights and ownership in original source code you create and submit to LVTOJ. By submitting code, you grant LVTOJ a worldwide, royalty-free, perpetual license to store, compile, execute, evaluate in sandbox containers, generate test reports, and display verdicts. When you explicitly enable &quot;Share AC Code&quot;, you grant fellow registered users a non-exclusive license to inspect your solution for peer learning.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">4. Prohibited Uses &amp; Security Restrictions</h2>
            <p>You agree not to engage in, attempt, or encourage any of the following activities:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Sandbox &amp; System Exploitation:</strong> Submitting malicious code designed to break out of Docker sandbox containers, access host filesystems, spawn fork bombs, deplete server CPU/memory, open unauthorized network sockets, or perform denial-of-service (DoS/DDoS) attacks.
              </li>
              <li>
                <strong>Reverse Engineering:</strong> Decompiling, reverse engineering, disassembling, modifying, or creating derivative works of the LVTOJ backend, judging algorithms, or automated proctor mechanisms.
              </li>
              <li>
                <strong>Automated Scraping &amp; Bot Abuse:</strong> Using automated bots, scrapers, or scripts to bulk-submit solutions, poll private endpoints, or overload the judging queue.
              </li>
              <li>
                <strong>Academic Dishonesty:</strong> Submitting plagiarized solutions or bypassing proctoring controls (fullscreen locks, anti-copy measures) during official active examinations and contests.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">5. Disclaimer of Warranties</h2>
            <p>
              LVTOJ is provided on an &quot;<strong>AS IS</strong>&quot; and &quot;<strong>AS AVAILABLE</strong>&quot; basis, without warranty of any kind, express or implied. While we strive to maintain uninterrupted service, exact time/memory measurement accuracy, and robust data integrity, we do not warrant that the service will be entirely error-free, uninterrupted, or immune from hardware or cloud provider failures.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">6. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by applicable law, the Licensor shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the platform, including but not limited to loss of data, loss of contest points, or system downtime during competitive events.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-emerald-400">7. Termination</h2>
            <p>
              This Agreement remains effective until terminated. Your rights under this license will terminate automatically without notice if you fail to comply with any of its terms. Upon termination, administrators may ban your account, revoke active sessions, and restrict your network access to the platform.
            </p>
          </section>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/terms" className="btn-secondary text-xs">Terms of Service →</Link>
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
          <div className="inline-block px-2.5 py-0.5 mb-2 rounded bg-sky-500/10 border border-sky-500/30 text-[11px] font-mono text-sky-400">
            VĂN BẢN PHÁP LÝ • EULA
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Thỏa thuận Cấp phép Người dùng Cuối (EULA)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Hiệu lực từ: Tháng 11/2026 • Nền tảng: LVT Online Judge (LVTOJ)
          </p>
        </div>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">1. Chấp thuận Thỏa thuận</h2>
          <p>
            Thỏa thuận Cấp phép Người dùng Cuối này (&quot;<strong>Thỏa thuận</strong>&quot; hoặc &quot;<strong>EULA</strong>&quot;) là hợp đồng pháp lý ràng buộc giữa bạn (&quot;<strong>Người dùng</strong>&quot;) và Ban quản trị / Nhóm phát triển <strong>LVT Online Judge (LVTOJ)</strong> (&quot;<strong>Bên cấp phép</strong>&quot; hoặc &quot;<strong>chúng tôi</strong>&quot;).
          </p>
          <p>
            Bằng việc đăng ký tài khoản, đăng nhập, truy cập trang web, nộp mã nguồn lập trình, tham gia kỳ thi trực tuyến hoặc sử dụng bất kỳ tính năng nào của hệ thống, bạn xác nhận đã đọc, hiểu và đồng ý bị ràng buộc bởi các điều khoản của Thỏa thuận này. Nếu người dùng dưới 18 tuổi, phụ huynh hoặc người giám hộ hợp pháp phải xem xét và đồng ý với Thỏa thuận này trước khi cho phép học sinh sử dụng nền tảng.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">2. Phạm vi Cấp phép Sử dụng</h2>
          <p>
            Với điều kiện bạn tuân thủ đầy đủ Thỏa thuận này, LVTOJ cấp cho bạn quyền sử dụng phần mềm cá nhân, phi độc quyền, không thể chuyển nhượng, có thể thu hồi và miễn phí bản quyền nhằm các mục đích:
          </p>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>Học tập, nghiên cứu thuật toán, rèn luyện tư duy giải quyết vấn đề và chuẩn bị cho các kỳ thi học sinh giỏi Tin học các cấp.</li>
            <li>Sử dụng trình soạn thảo mã nguồn trực tuyến (Monaco Editor) và gửi bài giải (C++17, C++20, Python 3) để hệ thống biên dịch và chấm tự động trong môi trường Docker Sandbox.</li>
            <li>Tham gia các kỳ thi thử, kỳ thi chính thức và các bài kiểm tra do nhà trường / đội tuyển tổ chức trên hệ thống.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">3. Quyền Sở hữu Trí tuệ</h2>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Hệ thống Phần mềm LVTOJ:</strong> Mã nguồn toàn bộ hệ thống (gồm backend FastAPI, frontend React, cơ sở dữ liệu, giao diện người dùng, thuật toán chấm bài, hệ thống chống gian lận proctoring) thuộc quyền sở hữu trí tuệ của nhóm phát triển LVTOJ.
            </li>
            <li>
              <strong>Đề bài &amp; Bộ Test Cases:</strong> Nội dung đề thi, bộ dữ liệu kiểm thử (test cases), lời giải mẫu (editorial) được biên soạn độc quyền bởi ban chuyên môn LVTOJ hoặc được tổng hợp có dẫn nguồn từ các kỳ thi học sinh giỏi chính thức (HSG THCS/THPT, Tin học trẻ, Tuyển sinh 10 Chuyên). Nghiêm cấm hành vi tự ý sao chép hàng loạt hoặc tải về trái phép bộ test case để phục vụ mục đích thương mại.
            </li>
            <li>
              <strong>Mã nguồn của Người dùng:</strong> Bạn giữ nguyên toàn bộ quyền sở hữu trí tuệ đối với các đoạn mã nguồn do bạn tự viết và nộp lên LVTOJ. Bằng việc gửi bài nộp, bạn cấp cho LVTOJ quyền lưu trữ, biên dịch, chạy kiểm thử, đánh giá kết quả và lập bảng thành tích. Khi bạn chủ động bật tính năng &quot;Chia sẻ mã AC&quot;, bạn cho phép các học sinh khác trong cộng đồng tham khảo giải thuật nhằm mục đích học tập phi thương mại.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">4. Các Hành vi Bị Nghiêm cấm</h2>
          <p>Người dùng cam kết tuyệt đối không thực hiện các hành vi sau:</p>
          <ul className="list-disc pl-6 space-y-1.5">
            <li>
              <strong>Tấn công máy chủ &amp; Môi trường Chấm:</strong> Nộp mã nguồn độc hại nhằm phá vỡ vùng cách ly Docker Sandbox, chiếm quyền điều khiển hệ thống, đọc các tệp tin hệ thống nhạy cảm, thực hiện tấn công từ chối dịch vụ (DoS/DDoS) hoặc làm cạn kiệt tài nguyên máy chủ.
            </li>
            <li>
              <strong>Dịch ngược &amp; Can thiệp phần mềm:</strong> Dịch ngược (reverse engineering), decompile, can thiệp vào các API nội bộ, bẻ khóa các thuật toán kiểm duyệt hoặc vượt qua các biện pháp bảo mật của hệ thống.
            </li>
            <li>
              <strong>Spam &amp; Tự động hóa trái phép:</strong> Sử dụng bot hoặc công cụ tự động để spam submission, làm tràn hàng đợi chấm bài hoặc phá hoại bảng xếp hạng.
            </li>
            <li>
              <strong>Gian lận thi cử:</strong> Sử dụng mã nguồn của người khác, can thiệp màn hình thi, tắt chế độ giám thị toàn màn hình (Contest Proctor) hoặc trao đổi lời giải trong thời gian diễn ra kỳ thi chính thức.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">5. Tuyên bố Miễn trừ Trách nhiệm</h2>
          <p>
            Phần mềm và dịch vụ LVTOJ được cung cấp trên cơ sở &quot;<strong>NGUYÊN TRẠNG</strong>&quot; (AS IS). Chúng tôi nỗ lực tối đa để hệ thống hoạt động chính xác, ổn định và an toàn; tuy nhiên không cam đoan hệ thống sẽ hoàn toàn không xảy ra gián đoạn do sự cố đường truyền mạng, bảo trì phần cứng máy chủ hoặc các sự kiện bất khả kháng.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">6. Giới hạn Trách nhiệm</h2>
          <p>
            Trong mọi trường hợp, Ban quản trị LVTOJ không chịu trách nhiệm đối với bất kỳ thiệt hại gián tiếp, ngẫu nhiên hoặc phát sinh từ việc sử dụng hoặc không thể sử dụng nền tảng (bao gồm việc mất kết nối trong quá trình thi, mất điểm thi do vi phạm quy chế hoặc sự cố thiết bị của người dùng).
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-base font-bold text-emerald-400">7. Chấm dứt Thỏa thuận</h2>
          <p>
            Thỏa thuận này có hiệu lực cho đến khi bị chấm dứt. Nếu bạn vi phạm bất kỳ điều khoản nào, quyền sử dụng của bạn sẽ tự động chấm dứt mà không cần báo trước. Quản trị viên có quyền vô hiệu hóa tài khoản, chặn địa chỉ IP và hủy toàn bộ kết quả thi của tài khoản vi phạm.
          </p>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <Link to="/terms" className="btn-secondary text-xs">Điều khoản dịch vụ (TOS) →</Link>
          <Link to="/privacy" className="btn-secondary text-xs">Chính sách riêng tư →</Link>
          <Link to="/problems" className="btn-secondary text-xs">Danh sách bài</Link>
        </div>
      </div>
    </div>
  );
}
