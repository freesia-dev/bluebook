import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, AlertTriangle, Users, FileSpreadsheet, Mail, UserCheck, CalendarClock, MessageSquareX, Wallet, CheckCheck,
  Inbox, Settings2, Shield, FileText, Briefcase, CreditCard, RotateCcw, TrendingDown, TrendingUp, Archive, Clock,
  CheckCircle2, ChevronDown, Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  useAppNotifications, type AppNotification, type NotifLevel, type NotifIcon, CATEGORY_LABELS, CATEGORY_GROUPS,
} from '@/hooks/use-notifications';

const iconMap: Record<NotifIcon, React.ComponentType<{ className?: string }>> = {
  alert: AlertTriangle, 'trend-down': TrendingDown, 'trend-up': TrendingUp, users: Users, sheet: FileSpreadsheet,
  mail: Mail, 'user-check': UserCheck, calendar: CalendarClock, wa: MessageSquareX, atm: Wallet, shield: Shield,
  file: FileText, briefcase: Briefcase, card: CreditCard, archive: Archive, clock: Clock, check: CheckCircle2,
};

const levelStyle: Record<NotifLevel, { dot: string; ikon: string; label: string }> = {
  critical: { dot: 'bg-destructive', ikon: 'bg-destructive/10 text-destructive', label: 'Perlu tindakan' },
  warning: { dot: 'bg-warning', ikon: 'bg-warning/15 text-warning-foreground dark:text-warning', label: 'Perlu dicek' },
  success: { dot: 'bg-success', ikon: 'bg-success/10 text-success', label: 'Kabar baik' },
  info: { dot: 'bg-primary', ikon: 'bg-primary/10 text-primary', label: 'Info' },
};

const waktu = (ts?: string) => {
  if (!ts) return '';
  const d = new Date(ts);
  const selisih = Date.now() - d.getTime();
  if (selisih < 0) return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const jam = Math.floor(selisih / 3600000);
  if (jam < 1) return 'baru saja';
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  return hari < 7 ? `${hari} hari lalu` : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

const BarisNotif: React.FC<{ n: AppNotification; dibaca: boolean; buka: (n: AppNotification) => void }> = ({ n, dibaca, buka }) => {
  const [lebar, setLebar] = useState(false);
  const Icon = iconMap[n.icon] ?? AlertTriangle;
  const st = levelStyle[n.level];
  return (
    <li className={cn('relative', !dibaca && 'bg-primary/[0.03]')}>
      {!dibaca && <span className={cn('absolute left-1.5 top-5 w-1.5 h-1.5 rounded-full', st.dot)} aria-label="belum dibaca" />}
      <div className="flex gap-3 px-4 py-3">
        <div className={cn('shrink-0 h-9 w-9 rounded-lg flex items-center justify-center', st.ikon)} aria-hidden><Icon className="w-4 h-4" /></div>
        <div className="flex-1 min-w-0">
          <button type="button" onClick={() => buka(n)} className="block w-full text-left">
            <p className={cn('text-sm leading-snug', dibaca ? 'font-medium text-muted-foreground' : 'font-semibold')}>{n.title}</p>
            {n.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.description}</p>}
          </button>
          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
            <span className="sr-only">{st.label}. </span>
            {n.ts && <span>{waktu(n.ts)}</span>}
            {n.detail?.length ? (
              <button type="button" onClick={() => setLebar((v) => !v)} aria-expanded={lebar} className="flex items-center gap-0.5 font-medium text-primary hover:underline">
                {lebar ? 'Sembunyikan' : `Lihat ${n.detail.length} nama`}<ChevronDown className={cn('w-3 h-3 transition-transform', lebar && 'rotate-180')} aria-hidden />
              </button>
            ) : null}
          </div>
          {lebar && n.detail && (
            <ul className="mt-1.5 space-y-0.5 rounded-md bg-muted/60 p-2 text-xs">
              {n.detail.map((d) => <li key={d} className="truncate">{d}</li>)}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
};

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [open, setOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [tab, setTab] = useState<'unread' | 'all'>('unread');
  const {
    notifications, pagi, unreadCount, unreadTotal, readIds, markRead, markAllRead, clearRead, isLoading,
    enabledCategories, toggleCategory, roleDefaults, savePrefs, kodeAo, saveKodeAo, simpanDiServer,
  } = useAppNotifications();
  const [ao, setAo] = useState(kodeAo ?? '');
  useEffect(() => { setAo(kodeAo ?? ''); }, [kodeAo]);
  const pakaiAo = ['officer_rk', 'officer_kredit', 'user', 'meranti', 'admin'].includes(userRole);

  const buka = (n: AppNotification) => { markRead(n.id); setOpen(false); navigate(n.href); };
  const visible = tab === 'unread' ? notifications.filter((n) => !readIds.has(n.id)) : notifications;
  const pagiBaru = pagi && !readIds.has(pagi.id);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Notifikasi${unreadCount ? ` (${unreadCount} perlu perhatian)` : ''}`} className="relative">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-destructive text-xs font-bold text-destructive-foreground flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : unreadTotal > 0 ? <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary" aria-hidden /> : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(420px,calc(100vw-16px))] p-0" sideOffset={8}>
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div>
              <h2 className="font-semibold text-sm">Notifikasi</h2>
              <p className="text-xs text-muted-foreground">
                {unreadCount > 0 ? `${unreadCount} perlu perhatian` : unreadTotal > 0 ? `${unreadTotal} info baru` : 'Semua sudah dibaca'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadTotal > 0 && (
                <Button variant="ghost" size="sm" className="text-xs h-8" onClick={markAllRead}><CheckCheck className="w-3.5 h-3.5 mr-1" />Tandai semua</Button>
              )}
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPrefsOpen(true)} aria-label="Pengaturan notifikasi"><Settings2 className="w-4 h-4" /></Button>
            </div>
          </div>

          {pagi && (
            <div className={cn('mx-3 mt-3 rounded-xl border p-3', pagiBaru ? 'border-secondary/50 bg-secondary/10' : 'bg-muted/40')}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5"><Sun className="w-3.5 h-3.5 text-secondary" aria-hidden />Hari ini</p>
              <ul className="mt-1.5 space-y-1">
                {pagi.butir.map((b) => (
                  <li key={b.teks}>
                    <button type="button" onClick={() => { markRead(pagi.id); setOpen(false); navigate(b.href); }} className="flex w-full items-center gap-2 text-left text-sm hover:underline">
                      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', levelStyle[b.nada].dot)} aria-hidden />{b.teks}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Tabs value={tab} onValueChange={(v) => setTab(v as 'unread' | 'all')} className="mt-2">
            <TabsList className="w-full rounded-none border-b bg-transparent h-9">
              <TabsTrigger value="unread" className="flex-1 text-xs">Belum dibaca {unreadTotal > 0 && `(${unreadTotal})`}</TabsTrigger>
              <TabsTrigger value="all" className="flex-1 text-xs">Semua ({notifications.length})</TabsTrigger>
            </TabsList>
          </Tabs>
          <ScrollArea className="max-h-[min(420px,60vh)]">
            {isLoading ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Memuat notifikasi…</div>
            ) : visible.length === 0 ? (
              <div className="p-8 text-center">
                <Inbox className="w-10 h-10 mx-auto text-muted-foreground/40 mb-2" aria-hidden />
                <p className="text-sm font-medium">{tab === 'unread' ? 'Tidak ada yang baru' : 'Belum ada notifikasi'}</p>
                <p className="text-xs text-muted-foreground mt-1">Notifikasi muncul saat ada kejadian yang perlu kamu ketahui, lalu hilang sendiri setelah urusannya beres.</p>
              </div>
            ) : (
              <ul className="divide-y">{visible.map((n) => <BarisNotif key={n.id} n={n} dibaca={readIds.has(n.id)} buka={buka} />)}</ul>
            )}
          </ScrollArea>

          <div className="px-4 py-2 border-t bg-muted/30 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Diperbarui tiap 5 menit</span>
            <button type="button" onClick={() => void clearRead()} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1" title="Tampilkan lagi semua yang sudah dibaca">
              <RotateCcw className="w-3 h-3" aria-hidden />Tampilkan ulang
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pengaturan Notifikasi</DialogTitle>
            <DialogDescription>
              Pilih kabar yang ingin kamu terima. {simpanDiServer ? 'Tersimpan di akunmu, sama di semua perangkat.' : 'Tersimpan di browser ini.'}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[min(460px,60vh)] pr-3">
            <div className="space-y-4">
              {pakaiAo && (
                <div className="rounded-lg border p-3 space-y-2">
                  <label htmlFor="kode-ao" className="text-sm font-semibold">Kode AO saya</label>
                  <p className="text-xs text-muted-foreground">Isi sesuai kolom AO di MLF (mis. AO01) supaya notifikasi kredit hanya berisi debitur kelolaanmu. Kosongkan untuk semua debitur.</p>
                  <div className="flex gap-2">
                    <Input id="kode-ao" value={ao} onChange={(e) => setAo(e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="AO01" className="h-9 w-32" />
                    <Button size="sm" variant="outline" onClick={() => void saveKodeAo(ao || null)} disabled={(ao || '') === (kodeAo || '')}>Simpan</Button>
                  </div>
                </div>
              )}
              {CATEGORY_GROUPS.map((group) => {
                const items = group.items.filter((c) => roleDefaults.includes(c) || enabledCategories.has(c));
                if (!items.length) return null;
                return (
                  <div key={group.label}>
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{group.label}</h3>
                    <div className="space-y-1">
                      {items.map((c) => (
                        <label key={c} className="flex items-center justify-between gap-3 p-2 rounded-md hover:bg-muted/60 cursor-pointer">
                          <span className="text-sm">{CATEGORY_LABELS[c]}</span>
                          <Switch checked={enabledCategories.has(c)} onCheckedChange={() => toggleCategory(c)} />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => savePrefs(new Set(roleDefaults))}>Kembalikan bawaan peran</Button>
            <Button size="sm" onClick={() => setPrefsOpen(false)}>Selesai</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
