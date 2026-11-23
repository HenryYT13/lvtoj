import { useState } from 'react';
import { Markdown } from '../components/ui';

const TOPICS = [
  {
    id: 'dp',
    title: '1. Quy hoạch động (DP)',
    md: `### Ý tưởng cốt lõi
Chia bài toán lớn thành các bài toán con gối nhau, lưu kết quả vào mảng \`dp[]\` để tránh tính lại.

- **Knapsack 0/1:** \`dp[w] = max(dp[w], dp[w - w_i] + v_i)\` (duyệt \`w\` ngược từ $W$ về $w_i$).
- **LIS ($O(N \\log N)$):** Dùng \`lower_bound\` trên mảng \`tail[]\`.
- **DP trên đoạn $[l, r]$:** Duyệt theo độ dài đoạn \`len\` từ $1$ đến $n$.`,
  },
  {
    id: 'graph',
    title: '2. Đồ thị (BFS / DFS / Dijkstra)',
    md: `### Các thuật toán duyệt & đường đi ngắn nhất
- **BFS ($O(V + E)$):** Đường đi ngắn nhất trên đồ thị không trọng số, dùng \`queue\`.
- **DFS ($O(V + E)$):** Tìm thành phần liên thông, kiểm tra chu trình, Topo sort.
- **Dijkstra ($O((V + E) \\log V)$):** Đường đi ngắn nhất trọng số không âm, dùng \`priority_queue\` min-heap.
\`\`\`cpp
priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
\`\`\``,
  },
  {
    id: 'ds',
    title: '3. Segment Tree & Fenwick (BIT) & DSU',
    md: `### Cấu trúc dữ liệu truy vấn đoạn & tập rời nhau
- **Fenwick Tree (BIT):** Cập nhật điểm & tính tổng tiền tố $O(\\log N)$ với \`i += i & -i\` và \`i -= i & -i\`.
- **Segment Tree:** Truy vấn min/max/sum trên đoạn $[L, R]$ và cập nhật lười (Lazy Propagation) trong $O(\\log N)$.
- **DSU (Disjoint Set Union):** Gộp tập hợp + nén đường đi (Path Compression) trong $O(\\alpha(N))$.`,
  },
  {
    id: 'math',
    title: '4. Số học (Sàng, GCD, Lũy thừa nhị phân)',
    md: `### Công thức hay dùng
- **Sàng Eratosthenes ($O(N \\log \\log N)$):** Lọc số nguyên tố đến $10^7$.
- **Lũy thừa nhị phân ($O(\\log b)$):** Tính $a^b \\bmod M$.
- **Nghịch đảo modulo:** Khi $p$ nguyên tố, $a^{-1} \\equiv a^{p-2} \\pmod p$.`,
  },
  {
    id: 'string',
    title: '5. Xử lý xâu (Hash, KMP, Trie)',
    md: `### Thuật toán xâu
- **Rolling Hash:** So sánh xâu con trong $O(1)$ sau $O(N)$ tiền xử lý.
- **KMP (Prefix Function):** Tìm kiếm mẫu trong $O(N + M)$.
- **Trie:** Lưu trữ và tìm kiếm tiền tố / XOR lớn nhất.`,
  },
];

export default function CheatsheetPage() {
  const [active, setActive] = useState(TOPICS[0].id);
  const current = TOPICS.find((t) => t.id === active) || TOPICS[0];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-5 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">📚 Cheatsheet Thuật toán</h1>
        <p className="text-xs text-slate-400 mt-1">
          Tài liệu tóm tắt nhanh các thuật toán &amp; cấu trúc dữ liệu trọng tâm cho kỳ thi HSG / Đội tuyển.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-[240px_1fr]">
        <div className="space-y-1.5">
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActive(t.id)}
              className={`w-full text-left rounded-lg px-3 py-2 text-xs font-semibold transition border ${
                active === t.id
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        <div className="card p-5 border border-slate-800">
          <h2 className="text-lg font-bold text-emerald-400 mb-3">{current.title}</h2>
          <Markdown>{current.md}</Markdown>
        </div>
      </div>
    </div>
  );
}
