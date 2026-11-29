import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="border-t border-slate-900 bg-slate-950/95 py-3.5 px-4 text-xs text-slate-500 shrink-0 select-none">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <p className="leading-relaxed">
          <span className="font-semibold text-sky-400">LVTOJ</span> — {t('footer_desc')}
        </p>
        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1 text-[11px] text-slate-500 font-mono">
          <Link to="/eula" className="text-slate-400 hover:text-emerald-400 hover:underline font-sans font-medium transition-colors">
            {t('footer_eula')}
          </Link>
          <span>•</span>
          <Link to="/terms" className="text-slate-400 hover:text-emerald-400 hover:underline font-sans font-medium transition-colors">
            {t('footer_terms')}
          </Link>
          <span>•</span>
          <Link to="/privacy" className="text-emerald-400 hover:underline font-sans font-medium">
            {t('footer_privacy')}
          </Link>
          <span>•</span>
          <span>© 2026 LVTOJ</span>
        </div>
      </div>
    </footer>
  );
}
