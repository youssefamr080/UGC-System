import { NavLink, useLocation } from "react-router-dom";
import {
    Sparkles,
    LayoutDashboard,
    FolderKanban,
    Search,
    MessageSquareMore,
    BarChart3,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const navItems = [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/campaigns", icon: FolderKanban, label: "Campaigns" },
    { to: "/search", icon: Search, label: "Quick Search" },
];

const Sidebar = () => {
    const [collapsed, setCollapsed] = useState(false);
    const location = useLocation();

    return (
        <aside
            className={cn(
                "h-screen sticky top-0 flex flex-col border-r border-sidebar-border bg-[hsl(var(--sidebar-background))] transition-all duration-300 z-40",
                collapsed ? "w-[68px]" : "w-[240px]"
            )}
        >
            {/* Logo */}
            <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
                <div className="p-2 rounded-lg bg-primary/10 glow-primary shrink-0">
                    <Sparkles className="w-5 h-5 text-primary" />
                </div>
                {!collapsed && (
                    <div className="overflow-hidden">
                        <h1 className="text-lg font-bold gradient-text whitespace-nowrap">CreatorScope</h1>
                        <p className="text-[10px] text-muted-foreground whitespace-nowrap">UGC Campaign Manager</p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-3 space-y-1">
                <p className={cn(
                    "text-[10px] uppercase tracking-widest text-muted-foreground/60 mb-3 px-3",
                    collapsed && "text-center px-0"
                )}>
                    {collapsed ? "•" : "Menu"}
                </p>
                {navItems.map((item) => {
                    const isActive = item.to === "/"
                        ? location.pathname === "/"
                        : location.pathname.startsWith(item.to);

                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={cn(
                                "sidebar-link",
                                isActive && "sidebar-link-active",
                                collapsed && "justify-center px-2"
                            )}
                        >
                            <item.icon className="w-[18px] h-[18px] shrink-0" />
                            {!collapsed && <span>{item.label}</span>}
                        </NavLink>
                    );
                })}
            </nav>

            {/* Collapse toggle */}
            <div className="p-3 border-t border-sidebar-border">
                <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="sidebar-link w-full justify-center"
                >
                    {collapsed ? (
                        <ChevronRight className="w-4 h-4" />
                    ) : (
                        <>
                            <ChevronLeft className="w-4 h-4" />
                            <span>Collapse</span>
                        </>
                    )}
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
