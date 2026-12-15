import React, { useState } from 'react';
import { 
  Home, 
  BarChart2, 
  Calendar, 
  ExternalLink, 
  ChevronLeft, 
  BookOpen,
  Database,
  ShieldCheck,
  LogOut,
  Zap,
  Wrench,
  FlaskConical
} from 'lucide-react';
import { ActiveNavMenu, AloptamaDevice } from '../shared/types';
import { useAuth } from '../features/auth/AuthContext';
import sidebarLogoImg from '../assets/images/Logosidebar.png';
import simonLogo from '../assets/images/simonlogo.png';
import { UserRole } from '../features/auth/authTypes';

const ROLE_LABEL: Record<UserRole, string> = {
  TEKNISI_UPT: 'Teknisi UPT',
  KAUPT_KABBMKG: 'KaUPT / KaBBMKG',
  ADMIN_INSKAL: 'Admin Inskal',
  SUPER_ADMIN: 'Super Admin',
};

const ROLE_BADGE_STYLE: Record<UserRole, string> = {
  TEKNISI_UPT: 'bg-blue-100 text-blue-800 border border-blue-200',
  KAUPT_KABBMKG: 'bg-cyan-100 text-cyan-800 border border-cyan-200',
  ADMIN_INSKAL: 'bg-purple-100 text-purple-800 border border-purple-200',
  SUPER_ADMIN: 'bg-rose-100 text-rose-800 border border-rose-200',
};

interface SidebarProps {
  activeMenu: ActiveNavMenu;
  onSelectMenu: (menu: ActiveNavMenu) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileHidden?: boolean;
  onHideMobile?: () => void;
  /** Dari kondisi hanya-logo, buka rail ikon. */
  onRevealMobile?: () => void;
  totalDevices?: number;
  normalCount?: number;
  gangguanCount?: number;
  matiCount?: number;
  devices?: AloptamaDevice[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu,
  onSelectMenu,
  collapsed,
  onToggleCollapse,
  mobileHidden = false,
  onHideMobile,
  onRevealMobile,
  devices,
}) => {
  const { user, isMenuAllowed, logout } = useAuth();

  // Tooltip nama menu saat sidebar hanya menampilkan ikon. Memakai posisi `fixed` (bukan absolute)
  // karena daftar menu berada di kontainer overflow-y-auto yang akan memotong tooltip.
  const [tooltip, setTooltip] = useState<{ text: string; top: number; left: number } | null>(null);
  const showTooltip = (e: React.SyntheticEvent<HTMLElement>, text: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({ text, top: rect.top + rect.height / 2, left: rect.right + 10 });
  };
  const hideTooltip = () => setTooltip(null);

  const warningCount = devices
    ? devices.filter(
        (d) => d.calibrationStatus === 'SEGERA_DIKALIBRASI' || d.calibrationStatus === 'KADALUWARSA'
      ).length
    : 0;

  const allMenuItems = [
    {
      id: 'dashboard' as ActiveNavMenu,
      label: 'Dashboard Monitoring',
      icon: Home,
      badge: null,
    },
    {
      id: 'sla-ola' as ActiveNavMenu,
      label: 'SLA & OLA Aloptama',
      icon: BarChart2,
      badge: null,
    },
    {
      id: 'kalibrasi' as ActiveNavMenu,
      label: 'Monitoring Kalibrasi',
      icon: Calendar,
      badge: warningCount > 0 ? `${warningCount} Warning` : null,
    },
    {
      id: 'genset' as ActiveNavMenu,
      label: 'Monitoring Genset',
      icon: Zap,
    },    
    {
      id: 'perbaikan' as ActiveNavMenu,
      label: 'Perbaikan & Instalasi',
      icon: Wrench,
    },
    {
      id: 'laboratorium' as ActiveNavMenu,
      label: 'Laboratorium',
      icon: FlaskConical,
    },
    {
      id: 'sertifikat' as ActiveNavMenu,
      label: 'Sertifikat Kalibrasi Lapang',
      icon: ExternalLink,
    },
    {
      id: 'panduan' as ActiveNavMenu,
      label: 'Panduan Pemeliharaan',
      icon: BookOpen,
    },
    {
      id: 'admin-master' as ActiveNavMenu,
      label: user?.role === 'TEKNISI_UPT' ? 'Master Alat' : 'Database Master',
      icon: Database,
    },
    {
      id: 'audit-log' as ActiveNavMenu,
      label: 'Log Aktivitas',
      icon: ShieldCheck,
    },
  ];

  const logoOnly = collapsed && mobileHidden;

  const visibleMenuItems = allMenuItems.filter((item) => isMenuAllowed(item.id));

  return (
    <>
      {!collapsed && (
        <div
          onClick={() => {
            onToggleCollapse();
            onHideMobile?.();
          }}
          className="fixed inset-0 bg-slate-900/40 z-[25] backdrop-blur-sm transition-opacity"
        />
      )}

      <aside
        className={`fixed top-7 left-0 ${logoOnly ? 'bottom-auto' : 'bottom-0'} z-30 flex flex-col bg-white border-r border-slate-200 text-slate-800 transition-all duration-300 ${
          collapsed
            ? `w-16 md:w-20 ${logoOnly ? 'shadow-none' : 'shadow-md'}`
            : 'w-64 md:w-72 shadow-md'
        } ${mobileHidden ? '-translate-x-full sm:translate-x-0' : 'translate-x-0'}`}
      >
        {/* Header sidebar: putih & tinggi sama dengan Navbar*/}
        <div
          className={`flex items-center border-b border-slate-200 bg-white h-[65px] shrink-0 transition-all duration-300 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3 md:px-4'
          }`}
        >
          {collapsed ? (
            // logo S untuk membuka sidebar.
            <button
              onClick={logoOnly ? onRevealMobile : onToggleCollapse}
              title={logoOnly ? 'Tampilkan menu' : 'Buka Sidebar'}
              aria-label="Buka sidebar"
              className="flex items-center justify-center rounded-xl p-0.5 cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0052CC]/50"
            >
              <img
                src={simonLogo}
                alt="SIMON"
                draggable={false}
                className="h-11 w-11 md:h-12 md:w-12 object-contain select-none"
              />
            </button>
          ) : (
            <>
              <div className="flex flex-1 items-center justify-center">
                <img
                  src={sidebarLogoImg}
                  alt="SIMON BBMKG V"
                  className="h-8 md:h-10 w-auto max-w-full object-contain"
                />
              </div>

              <button
                onClick={onToggleCollapse}
                className="p-1.5 md:p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors border border-slate-200 shrink-0 cursor-pointer"
                title="Tutup Sidebar"
              >
                <ChevronLeft size={18} />
              </button>
            </>
          )}
        </div>

        <div className={`flex-1 py-3 md:py-4 px-2 md:px-3 overflow-y-auto space-y-1.5 ${logoOnly ? 'hidden' : ''}`}>
          <div className={`px-2 pb-2 ${collapsed ? 'hidden' : 'block'}`}>
            <p className="text-[10px] md:text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              NAVIGASI OPERASIONAL
            </p>
          </div>

          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                aria-label={item.label}
                onMouseEnter={(e) => {
                  if (collapsed) showTooltip(e, item.badge && item.id === 'kalibrasi' ? `${item.label} · ${item.badge}` : item.label);
                }}
                onMouseLeave={hideTooltip}
                onFocus={(e) => {
                  if (collapsed) showTooltip(e, item.label);
                }}
                onBlur={hideTooltip}
                onClick={() => {
                  hideTooltip();
                  onSelectMenu(item.id);
                  // Setelah memilih menu, sidebar langsung kembali ke kondisi hanya-logo
                  if (!collapsed) onToggleCollapse();
                  onHideMobile?.();
                }}
                className={`w-full flex items-center px-2.5 md:px-3 py-2.5 md:py-3 rounded-xl transition-all duration-200 text-left font-medium text-xs md:text-sm group ${
                  isActive
                    ? 'bg-[#0052CC] text-white font-semibold shadow-xs border-l-4 border-[#0F2D52]'
                    : 'text-slate-600 hover:bg-blue-50 hover:text-[#0052CC]'
                }`}
              >
                <Icon
                  size={18}
                  className={`shrink-0 transition-all duration-300 ease-out transform group-hover:scale-125 group-hover:-translate-y-0.5 group-hover:rotate-6 group-active:scale-90 md:w-5 md:h-5 ${
                    isActive ? 'text-white scale-110 -rotate-3' : 'text-slate-400 group-hover:text-[#0052CC]'
                  }`}
                />
                {!collapsed && (
                  <span className="ml-3 truncate flex-1 text-sm">{item.label}</span>
                )}
                {!collapsed && item.badge && (
                  <span
                    className={`ml-2 px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                      item.id === 'kalibrasi'
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : isActive
                          ? 'bg-blue-400/30 text-white border border-blue-300/40'
                          : 'bg-blue-100 text-blue-800 border border-blue-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className={`p-3 border-t border-slate-200 bg-slate-50/80 flex flex-col gap-2 ${logoOnly ? 'hidden' : ''}`}>
          {!collapsed ? (
            <>
              {user && (
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-2.5 text-left">
                  <div className="w-8 h-8 rounded-lg bg-[#0052CC] text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                    {user.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate leading-tight">{user.name}</p>
                    <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded mt-0.5 ${
                      ROLE_BADGE_STYLE[user.role]
                    }`}>
                      {ROLE_LABEL[user.role]}
                    </span>
                  </div>
                </div>
              )}
              <button
                onClick={logout}
                className="w-full py-2 hover:bg-rose-50 text-rose-700 hover:text-rose-800 rounded-xl text-xs font-bold border border-rose-400 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut size={14} />
                <span>Keluar</span>
              </button>
              <p
                className="text-[10px] font-medium text-slate-400 text-center mt-0.5"
                title={`Build: ${__BUILD_DATE__} (${__GIT_COMMIT__})`}
              >
                ©{new Date().getFullYear()} BBMKG V | chr$ | v{__APP_VERSION__}
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {user && (
                <div 
                  className="w-8 h-8 rounded-lg bg-[#0052CC] text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-2xs"
                  title={`${user.name} (${ROLE_LABEL[user.role]})`}
                >
                  {user.name.charAt(0)}
                </div>
              )}
              <button
                onClick={logout}
                title="Logout"
                className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg border border-rose-200 transition-colors cursor-pointer"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="fixed z-[60] -translate-y-1/2 pointer-events-none whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-lg"
        >
          <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
          {tooltip.text}
        </div>
      )}
    </>
  );
};