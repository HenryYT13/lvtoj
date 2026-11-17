export default function Footer() {
  return (
    <footer className="border-t border-slate-900 bg-slate-950/95 py-3.5 px-4 text-xs text-slate-500 shrink-0 select-none">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <p className="leading-relaxed">
          <span className="font-semibold text-sky-400">LVTOJ</span> — Website học tập phi lợi nhuận phục vụ ôn luyện môn Tin học / Competitive Programming.
        </p>
        <p className="text-[11px] text-slate-600 font-mono">
          Dành cho học sinh & giáo viên đam mê thuật toán
        </p>
      </div>
    </footer>
  );
}
