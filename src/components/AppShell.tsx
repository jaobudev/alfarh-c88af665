import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  BarChart3, Bell, BookMarked, CalendarDays, FileText, Gauge, History, Home, ListChecks,
  Lock, Scale, Search, Settings, ShieldCheck, UserCog, Users, ClipboardList, UserCircle2,
} from "lucide-react";
import { useStore } from "@/store/store";
import { ROLES, type RoleId } from "@/store/types";
import { canAccess, DEMO_USERS } from "@/store/access";
import { alertsFor, scopedEmployeeIds } from "@/store/selectors";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const NAV = [
  { group: "General", items: [{ to: "/", label: "Tablero", icon: Home }] },
  {
    group: "Módulos",
    items: [
      { to: "/empleados", label: "M1 · Empleados", icon: Users },
      { to: "/documentos", label: "M2 · Documental", icon: FileText },
      { to: "/vacaciones", label: "M3 · Vacaciones", icon: CalendarDays },
      { to: "/novedades", label: "M4 · Novedades", icon: Bell },
      { to: "/desempeno", label: "M5 · Desempeño", icon: Gauge },
      { to: "/reportes", label: "M6 · Reportes", icon: BarChart3 },
    ],
  },
  {
    group: "Plataforma transversal",
    items: [
      { to: "/plataforma/usuarios", label: "Usuarios", icon: UserCog },
      { to: "/plataforma/permisos", label: "Roles y permisos", icon: ShieldCheck },
      { to: "/plataforma/catalogos", label: "Catálogos", icon: BookMarked },
      { to: "/plataforma/auditoria", label: "Bitácora", icon: History },
      { to: "/plataforma/configuracion", label: "Configuración y control", icon: Settings },
    ],
  },
  {
    group: "Gobierno del proyecto",
    items: [
      { to: "/trazabilidad", label: "Trazabilidad", icon: ListChecks },
      { to: "/decisiones", label: "Decisiones DEC", icon: Scale },
    ],
  },
] as const;

type NavItem = (typeof NAV)[number]["items"][number];

function AppSidebar() {
  const { state } = useStore();
  const { setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-1 py-2">
          <ClipboardList className="h-6 w-6 shrink-0 text-sidebar-primary" />
          <div className="group-data-[collapsible=icon]:hidden">
            <div className="font-display text-sm font-semibold leading-tight">EMPRESA ALFA S.A.S.</div>
            <div className="text-[11px] opacity-70">Gestión de RR. HH.</div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((g) => {
          const items = (g.items as readonly NavItem[]).filter((it) => canAccess(state.role, it.to));
          if (!items.length) return null;
          return (
            <SidebarGroup key={g.group}>
              <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((it) => {
                    const active = it.to === "/" ? path === "/" : path.startsWith(it.to);
                    return (
                      <SidebarMenuButton key={it.to} asChild isActive={active} tooltip={it.label}>
                        <Link to={it.to} onClick={() => setOpenMobile(false)}>
                          <it.icon className="h-4 w-4" />
                          <span>{it.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
    </Sidebar>
  );
}

function GlobalSearch() {
  const { state } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    if (q.trim().length < 2) return [];
    const t = q.toLowerCase();
    const pages = NAV.flatMap((g) => [...g.items] as NavItem[])
      .filter((it) => canAccess(state.role, it.to) && it.label.toLowerCase().includes(t))
      .map((it) => ({ key: it.to, label: it.label, hint: "Página", to: it.to }));
    const ids = scopedEmployeeIds(state);
    const emps = ids && canAccess(state.role, "/empleados")
      ? state.employees.filter((e) => ids.has(e.id) && `${e.name} ${e.id} ${e.document}`.toLowerCase().includes(t)).slice(0, 6)
          .map((e) => ({ key: e.id, label: e.name, hint: `${e.id} · ${e.area}`, to: "/empleados" }))
      : [];
    return [...pages, ...emps];
  }, [q, state]);

  return (
    <Popover open={results.length > 0} onOpenChange={(o) => !o && setQ("")}>
      <PopoverTrigger asChild>
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Buscar" placeholder="Buscar páginas o empleados autorizados" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-1" onOpenAutoFocus={(e) => e.preventDefault()}>
        {results.map((r) => (
          <button key={r.key} type="button" onClick={() => { navigate({ to: r.to }); setQ(""); }}
            className="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent">
            <span>{r.label}</span><span className="text-xs text-muted-foreground">{r.hint}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function Notifications() {
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const alerts = alertsFor(state);
  const unread = alerts.filter((a) => !state.readAlerts.includes(a.id));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notificaciones" className="relative">
          <Bell className="h-5 w-5" />
          {unread.length > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-pending px-1 text-[10px] font-semibold text-pending-foreground">{unread.length}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Notificaciones simuladas</span>
          {unread.length > 0 && (
            <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => dispatch({ type: "markAlertsRead", ids: unread.map((a) => a.id) })}>
              Marcar todas como leídas
            </button>
          )}
        </div>
        {alerts.length === 0 && <p className="p-4 text-sm text-muted-foreground">Sin notificaciones.</p>}
        {alerts.map((a) => (
          <button key={a.id} type="button" onClick={() => { dispatch({ type: "markAlertsRead", ids: [a.id] }); navigate({ to: a.to }); }}
            className="flex w-full items-start gap-2 border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-accent">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${state.readAlerts.includes(a.id) ? "bg-border" : "bg-pending"}`} />
            {a.text}
          </button>
        ))}
        <p className="px-3 py-2 text-[11px] text-muted-foreground">Solo dentro del prototipo. No se envían notificaciones externas (DEC-04).</p>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { state, dispatch } = useStore();
  const user = DEMO_USERS[state.role];
  const role = ROLES.find((r) => r.id === state.role)!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 px-2" aria-label="Perfil de usuario">
          <UserCircle2 className="h-6 w-6 text-primary" />
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-sm font-medium">{user.name}</span>
            <span className="block text-[11px] text-muted-foreground">{role.label}</span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-semibold">{user.name}</div>
          <div className="mt-1 text-xs text-muted-foreground">{role.scope}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Cambiar perfil de demostración</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={state.role} onValueChange={(v) => dispatch({ type: "setRole", role: v as RoleId })}>
          {ROLES.map((r) => <DropdownMenuRadioItem key={r.id} value={r.id}>{r.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[11px] text-muted-foreground">Sin autenticación real: el perfil es una simulación.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccessDenied() {
  const { state } = useStore();
  const role = ROLES.find((r) => r.id === state.role)!;
  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border bg-card p-8 text-center shadow-soft">
      <Lock className="mx-auto h-10 w-10 text-destructive" />
      <h1 className="mt-4 font-display text-xl font-semibold">Acceso denegado</h1>
      <p className="mt-2 text-sm text-muted-foreground">El perfil <strong>{role.label}</strong> no tiene autorización para esta sección según la matriz de permisos de demostración (DEC-02).</p>
      <Button asChild className="mt-6"><Link to="/">Volver al tablero</Link></Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const allowed = canAccess(state.role, path);
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-center gap-x-3 bg-institutional px-4 py-1.5 text-center text-[11px] font-semibold tracking-wide text-institutional-foreground">
            <span>EMPRESA ALFA S.A.S.</span><span className="opacity-50">|</span>
            <span>PROTOTIPO FUNCIONAL – VERSIÓN 0.1</span><span className="opacity-50">|</span>
            <span className="text-pending">DATOS FICTICIOS – NO PRODUCTIVO</span>
          </div>
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-card px-3 py-2 md:px-5">
            <SidebarTrigger aria-label="Mostrar u ocultar menú" />
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              <Select value={state.role} onValueChange={(v) => dispatch({ type: "setRole", role: v as RoleId })}>
                <SelectTrigger aria-label="Perfil de demostración" className="hidden w-48 md:flex"><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
              <Notifications />
              <ProfileMenu />
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 lg:p-8">{allowed ? children : <AccessDenied />}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-institutional">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function StagePending({ title, stage, stories }: { title: string; stage: number; stories: string[] }) {
  const { state } = useStore();
  const role = ROLES.find((r) => r.id === state.role)!;
  return (
    <>
      <PageHeader title={title} subtitle={`Funcionalidad programada para la etapa ${stage} del plan.`} />
      <div className="rounded-lg border border-dashed bg-card p-6">
        <p className="text-sm"><span className="font-medium">Alcance de su perfil ({role.label}):</span> <span className="text-muted-foreground">{role.scope}</span></p>
        <p className="mt-4 text-sm text-muted-foreground">Historias asociadas:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {stories.map((s) => <span key={s} className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">{s}</span>)}
        </div>
      </div>
    </>
  );
}
