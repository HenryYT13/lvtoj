import { useState } from 'react';
import { Markdown, CopyButton } from '../components/ui';

const PROBLEM_TEMPLATE = `### Bài toán: Đếm ước số (DEMUOC)

Cho một số nguyên dương $N$. Hãy đếm số lượng ước số nguyên dương của $N$.

#### Dữ liệu vào
Dữ liệu cho trong tệp văn bản \`DEMUOC.INP\` gồm một số nguyên dương $N$ ($1 \\le N \\le 10^{12}$).

#### Kết quả
Ghi ra tệp văn bản \`DEMUOC.OUT\` một số nguyên duy nhất là số lượng ước số của $N$.

#### Ví dụ
| DEMUOC.INP | DEMUOC.OUT | Giải thích |
| :--- | :--- | :--- |
| \`6\` | \`4\` | $6$ có các ước dương: $1, 2, 3, 6$.<br>$\\Rightarrow$ Số lượng ước là $4$. |
| \`16\` | \`5\` | $16$ có các ước dương: $1, 2, 4, 8, 16$. |

#### Giới hạn
* **75% số điểm**: Tương ứng với số test có $1 \\le N \\le 10^6$.
* **25% số điểm**: Tương ứng với số test có $10^6 < N \\le 10^{12}$.`;

const MATH_CHEAT_ITEMS = [
  {
    category: 'Độ phức tạp & Ký hiệu cơ bản',
    items: [
      { name: 'Độ phức tạp Big-O', code: '$O(N \\log N)$', desc: 'Độ phức tạp thuật toán' },
      { name: 'Lũy thừa / Số mũ', code: '$O(2^N)$, $10^9 + 7$', desc: 'Chỉ số trên / lũy thừa' },
      { name: 'Chỉ số dưới (mảng/dãy)', code: '$a_i$, $dp_{i, j}$', desc: 'Chỉ số mảng hoặc trạng thái' },
      { name: 'Nhỏ hơn hoặc bằng', code: '$1 \\le i \\le N$', desc: 'Dùng \\le thay vì <=' },
      { name: 'Lớn hơn hoặc bằng', code: '$x \\ge 0$', desc: 'Dùng \\ge thay vì >=' },
      { name: 'Khác', code: '$a \\ne b$', desc: 'Dùng \\ne thay vì !=' },
      { name: 'Dấu ba chấm', code: '$1, 2, \\dots, n$', desc: 'Dùng \\dots thay vì ...' },
      { name: 'Vô cùng', code: '$\\infty$, $-\\infty$', desc: 'Dương / âm vô cùng' },
    ],
  },
  {
    category: 'Số học, Phân số, Căn thức',
    items: [
      { name: 'Phân số', code: '$\\frac{a}{b}$', desc: 'Tử và mẫu số' },
      { name: 'Căn bậc hai', code: '$\\sqrt{N}$', desc: 'Căn bậc 2' },
      { name: 'Căn bậc k', code: '$\\sqrt[3]{N}$', desc: 'Căn bậc k tùy chọn' },
      { name: 'Modulo (phép dư)', code: '$A \\pmod{10^9 + 7}$', desc: 'Modulo chuẩn CP' },
      { name: 'Đồng dư', code: '$a \\equiv b \\pmod{m}$', desc: 'Hai số đồng dư' },
      { name: 'Nhân & Chia', code: '$a \\times b$, $a \\div b$', desc: 'Dấu nhân / chia toán học' },
      { name: 'Trị tuyệt đối & Hàm sàn/trần', code: '$|x|$, $\\lfloor \\frac{x}{2} \\rfloor$, $\\lceil \\sqrt{N} \\rceil$', desc: 'Làm tròn xuống / lên' },
    ],
  },
  {
    category: 'Tổng, Tích, Tổ hợp & Hệ thức',
    items: [
      { name: 'Tổng Sigma', code: '$\\sum_{i=1}^N a_i$', desc: 'Tổng từ 1 đến N' },
      { name: 'Tích Pi', code: '$\\prod_{i=1}^N a_i$', desc: 'Tích từ 1 đến N' },
      { name: 'Tổ hợp Chập k của n', code: '$\\binom{n}{k} = C_n^k$', desc: 'Hệ số nhị thức' },
      { name: 'Hệ phương trình / Chia trường hợp', code: `$$f(n) = \\begin{cases} 1 & \\text{nếu } n = 0 \\\\ n \\times f(n-1) & \\text{nếu } n > 0 \\end{cases}$$`, desc: 'Hệ chia nhánh công thức' },
      { name: 'Mũi tên suy ra', code: '$\\Rightarrow$, $\\rightarrow$, $\\iff$', desc: 'Suy ra, tương đương' },
      { name: 'Thuộc tập hợp', code: '$x \\in S$, $y \\notin S$', desc: 'Phần tử thuộc / không thuộc' },
    ],
  },
];

const COMMON_SYMBOLS = [
  '$O(N \\log N)$',
  '$10^9 + 7$',
  '\\le',
  '\\ge',
  '\\ne',
  '\\dots',
  '\\frac{a}{b}',
  '\\sqrt{N}',
  '\\pmod{M}',
  '\\sum_{i=1}^N',
  '\\binom{n}{k}',
  '\\infty',
  '\\Rightarrow',
  '\\in',
];

export default function MarkdownLatexGuidePage() {
  const [activeTab, setActiveTab] = useState('template');
  const [playgroundText, setPlaygroundText] = useState(PROBLEM_TEMPLATE);
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  const insertSymbol = (sym) => {
    setPlaygroundText((prev) => prev + (prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' ') + sym);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 mb-2">
              <span>📝 Cẩm nang Lập trình thi đấu</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100">
              Hướng dẫn Soạn thảo Markdown &amp; LaTeX
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Chuẩn hóa đề thi Tin học, hiển thị công thức toán sắc nét với KaTeX và định dạng Subtask cho hệ thống tự động phân test.
            </p>
          </div>
          <button
            onClick={() => {
              setActiveTab('playground');
            }}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 hover:bg-emerald-500 transition-all"
          >
            <span>⚡ Mở Trình thử nghiệm Live</span>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {[
            { id: 'template', label: '📋 Mẫu cấu trúc đề bài chuẩn' },
            { id: 'math', label: '📐 Công thức Toán & LaTeX (KaTeX)' },
            { id: 'subtask', label: '🎯 Quy tắc viết Subtask tự động' },
            { id: 'formatting', label: '📑 Bảng & Trình bày văn bản' },
            { id: 'playground', label: '⚡ Trình thử nghiệm Live (Playground)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Problem Template */}
      {activeTab === 'template' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-200">
                1. Khung mẫu chuẩn một đề bài HSG / Olympic
              </h2>
              <button
                onClick={() => handleCopy(PROBLEM_TEMPLATE, 'tpl')}
                className="flex items-center gap-1.5 rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs text-slate-300"
              >
                <span>{copiedKey === 'tpl' ? '✓ Đã sao chép' : '📋 Sao chép mẫu'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Đề bài chuẩn gồm 5 phần chính: <code className="text-emerald-400">Tên bài toán</code>, <code className="text-emerald-400">Dữ liệu vào</code>, <code className="text-emerald-400">Kết quả</code>, <code className="text-emerald-400">Ví dụ (bảng)</code> và <code className="text-emerald-400">Giới hạn (Subtasks)</code>.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Raw Markdown */}
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Mã nguồn Markdown
                </div>
                <pre className="h-[460px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3.5 font-mono text-xs text-slate-300 whitespace-pre">
                  {PROBLEM_TEMPLATE}
                </pre>
              </div>

              {/* Rendered Preview */}
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Kết quả hiển thị trên LVTOJ
                </div>
                <div className="h-[460px] overflow-auto rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                  <Markdown>{PROBLEM_TEMPLATE}</Markdown>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Math & KaTeX */}
      {activeTab === 'math' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-base font-bold text-slate-200 mb-2">
              2. Ký hiệu và Công thức Toán học với KaTeX
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              Đặt công thức giữa hai dấu <code className="text-emerald-400">$...$</code> cho công thức trên cùng dòng (inline), hoặc <code className="text-emerald-400">$$...$$</code> cho khối công thức đặt riêng 1 dòng.
            </p>

            <div className="space-y-6">
              {MATH_CHEAT_ITEMS.map((cat, idx) => (
                <div key={idx} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {cat.category}
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Tên ý nghĩa</th>
                          <th className="py-2.5 px-3 font-semibold">Cú pháp LaTeX</th>
                          <th className="py-2.5 px-3 font-semibold">Hiển thị</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
                        {cat.items.map((it, itemIdx) => (
                          <tr key={itemIdx} className="hover:bg-slate-800/30">
                            <td className="py-2.5 px-3 font-medium text-slate-200">
                              {it.name}
                              <div className="text-[10px] text-slate-500">{it.desc}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-emerald-300">
                              <code>{it.code}</code>
                            </td>
                            <td className="py-2.5 px-3 text-slate-100">
                              <Markdown>{it.code}</Markdown>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                onClick={() => handleCopy(it.code, `${idx}-${itemIdx}`)}
                                className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] text-slate-300"
                              >
                                {copiedKey === `${idx}-${itemIdx}` ? '✓ Chép' : 'Sao chép'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Subtask Rules */}
      {activeTab === 'subtask' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-base font-bold text-slate-200 mb-2">
              3. Cú pháp viết Subtask để AI &amp; Hệ thống tự động chia test
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              LVTOJ tự động đọc mục <code className="text-emerald-400">#### Giới hạn</code> và chia tập test theo tỷ lệ phần trăm điểm đã chỉ định. Dưới đây là các định dạng được hệ thống hỗ trợ 100%:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4">
                <div className="text-xs font-bold text-emerald-400 mb-2">
                  ✅ Định dạng 1: Dẫn đầu bằng % số điểm (Khuyên dùng)
                </div>
                <pre className="rounded bg-slate-950 p-2.5 font-mono text-xs text-slate-300">
{`#### Giới hạn
* **75% số điểm**: Tương ứng số test có 1 ≤ N ≤ 10^6.
* **25% số điểm**: Tương ứng số test có 10^6 < N ≤ 10^12.`}
                </pre>
              </div>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4">
                <div className="text-xs font-bold text-emerald-400 mb-2">
                  ✅ Định dạng 2: Ghi rõ Subtask X + Tỷ lệ %
                </div>
                <pre className="rounded bg-slate-950 p-2.5 font-mono text-xs text-slate-300">
{`#### Giới hạn
* **Subtask 1 (30% số điểm)**: N ≤ 1000.
* **Subtask 2 (30% số điểm)**: N ≤ 10^5.
* **Subtask 3 (40% số điểm)**: Không có ràng buộc gì thêm.`}
                </pre>
              </div>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4">
                <div className="text-xs font-bold text-emerald-400 mb-2">
                  ✅ Định dạng 3: Dùng từ khóa "Ràng buộc X"
                </div>
                <pre className="rounded bg-slate-950 p-2.5 font-mono text-xs text-slate-300">
{`#### Giới hạn
- Ràng buộc 1: 60% số test ứng với N ≤ 20.
- Ràng buộc 2: 40% số test ứng với N ≤ 10^6.`}
                </pre>
              </div>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4">
                <div className="text-xs font-bold text-emerald-400 mb-2">
                  ✅ Định dạng 4: Điểm số cụ thể (Thang điểm 100)
                </div>
                <pre className="rounded bg-slate-950 p-2.5 font-mono text-xs text-slate-300">
{`#### Giới hạn
- Subtask 1 (40 điểm): A, B ≤ 100.
- Subtask 2 (30 điểm): A, B ≤ 10^5.
- Subtask 3 (30 điểm): A, B ≤ 10^9.`}
                </pre>
              </div>
            </div>

            <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-300">
              💡 <strong>Cơ chế tự động:</strong> Khi bạn lưu đề bài hoặc ấn nút <strong>"🤖 AI đọc đề &amp; phân test theo subtask"</strong> trong trang Quản trị, hệ thống sẽ tự động gán nhãn từng test case tương ứng với Subtask để chấm điểm theo từng phần (Partial Scoring).
            </div>
          </div>
        </div>
      )}

      {/* Tab: Tables & Formatting */}
      {activeTab === 'formatting' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-base font-bold text-slate-200 mb-2">
              4. Bảng biểu và Định dạng Markdown cơ bản
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
              {/* Table Guide */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Bảng dữ liệu vào / ra (Input / Output Table)
                </h3>
                <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-300">
{`| DEMUOC.INP | DEMUOC.OUT | Giải thích |
| :--- | :--- | :--- |
| \`6\` | \`4\` | Ước: 1, 2, 3, 6 |
| \`16\` | \`5\` | Ước: 1, 2, 4, 8, 16 |`}
                </pre>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                  <Markdown>{`| DEMUOC.INP | DEMUOC.OUT | Giải thích |
| :--- | :--- | :--- |
| \`6\` | \`4\` | Ước: 1, 2, 3, 6 |
| \`16\` | \`5\` | Ước: 1, 2, 4, 8, 16 |`}</Markdown>
                </div>
                <p className="text-[11px] text-slate-400">
                  * Mẹo: Dùng thẻ <code>&lt;br&gt;</code> để xuống dòng bên trong một ô bảng.
                </p>
              </div>

              {/* Code Blocks */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Khối mã nguồn (Code Blocks)
                </h3>
                <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-300">
{`\`\`\`cpp
#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    return 0;
}
\`\`\``}
                </pre>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                  <Markdown>{`\`\`\`cpp
#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    return 0;
}
\`\`\``}</Markdown>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Interactive Live Playground */}
      {activeTab === 'playground' && (
        <div className="space-y-4">
          {/* Quick Insert Symbols Bar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
            <span className="text-xs font-semibold text-slate-400 mr-1">Chèn nhanh:</span>
            {COMMON_SYMBOLS.map((sym, idx) => (
              <button
                key={idx}
                onClick={() => insertSymbol(sym)}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-xs text-emerald-300 hover:border-emerald-500 hover:bg-slate-700 transition-all"
                title={`Chèn ${sym}`}
              >
                {sym}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setPlaygroundText(PROBLEM_TEMPLATE)}
                className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs text-slate-300"
              >
                Tải mẫu đề
              </button>
              <button
                onClick={() => setPlaygroundText('')}
                className="rounded bg-slate-800 hover:bg-rose-950 px-2.5 py-1 text-xs text-rose-300"
              >
                Xóa
              </button>
              <button
                onClick={() => handleCopy(playgroundText, 'play')}
                className="rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white"
              >
                {copiedKey === 'play' ? '✓ Đã chép' : 'Sao chép kết quả'}
              </button>
            </div>
          </div>

          {/* Dual Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Editor */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between pb-1.5 text-xs font-semibold text-slate-400">
                <span>Soạn thảo Markdown &amp; LaTeX</span>
                <span className="text-[11px] text-slate-500">{playgroundText.length} ký tự</span>
              </div>
              <textarea
                value={playgroundText}
                onChange={(e) => setPlaygroundText(e.target.value)}
                placeholder="Nhập mã Markdown hoặc LaTeX tại đây..."
                className="h-[520px] w-full rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 leading-relaxed"
                spellCheck={false}
              />
            </div>

            {/* Preview */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between pb-1.5 text-xs font-semibold text-emerald-400">
                <span>Xem trước trực tiếp (Live Preview)</span>
                <span className="text-[11px] text-slate-500">Render qua KaTeX</span>
              </div>
              <div className="h-[520px] overflow-auto rounded-xl border border-slate-800 bg-slate-950/80 p-4">
                {playgroundText ? (
                  <Markdown>{playgroundText}</Markdown>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Chưa có nội dung. Hãy nhập vào ô soạn thảo bên trái.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
