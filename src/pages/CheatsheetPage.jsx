import { useState } from 'react';
import { Markdown } from '../components/ui';

const TOPICS = [
  {
    id: 'dp',
    title: '🧮 1. Quy hoạch động (DP)',
    md: `### Công thức
- **Knapsack 0/1:** $dp[w] = \\max(dp[w],\\ dp[w - w_i] + v_i)$, duyệt $w$ **ngược** từ $W$ về $w_i$.
- **LIS:** $O(N \\log N)$ với \`lower_bound\` / \`bisect_left\` trên mảng \`tail\`.
- **DP đoạn:** $dp[l][r] = \\min_{l \\le k < r}(dp[l][k] + dp[k+1][r] + cost)$.

**C++**
\`\`\`cpp
// Knapsack 0/1
vector<long long> dp(W + 1, 0);
for (int i = 0; i < n; i++)
    for (int w = W; w >= wt[i]; w--)
        dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);

// LIS O(n log n)
vector<int> tail;
for (int x : a) {
    auto it = lower_bound(tail.begin(), tail.end(), x);
    if (it == tail.end()) tail.push_back(x); else *it = x;
}
\`\`\`

**Python**
\`\`\`python
# Knapsack 0/1
dp = [0] * (W + 1)
for i in range(n):
    for w in range(W, wt[i] - 1, -1):
        dp[w] = max(dp[w], dp[w - wt[i]] + val[i])

# LIS O(n log n)
from bisect import bisect_left
tail = []
for x in a:
    p = bisect_left(tail, x)
    if p == len(tail): tail.append(x)
    else: tail[p] = x
\`\`\``,
  },
  {
    id: 'graph',
    title: '🕸️ 2. Đồ thị (BFS / DFS / Dijkstra)',
    md: `### Độ phức tạp
- **BFS / DFS:** $O(V + E)$.
- **Dijkstra:** $O((V + E)\\log V)$, trọng số không âm.

**C++**
\`\`\`cpp
vector<long long> dist(n + 1, LLONG_MAX);
priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
dist[s] = 0; pq.push({0, s});
while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d > dist[u]) continue;
    for (auto [v, w] : adj[u])
        if (dist[v] > d + w) { dist[v] = d + w; pq.push({dist[v], v}); }
}
\`\`\`

**Python**
\`\`\`python
import heapq
dist = [float('inf')] * (n + 1)
dist[s] = 0
pq = [(0, s)]
while pq:
    d, u = heapq.heappop(pq)
    if d > dist[u]: continue
    for v, w in adj[u]:
        if dist[v] > d + w:
            dist[v] = d + w
            heapq.heappush(pq, (dist[v], v))
\`\`\``,
  },
  {
    id: 'ds',
    title: '🌲 3. Fenwick (BIT) & DSU',
    md: `### Công thức
- **BIT:** cập nhật \`i += i & -i\`, truy vấn \`i -= i & -i\`, $O(\\log N)$.
- **DSU:** nén đường đi + gộp theo kích thước, $O(\\alpha(N))$.

**C++**
\`\`\`cpp
struct BIT {
    int n; vector<long long> t;
    BIT(int n) : n(n), t(n + 1, 0) {}
    void upd(int i, long long v) { for (; i <= n; i += i & -i) t[i] += v; }
    long long qry(int i) { long long s = 0; for (; i > 0; i -= i & -i) s += t[i]; return s; }
};
int par[N], sz[N];
int find(int x) { return par[x] == x ? x : par[x] = find(par[x]); }
void unite(int a, int b) {
    a = find(a); b = find(b); if (a == b) return;
    if (sz[a] < sz[b]) swap(a, b);
    par[b] = a; sz[a] += sz[b];
}
\`\`\`

**Python**
\`\`\`python
class BIT:
    def __init__(self, n): self.n = n; self.t = [0] * (n + 1)
    def upd(self, i, v):
        while i <= self.n: self.t[i] += v; i += i & -i
    def qry(self, i):
        s = 0
        while i > 0: s += self.t[i]; i -= i & -i
        return s

def find(x):
    while par[x] != x:
        par[x] = par[par[x]]
        x = par[x]
    return x
\`\`\``,
  },
  {
    id: 'math',
    title: '🔢 4. Số học (Sàng, GCD, Lũy thừa)',
    md: `### Công thức
- **Sàng Eratosthenes:** $O(N \\log\\log N)$.
- **Lũy thừa nhị phân:** $a^b \\bmod M$ trong $O(\\log b)$.
- **Nghịch đảo modulo** ($p$ nguyên tố): $a^{-1} \\equiv a^{p-2} \\pmod p$.
- **GCD:** $\\gcd(a,b)=\\gcd(b,\\ a \\bmod b)$, $\\mathrm{lcm}(a,b)=\\dfrac{a\\cdot b}{\\gcd(a,b)}$.

**C++**
\`\`\`cpp
long long power(long long a, long long b, long long M) {
    long long r = 1; a %= M;
    for (; b; b >>= 1, a = a * a % M) if (b & 1) r = r * a % M;
    return r;
}
vector<bool> isp(N + 1, true);
for (int i = 2; (long long)i * i <= N; i++)
    if (isp[i]) for (int j = i * i; j <= N; j += i) isp[j] = false;
\`\`\`

**Python**
\`\`\`python
def power(a, b, M): return pow(a, b, M)          # lũy thừa nhị phân sẵn có
inv = pow(a, M - 2, M)                           # nghịch đảo modulo (M nguyên tố)
from math import gcd, lcm
isp = [True] * (N + 1)
for i in range(2, int(N ** 0.5) + 1):
    if isp[i]:
        for j in range(i * i, N + 1, i): isp[j] = False
\`\`\``,
  },
  {
    id: 'string',
    title: '🔤 5. Xử lý xâu (Hash, KMP)',
    md: `### Công thức
- **Rolling hash:** $h[i+1] = (h[i]\\cdot B + s[i]) \\bmod M$, hash đoạn $[l,r)$ = $h[r] - h[l]\\cdot B^{r-l}$.
- **KMP:** mảng tiền tố-hậu tố $\\pi$, tìm mẫu trong $O(N + M)$.

**C++**
\`\`\`cpp
vector<int> prefix_function(const string& s) {
    int n = s.size(); vector<int> pi(n);
    for (int i = 1; i < n; i++) {
        int k = pi[i - 1];
        while (k > 0 && s[i] != s[k]) k = pi[k - 1];
        if (s[i] == s[k]) k++;
        pi[i] = k;
    }
    return pi;
}
\`\`\`

**Python**
\`\`\`python
def prefix_function(s):
    pi = [0] * len(s)
    for i in range(1, len(s)):
        k = pi[i - 1]
        while k > 0 and s[i] != s[k]: k = pi[k - 1]
        if s[i] == s[k]: k += 1
        pi[i] = k
    return pi
\`\`\``,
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
