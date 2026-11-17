export default function Footer() {
  return (
    <footer className="border-t border-slate-900 bg-slate-950/95 py-3.5 px-4 text-xs text-slate-500 shrink-0 select-none">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <p className="leading-relaxed">
          <span className="font-semibold text-sky-400">LVTOJ</span> — Nền tảng học tập & ôn luyện lập trình thuật toán (Competitive Programming) dành cho học sinh.
        </p>
        <p className="text-[11px] text-slate-600 font-mono">
          © 2026 LVTOJ • Môi trường rèn luyện Tin học trẻ & HSG
        </p>
      </div>
    </footer>
  );
}
