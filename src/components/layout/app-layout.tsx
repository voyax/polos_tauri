import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, Baby, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHospitalConfig } from "@/hooks";
import { useAppStore } from "@/stores";
import appLogo from "@/assets/app-logo.png";

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  /** 自定义激活判断（默认按路径前缀） */
  active?: boolean;
}

// 固定窄栏：图标 + 文字，不再提供展开/收起
function NavItem({ to, icon, label, active }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] leading-none transition-colors",
          (active ?? isActive)
            ? "bg-slate-100 text-slate-900 font-medium"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
        )
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}

export function AppLayout() {
  const { data: hospitalConfig } = useHospitalConfig();
  const lastInfantId = useAppStore((s) => s.lastInfantId);
  const { pathname } = useLocation();

  const hospitalName = hospitalConfig?.hospitalName || "";
  const logoPath = hospitalConfig?.logoPath;

  return (
    <div className="flex h-screen bg-slate-50">
      {/* 侧边栏 */}
      <aside className="flex w-[72px] flex-shrink-0 flex-col border-r border-slate-200 bg-white">
        {/* Logo：默认用应用图标，设置里上传了医院 Logo 就用医院的；点击回到首页 */}
        <Link
          to="/"
          title={hospitalName ? `${hospitalName} · 首页` : "首页"}
          className="flex h-16 items-center justify-center border-b border-slate-200 transition-opacity hover:opacity-80"
        >
          <img src={logoPath || appLogo} alt={hospitalName || "首页"} className="h-9 w-9 rounded-lg object-contain" />
        </Link>

        {/* 导航 */}
        <nav className="flex-1 space-y-1 p-2">
          <NavItem to="/" icon={<LayoutDashboard className="h-5 w-5" />} label="首页" active={pathname === "/"} />
          <NavItem
            to={lastInfantId ? `/infant/${lastInfantId}` : "/infant"}
            icon={<Baby className="h-5 w-5" />}
            label="宝宝档案"
            active={pathname.startsWith("/infant")}
          />
        </nav>

        {/* 设置 */}
        <div className="border-t border-slate-200 p-2">
          <NavItem to="/settings" icon={<Settings className="h-5 w-5" />} label="设置" />
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="flex-1 min-w-0 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
