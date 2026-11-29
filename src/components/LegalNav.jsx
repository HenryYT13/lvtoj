import { Link, useLocation } from 'react-router-dom';
import { useLang } from '../i18n';

export default function LegalNav() {
  const { pathname } = useLocation();
  const { lang } = useLang();

  const links = [
    {
      to: '/eula',
      label: lang === 'en' ? 'End User License Agreement (EULA)' : 'Thỏa thuận cấp phép (EULA)',
      icon: '📜',
    },
    {
      to: '/terms',
      label: lang === 'en' ? 'Terms of Service (TOS)' : 'Điều khoản dịch vụ (TOS)',
      icon: '⚖️',
    },
    {
      to: '/privacy',
      label: lang === 'en' ? 'Privacy Policy' : 'Chính sách riêng tư',
      icon: '🛡️',
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3 mb-6">
      {links.map((item) => {
        const active = pathname === item.to || (item.to === '/terms' && pathname === '/tos');
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
              active
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
