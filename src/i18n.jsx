import { createContext, useContext, useEffect, useState } from 'react';

const DICT = {
  vi: {
    nav_practice: 'Bài & Thi',
    nav_problems: 'Danh sách bài',
    nav_exams: 'Thư viện đề thi',
    nav_contests: 'Kỳ thi',
    nav_submissions: 'Các bài nộp',
    nav_leaderboard: 'Bảng xếp hạng',
    nav_dt_lvt: 'ĐT LVT',
    nav_about: 'About me (Hồ sơ)',
    nav_admin: 'Quản trị hệ thống',
    nav_change_pwd: 'Đổi mật khẩu',
    nav_logout: 'Đăng xuất',
    nav_login: 'Đăng nhập',
    nav_register: 'Đăng ký',
    nav_theme: 'Giao diện (Theme)',
    nav_language: 'Ngôn ngữ (Language)',
    footer_desc: 'Nền tảng học tập & ôn luyện lập trình thuật toán (Competitive Programming) dành cho học sinh.',
    footer_privacy: 'Chính sách riêng tư',
    auth_login_title: 'Đăng nhập',
    auth_register_title: 'Đăng ký tài khoản',
    auth_username: 'Tên đăng nhập',
    auth_password: 'Mật khẩu',
    auth_privacy_agree: 'Chấp nhận với điều khoản riêng tư và đã được phụ huynh / người giám hộ cho phép',
    auth_privacy_link: 'Xem Chính sách riêng tư',
    auth_no_account: 'Chưa có tài khoản?',
    auth_have_account: 'Đã có tài khoản?',
    lb_title: 'Bảng xếp hạng',
    lb_rank: 'Hạng',
    lb_user: 'Thành viên',
    lb_solved: 'Đã giải',
    lb_score: 'Điểm',
    lb_subs: 'Bài nộp',
  },
  en: {
    nav_practice: 'Practice & Exams',
    nav_problems: 'Problems',
    nav_exams: 'Exam Library',
    nav_contests: 'Contests',
    nav_submissions: 'Submissions',
    nav_leaderboard: 'Leaderboard',
    nav_dt_lvt: 'LVT Team',
    nav_about: 'About Me (Profile)',
    nav_admin: 'Admin Panel',
    nav_change_pwd: 'Change Password',
    nav_logout: 'Sign Out',
    nav_login: 'Login',
    nav_register: 'Register',
    nav_theme: 'Theme',
    nav_language: 'Language',
    footer_desc: 'Competitive Programming learning & practice platform for students.',
    footer_privacy: 'Privacy Policy',
    auth_login_title: 'Sign In',
    auth_register_title: 'Create Account',
    auth_username: 'Username',
    auth_password: 'Password',
    auth_privacy_agree: 'I accept the Privacy Policy and confirm I have permission from my parent / guardian',
    auth_privacy_link: 'Read Privacy Policy',
    auth_no_account: 'No account?',
    auth_have_account: 'Already have an account?',
    lb_title: 'Leaderboard',
    lb_rank: 'Rank',
    lb_user: 'User',
    lb_solved: 'Solved',
    lb_score: 'Score',
    lb_subs: 'Submissions',
  },
};

const LangCtx = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('oj_lang_ui') || 'vi');

  useEffect(() => {
    localStorage.setItem('oj_lang_ui', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key) => DICT[lang]?.[key] ?? DICT.vi[key] ?? key;

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
