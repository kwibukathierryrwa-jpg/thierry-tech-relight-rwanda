import React, {useEffect, useMemo, useState} from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  DollarSign,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  Printer,
  RefreshCw,
  Rocket,
  Settings,
  Star,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  InvoiceRecord,
  RequestStatus,
  SessionUser,
  SiteLanguage,
  WorkspaceBootstrapData,
} from '../types.ts';
import {getText} from '../i18n.ts';
import {api, readImageAsDataUrl} from '../lib/api.ts';

type WorkspacePage =
  | 'dashboard'
  | 'booking'
  | 'requests'
  | 'tracking'
  | 'projects'
  | 'notifications'
  | 'finance'
  | 'academy'
  | 'reviews'
  | 'business-tools'
  | 'customers'
  | 'settings';

interface WorkspaceViewProps {
  user: SessionUser;
  lang: SiteLanguage;
  onChangeLang: (lang: SiteLanguage) => void;
  onLogout: () => void;
}

const REQUEST_STATUSES: RequestStatus[] = [
  'Pending',
  'Received',
  'Processing',
  'In Repair',
  'Completed',
  'Delivered',
];

export function WorkspaceView({
  user,
  lang,
  onChangeLang,
  onLogout,
}: WorkspaceViewProps) {
  const t = (key: Parameters<typeof getText>[1]) => getText(lang, key);
  const isAdmin = user.role === 'Admin';

  const [page, setPage] = useState<WorkspacePage>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<WorkspaceBootstrapData>({
    accounts: [],
    requests: [],
    messages: [],
    broadcasts: [],
    projects: [],
    reviews: [],
    invoices: [],
    products: [],
    technicians: [],
    adminProfilePhoto: '',
    waBusinessNumber: '',
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  // Confirm modal state (replaces window.confirm)
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Printable invoice modal state (replaces window.open)
  const [printInvoice, setPrintInvoice] = useState<InvoiceRecord | null>(null);

  // Photo preview modal
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // Booking form
  const [bookType, setBookType] = useState('LED E27');
  const [bookQty, setBookQty] = useState(1);
  const [bookDate, setBookDate] = useState('');
  const [bookPhone, setBookPhone] = useState(user.phone || '');
  const [bookNote, setBookNote] = useState('');

  // Repair form
  const [repairType, setRepairType] = useState('LED E27 (screw base)');
  const [repairQty, setRepairQty] = useState(1);
  const [repairPhone, setRepairPhone] = useState(user.phone || '');
  const [repairLocation, setRepairLocation] = useState(user.address || '');
  const [repairProblem, setRepairProblem] = useState('');
  const [repairPhotoData, setRepairPhotoData] = useState('');

  // Project upload (Admin)
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectFiles, setProjectFiles] = useState<File[]>([]);

  // Chat & broadcasts
  const [selectedThreadPhone, setSelectedThreadPhone] = useState('');
  const [chatText, setChatText] = useState('');
  const [broadcastText, setBroadcastText] = useState('');

  // Reviews
  const [reviewText, setReviewText] = useState('');
  const [reviewStars, setReviewStars] = useState(5);

  // Business tools
  const [invCustomer, setInvCustomer] = useState('');
  const [invPhone, setInvPhone] = useState('');
  const [invDesc, setInvDesc] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [waNumber, setWaNumber] = useState('');
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('');
  const [techName, setTechName] = useState('');
  const [techPhone, setTechPhone] = useState('');
  const [techSkill, setTechSkill] = useState('');

  // Admin settings photo
  const [pendingAdminPhoto, setPendingAdminPhoto] = useState('');

  function notify(type: 'ok' | 'err', text: string) {
    setToast({type, text});
  }

  async function refreshWorkspace(silent = false) {
    try {
      const next = await api.getWorkspaceBootstrap();
      setData(next);
      setWaNumber(next.waBusinessNumber || '');
    } catch (err) {
      if (!silent) {
        notify('err', err instanceof Error ? err.message : 'Failed to load data');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshWorkspace();
    const timer = window.setInterval(() => {
      void refreshWorkspace(true);
    }, 8000);
    return () => window.clearInterval(timer);
  }, []);

  // Build threads for Admin (includes both registered customers AND homepage visitors)
  const threads = useMemo(() => {
    const map = new Map<
      string,
      {phone: string; name: string; unread: number; lastText: string; lastId: number}
    >();

    for (const acc of data.accounts) {
      map.set(acc.phone, {
        phone: acc.phone,
        name: acc.name,
        unread: 0,
        lastText: '',
        lastId: 0,
      });
    }

    for (const m of data.messages) {
      const existing = map.get(m.phone) ?? {
        phone: m.phone,
        name: m.from !== 'Admin' ? m.fromName : m.phone,
        unread: 0,
        lastText: '',
        lastId: 0,
      };
      if (m.from !== 'Admin' && m.fromName && existing.name === m.phone) {
        existing.name = m.fromName;
      }
      if (m.from !== 'Admin' && !m.isRead) {
        existing.unread += 1;
      }
      if (m.id >= existing.lastId) {
        existing.lastId = m.id;
        existing.lastText = m.text;
      }
      map.set(m.phone, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.lastId - a.lastId);
  }, [data.accounts, data.messages]);

  const totalUnreadCount = useMemo(
    () =>
      isAdmin
        ? data.messages.filter((m) => m.from !== 'Admin' && !m.isRead).length
        : 0,
    [data.messages, isAdmin],
  );

  useEffect(() => {
    if (isAdmin && !selectedThreadPhone && threads.length > 0) {
      setSelectedThreadPhone(threads[0].phone);
    }
  }, [isAdmin, selectedThreadPhone, threads]);

  const activeThreadPhone = isAdmin ? selectedThreadPhone : user.phone;
  const activeMessages = useMemo(
    () => data.messages.filter((m) => m.phone === activeThreadPhone),
    [data.messages, activeThreadPhone],
  );

  async function selectThread(phone: string) {
    setSelectedThreadPhone(phone);
    if (isAdmin && phone) {
      const hasUnread = data.messages.some(
        (m) => m.phone === phone && m.from !== 'Admin' && !m.isRead,
      );
      if (hasUnread) {
        try {
          await api.markThreadRead(phone);
          await refreshWorkspace(true);
        } catch {
          // ignore
        }
      }
    }
  }

  function openPage(next: WorkspacePage) {
    if (
      !isAdmin &&
      ['finance', 'business-tools', 'customers', 'settings'].includes(next)
    ) {
      notify('err', 'Iki gice kigenewe Admin gusa.');
      return;
    }
    setPage(next);
    setSidebarOpen(false);
    window.scrollTo(0, 0);
  }

  async function handleBookSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createRequest({
        type: 'Appointment',
        bulb: bookType,
        qty: bookQty,
        date: bookDate,
        phone: bookPhone.trim(),
        note: bookNote.trim(),
      });
      setBookNote('');
      setBookQty(1);
      await refreshWorkspace(true);
      notify('ok', 'Ubusabe bwa gahunda bwoherejwe neza!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to submit booking');
    }
  }

  async function handleRepairSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createRequest({
        type: 'Repair',
        bulb: repairType,
        qty: repairQty,
        phone: repairPhone.trim(),
        location: repairLocation.trim(),
        note: repairProblem.trim(),
        photo: repairPhotoData,
      });
      setRepairProblem('');
      setRepairPhotoData('');
      setRepairQty(1);
      await refreshWorkspace(true);
      notify('ok', 'Ubusabe bwo gusana itara bwakiriwe neza!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to submit request');
    }
  }

  async function handleStatusChange(id: number, status: RequestStatus) {
    try {
      await api.updateRequestStatus(id, status);
      await refreshWorkspace(true);
      notify('ok', `Status yahinduwe kuri ${status}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !activeThreadPhone) return;
    try {
      await api.sendMessage({
        phone: activeThreadPhone,
        text: trimmed,
      });
      setChatText('');
      await refreshWorkspace(true);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to send message');
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    try {
      await api.createBroadcast(broadcastText.trim());
      setBroadcastText('');
      await refreshWorkspace(true);
      notify('ok', 'Itangazo ryoherejwe ku bakiriya bose.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to send announcement');
    }
  }

  async function handleProjectUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!projectFiles.length || !projectTitle.trim()) return;
    try {
      for (const file of projectFiles) {
        const image = await readImageAsDataUrl(file);
        if (image) {
          await api.createProject({
            title: projectTitle.trim(),
            description: projectDesc.trim(),
            image,
          });
        }
      }
      setProjectTitle('');
      setProjectDesc('');
      setProjectFiles([]);
      await refreshWorkspace(true);
      notify('ok', 'Amafoto y’umushinga yabitswe neza.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to upload project');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewText.trim()) return;
    try {
      await api.createReview({text: reviewText.trim(), stars: reviewStars});
      setReviewText('');
      setReviewStars(5);
      await refreshWorkspace(true);
      notify('ok', 'Murakoze ku gitekerezo mwatanze!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to submit review');
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createInvoice({
        customer: invCustomer.trim(),
        phone: invPhone.trim(),
        description: invDesc.trim(),
        amount: Number(invAmount) || 0,
      });
      setInvCustomer('');
      setInvPhone('');
      setInvDesc('');
      setInvAmount('');
      await refreshWorkspace(true);
      notify('ok', 'Fagitire yakozwe neza.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to create invoice');
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createProduct({
        name: productName.trim(),
        price: Number(productPrice) || 0,
        stock: Number(productStock) || 0,
      });
      setProductName('');
      setProductPrice('');
      setProductStock('');
      await refreshWorkspace(true);
      notify('ok', 'Igicuruzwa cyongeweho.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to add product');
    }
  }

  async function handleAddTechnician(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createTechnician({
        name: techName.trim(),
        phone: techPhone.trim(),
        skill: techSkill.trim(),
      });
      setTechName('');
      setTechPhone('');
      setTechSkill('');
      await refreshWorkspace(true);
      notify('ok', 'Technician yongeweho.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to add technician');
    }
  }

  async function handleSaveWhatsApp() {
    try {
      await api.updateSettings({waBusinessNumber: waNumber});
      await refreshWorkspace(true);
      notify('ok', 'Nimero ya WhatsApp yabitswe.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save number');
    }
  }

  async function handleSaveAdminPhoto() {
    if (!pendingAdminPhoto) {
      notify('err', 'Banza uhitemo ifoto.');
      return;
    }
    try {
      await api.updateSettings({adminProfilePhoto: pendingAdminPhoto});
      setPendingAdminPhoto('');
      await refreshWorkspace(true);
      notify('ok', 'Ifoto ya Admin yabitswe.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save photo');
    }
  }

  async function handleRemoveAdminPhoto() {
    try {
      await api.updateSettings({adminProfilePhoto: ''});
      setPendingAdminPhoto('');
      await refreshWorkspace(true);
      notify('ok', 'Ifoto yakuweho.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to remove photo');
    }
  }

  const navItems: Array<{
    id: WorkspacePage;
    label: string;
    icon: React.ReactNode;
    adminOnly?: boolean;
    badge?: number;
  }> = [
    {id: 'dashboard', label: t('dashboard'), icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'booking', label: t('booking'), icon: <Calendar className="h-4 w-4" />},
    {id: 'requests', label: t('requests'), icon: <Lightbulb className="h-4 w-4" />},
    {id: 'tracking', label: t('tracking'), icon: <MapPin className="h-4 w-4" />},
    {id: 'projects', label: t('projects'), icon: <Wrench className="h-4 w-4" />},
    {
      id: 'notifications',
      label: t('notifications'),
      icon: <Bell className="h-4 w-4" />,
      badge: totalUnreadCount,
    },
    {
      id: 'finance',
      label: t('finance'),
      icon: <DollarSign className="h-4 w-4" />,
      adminOnly: true,
    },
    {id: 'academy', label: t('academy'), icon: <BookOpen className="h-4 w-4" />},
    {id: 'reviews', label: t('reviews'), icon: <Star className="h-4 w-4" />},
    {
      id: 'business-tools',
      label: t('businessTools'),
      icon: <Rocket className="h-4 w-4" />,
      adminOnly: true,
    },
    {
      id: 'customers',
      label: t('customers'),
      icon: <Users className="h-4 w-4" />,
      adminOnly: true,
    },
    {
      id: 'settings',
      label: t('settings'),
      icon: <Settings className="h-4 w-4" />,
      adminOnly: true,
    },
  ];

  const pageTitle = navItems.find((i) => i.id === page)?.label || 'Dashboard';

  const totalInvoiceRevenue = data.invoices.reduce(
    (sum, inv) => sum + Number(inv.amount || 0),
    0,
  );
  const averageRating =
    data.reviews.length > 0
      ? (
          data.reviews.reduce((sum, r) => sum + Number(r.stars || 5), 0) /
          data.reviews.length
        ).toFixed(1)
      : null;

  return (
    <div className="min-h-screen bg-[#f3f6fb] text-[#172536]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-gradient-to-b from-[#10243d] via-[#163d5d] to-[#3f357c] px-4 py-5 text-white transition-transform md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="border-b border-white/15 pb-4">
          <div className="flex items-center gap-2.5 text-lg font-extrabold">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f2b84b] text-[#102238]">
              <Lightbulb className="h-5 w-5" />
            </span>
            <span>
              RELIGHT <span className="text-[#f2b84b]">RWANDA</span>
            </span>
          </div>
          <p className="mt-1 pl-12 text-[10px] font-bold tracking-widest text-slate-300">
            {user.role.toUpperCase()} WORKSPACE
          </p>
        </div>

        <nav className="mt-4 flex-1 space-y-1">
          {navItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openPage(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#197bb4] to-[#7254c7] text-white'
                      : 'text-slate-200 hover:bg-white/10 hover:text-[#f2b84b]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-md bg-[#f2b84b] px-1.5 py-0.5 text-[10px] font-extrabold text-[#10243d] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="border-t border-white/15 pt-3">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-[#f2b84b]"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="md:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-1.5 text-[#10243d] hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="text-base font-extrabold text-[#10243d] sm:text-lg">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshWorkspace()}
              title="Refresh"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#10243d]"
            >
              <option value="rw">RW</option>
              <option value="en">EN</option>
              <option value="fr">FR</option>
            </select>

            <div className="flex items-center gap-2 text-xs font-bold text-[#10243d]">
              <div className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-[#fff0d2] text-[#8c5d0b]">
                {isAdmin && data.adminProfilePhoto ? (
                  <img
                    src={data.adminProfilePhoto}
                    alt={user.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </div>
              <span className="hidden sm:inline">{user.name}</span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-7">
          {toast && (
            <div
              className={`no-print flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                toast.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading workspace...
            </div>
          ) : (
            <>
              {/* DASHBOARD */}
              {page === 'dashboard' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#10243d] to-[#214b66] p-6 text-white sm:p-7">
                    <div>
                      <h1 className="text-2xl font-extrabold">
                        {t('welcome')}, {user.name}
                      </h1>
                      <p className="mt-1 text-sm text-slate-200">
                        {isAdmin
                          ? 'Ubu uri gucunga RELIGHT RWANDA. Ubutumwa n’ubusabe bw’abakiriya bose bugaragara hano.'
                          : 'Ubu uri muri konti yawe ya RELIGHT RWANDA.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <span className="text-xs text-slate-500">Repair requests</span>
                      <strong className="mt-2 block text-2xl font-extrabold text-[#10243d] tabular-nums">
                        {data.requests.length}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <span className="text-xs text-slate-500">
                        {isAdmin ? 'Unread messages' : 'Messages'}
                      </span>
                      <strong className="mt-2 block text-2xl font-extrabold text-[#10243d] tabular-nums">
                        {isAdmin ? totalUnreadCount : data.messages.length}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <span className="text-xs text-slate-500">Projects</span>
                      <strong className="mt-2 block text-2xl font-extrabold text-[#10243d] tabular-nums">
                        {data.projects.length}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <span className="text-xs text-slate-500">Account type</span>
                      <strong className="mt-2 block text-lg font-extrabold text-[#10243d]">
                        {user.role}
                      </strong>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 text-base font-extrabold text-[#10243d]">
                      {t('chooseAction')}
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        {
                          id: 'notifications' as WorkspacePage,
                          title: 'Ubutumwa & Notifications',
                          desc: isAdmin
                            ? 'Reba kandi usubize ubutumwa bw’abakiriya bose.'
                            : 'Vugana na Thierry mu ibanga kandi urebe amatangazo.',
                          icon: <Bell className="h-5 w-5 text-[#b47a12]" />,
                        },
                        {
                          id: 'requests' as WorkspacePage,
                          title: 'Maintenance & Repair',
                          desc: 'Saba gusana amatara ya LED yapfuye (E27 / B22).',
                          icon: <Lightbulb className="h-5 w-5 text-[#b47a12]" />,
                        },
                        {
                          id: 'booking' as WorkspacePage,
                          title: 'Book an Appointment',
                          desc: 'Saba igihe cyo gusuzumirwa cyangwa gusanirwa amatara.',
                          icon: <Calendar className="h-5 w-5 text-[#b47a12]" />,
                        },
                        {
                          id: 'tracking' as WorkspacePage,
                          title: 'Project Tracking',
                          desc: 'Kurikirana aho ubusabe bwawe bugeze.',
                          icon: <MapPin className="h-5 w-5 text-[#b47a12]" />,
                        },
                        {
                          id: 'projects' as WorkspacePage,
                          title: 'Our Projects',
                          desc: 'Reba ibikorwa byo gusana amatara.',
                          icon: <Wrench className="h-5 w-5 text-[#b47a12]" />,
                        },
                        {
                          id: 'reviews' as WorkspacePage,
                          title: 'Customer Reviews',
                          desc: 'Siga igitekerezo ku kazi wakozeho.',
                          icon: <Star className="h-5 w-5 text-[#b47a12]" />,
                        },
                      ].map((tile) => (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => openPage(tile.id)}
                          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:-translate-y-0.5 hover:border-[#e6bd68] hover:shadow-md"
                        >
                          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[#fff4dc]">
                            {tile.icon}
                          </div>
                          <h4 className="text-sm font-extrabold text-[#10243d]">{tile.title}</h4>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {tile.desc}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* BOOKING */}
              {page === 'booking' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h1 className="text-xl font-extrabold text-[#10243d]">Book an Appointment</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Saba gahunda yo kuganira cyangwa gusuzumirwa amatara.
                  </p>
                  <form onSubmit={handleBookSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Ubwoko bw&apos;amatara</label>
                      <select
                        value={bookType}
                        onChange={(e) => setBookType(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      >
                        <option>LED E27</option>
                        <option>LED B22</option>
                        <option>Andi matara</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Umubare</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={bookQty}
                        onChange={(e) => setBookQty(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Itariki wifuza</label>
                      <input
                        type="date"
                        required
                        value={bookDate}
                        onChange={(e) => setBookDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Telefone yo kukugeraho</label>
                      <input
                        required
                        value={bookPhone}
                        onChange={(e) => setBookPhone(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-xs font-bold">Ubutumwa / Ibisobanuro</label>
                      <textarea
                        rows={3}
                        value={bookNote}
                        onChange={(e) => setBookNote(e.target.value)}
                        placeholder="Sobanura icyo ukeneye..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-6 py-3 text-sm font-extrabold text-white"
                      >
                        Ohereza ubusabe
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* MAINTENANCE & REPAIR */}
              {page === 'requests' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h1 className="text-xl font-extrabold text-[#10243d]">Maintenance &amp; Repair</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Saba gusanirwa amatara ya LED, harimo E27 na B22.
                  </p>
                  <form onSubmit={handleRepairSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Ubwoko bw&apos;itara</label>
                      <select
                        value={repairType}
                        onChange={(e) => setRepairType(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      >
                        <option>LED E27 (screw base)</option>
                        <option>LED B22 (bayonet base)</option>
                        <option>Ubundi bwoko / Simbizi</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Umubare w&apos;amatara</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={repairQty}
                        onChange={(e) => setRepairQty(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Telefone</label>
                      <input
                        required
                        value={repairPhone}
                        onChange={(e) => setRepairPhone(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">Aho amatara aherereye</label>
                      <input
                        required
                        value={repairLocation}
                        onChange={(e) => setRepairLocation(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-xs font-bold">Ikibazo afite</label>
                      <textarea
                        required
                        rows={3}
                        value={repairProblem}
                        onChange={(e) => setRepairProblem(e.target.value)}
                        placeholder="Urugero: Itara ntirikaka cyangwa rirazima..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-xs font-bold">
                        Ongeraho ifoto y’itara rifite ikibazo (ntibigomba)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 2 * 1024 * 1024) {
                            notify('err', 'Ifoto igomba kuba munsi ya 2MB.');
                            return;
                          }
                          setRepairPhotoData(await readImageAsDataUrl(file));
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-6 py-3 text-sm font-extrabold text-white"
                      >
                        Ohereza ubusabe bwo gusana
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* PROJECT TRACKING */}
              {page === 'tracking' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">Project Tracking</h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Kurikirana aho ubusabe bwawe bugeze.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="p-3">Ubwoko</th>
                          <th className="p-3">Itara</th>
                          <th className="p-3">Umubare</th>
                          <th className="p-3">Uwatanze amatara</th>
                          <th className="p-3">Telefone</th>
                          <th className="p-3">Aho atuye</th>
                          <th className="p-3">Ibisobanuro</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Itariki</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.requests.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="p-8 text-center text-slate-500">
                              Nta kazi urasaba.
                            </td>
                          </tr>
                        ) : (
                          data.requests.map((r) => (
                            <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                              <td className="p-3 font-semibold">{r.type}</td>
                              <td className="p-3">{r.bulb}</td>
                              <td className="p-3 tabular-nums">{r.qty}</td>
                              <td className="p-3">{r.owner}</td>
                              <td className="p-3 tabular-nums">{r.phone || r.ownerPhone}</td>
                              <td className="p-3">{r.ownerAddress || r.location || '—'}</td>
                              <td className="p-3">
                                <p>{r.note || '—'}</p>
                                {r.photo && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewPhoto(r.photo)}
                                    className="mt-1 text-[11px] font-bold text-[#1677c8] hover:underline"
                                  >
                                    Reba ifoto
                                  </button>
                                )}
                              </td>
                              <td className="p-3">
                                {isAdmin ? (
                                  <select
                                    value={r.status}
                                    onChange={(e) =>
                                      void handleStatusChange(
                                        r.id,
                                        e.target.value as RequestStatus,
                                      )
                                    }
                                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-[#10243d]"
                                  >
                                    {REQUEST_STATUSES.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="font-bold text-[#16845f]">{r.status}</span>
                                )}
                              </td>
                              <td className="p-3 tabular-nums text-slate-500">{r.date}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* OUR PROJECTS */}
              {page === 'projects' && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">
                      Repair · Reuse · Relight
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Amafoto y’amatara yasanywe, yongeye gukoreshwa n’imishinga mishya.
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="rounded-xl border border-slate-200 bg-white p-6">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        Ongeraho amafoto y’umushinga (Admin)
                      </h3>
                      <form onSubmit={handleProjectUpload} className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold">Izina ry’umushinga</label>
                          <input
                            required
                            value={projectTitle}
                            onChange={(e) => setProjectTitle(e.target.value)}
                            placeholder="Urugero: Gusana LED E27"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold">Hitamo amafoto</label>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            required
                            onChange={(e) => setProjectFiles(Array.from(e.target.files || []))}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                          <label className="block text-xs font-bold">Ibisobanuro</label>
                          <textarea
                            rows={2}
                            value={projectDesc}
                            onChange={(e) => setProjectDesc(e.target.value)}
                            placeholder="Sobanura icyo mwakoze..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="submit"
                            className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-2.5 text-sm font-extrabold text-white"
                          >
                            Bika amafoto ku rubuga
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {data.projects.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                      Nta mafoto arashyirwaho.
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {data.projects.map((p) => (
                        <article
                          key={p.id}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                        >
                          <img
                            src={p.image}
                            alt={p.title}
                            className="h-44 w-full object-cover"
                          />
                          <div className="space-y-2 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <strong className="text-sm text-[#10243d]">{p.title}</strong>
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                {p.created}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              {p.description || 'Repair · Reuse · Relight'}
                            </p>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    message: `Siba ifoto ya "${p.title}"?`,
                                    onConfirm: async () => {
                                      await api.deleteProject(p.id);
                                      await refreshWorkspace(true);
                                      notify('ok', 'Ifoto yasibwe.');
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Siba ifoto
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* NOTIFICATIONS & PRIVATE MESSAGES */}
              {page === 'notifications' && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">
                      Ubutumwa &amp; Notifications
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                      {isAdmin
                        ? 'Ubutumwa bwoherejwe n’abakiriya cyangwa abasuye website kuri telefone cyangwa mudasobwa zindi.'
                        : 'Ubutumwa bwihariye hagati yawe na Thierry. Abandi bakiriya ntibububona.'}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="rounded-xl border border-slate-200 bg-white p-6">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        Menyesha abakiriya bose
                      </h3>
                      <form onSubmit={handleSendBroadcast} className="mt-3 space-y-3">
                        <textarea
                          rows={2}
                          required
                          value={broadcastText}
                          onChange={(e) => setBroadcastText(e.target.value)}
                          placeholder="Andika itangazo cyangwa amakuru mashya..."
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-2.5 text-xs font-extrabold text-white"
                        >
                          Ohereza itangazo
                        </button>
                      </form>
                    </div>
                  )}

                  <div className={`grid gap-5 ${isAdmin ? 'lg:grid-cols-[280px_1fr]' : ''}`}>
                    {isAdmin && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <h3 className="mb-3 text-sm font-extrabold text-[#10243d]">
                          Abakwandikiye ({threads.length})
                        </h3>
                        {threads.length === 0 ? (
                          <p className="py-6 text-center text-xs text-slate-500">
                            Nta butumwa buragera hano.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {threads.map((th) => {
                              const selected = th.phone === activeThreadPhone;
                              return (
                                <button
                                  key={th.phone}
                                  type="button"
                                  onClick={() => void selectThread(th.phone)}
                                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                                    selected
                                      ? 'border-[#1677c8] bg-[#eef5ff]'
                                      : 'border-slate-100 bg-slate-50/70 hover:bg-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-xs font-extrabold text-[#10243d]">
                                      {th.name}
                                    </span>
                                    {th.unread > 0 && (
                                      <span className="rounded bg-[#f2b84b] px-1.5 py-0.5 text-[10px] font-extrabold text-[#10243d] tabular-nums">
                                        {th.unread}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                                    {th.phone}
                                  </p>
                                  {th.lastText && (
                                    <p className="mt-1 truncate text-[11px] text-slate-600">
                                      {th.lastText}
                                    </p>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h3 className="text-sm font-extrabold text-[#10243d]">
                          {isAdmin
                            ? threads.find((tItem) => tItem.phone === activeThreadPhone)?.name ||
                              'Hitamo uwo muganira'
                            : 'Ikiganiro cyawe na Thierry'}
                        </h3>
                        {isAdmin && activeThreadPhone && (
                          <div className="flex items-center gap-3 text-xs font-bold">
                            <a
                              href={`tel:${activeThreadPhone}`}
                              className="text-[#1677c8] hover:underline tabular-nums"
                            >
                              {activeThreadPhone}
                            </a>
                            <a
                              href={`https://wa.me/${activeThreadPhone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#16845f] hover:underline"
                            >
                              WhatsApp
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="my-4 max-h-80 space-y-2.5 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                        {activeMessages.length === 0 ? (
                          <p className="py-6 text-center text-xs text-slate-500">
                            Nta butumwa burimo. Tangira ikiganiro hano.
                          </p>
                        ) : (
                          activeMessages.map((m) => {
                            const mine =
                              (isAdmin && m.from === 'Admin') || (!isAdmin && m.from !== 'Admin');
                            return (
                              <div
                                key={m.id}
                                className={`max-w-[85%] rounded-xl border px-3.5 py-2.5 text-sm ${
                                  mine
                                    ? 'ml-auto border-[#c9e3fa] bg-[#e8f4ff]'
                                    : 'border-slate-200 bg-white'
                                }`}
                              >
                                <div className="mb-1 text-[10px] font-semibold text-slate-500">
                                  {m.fromName} · <span className="tabular-nums">{m.date}</span>
                                </div>
                                <p className="whitespace-pre-wrap text-slate-800">{m.text}</p>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {(!isAdmin || Boolean(activeThreadPhone)) && (
                        <form onSubmit={handleSendMessage} className="space-y-3">
                          <textarea
                            rows={2}
                            required
                            value={chatText}
                            onChange={(e) => setChatText(e.target.value)}
                            placeholder="Andika ubutumwa bwawe..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-2.5 text-xs font-extrabold text-white"
                          >
                            Ohereza ubutumwa
                          </button>
                        </form>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="mb-3 text-sm font-extrabold text-[#10243d]">Amatangazo</h3>
                    {data.broadcasts.length === 0 ? (
                      <p className="text-xs text-slate-500">Nta tangazo rishya.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.broadcasts.map((b) => (
                          <div
                            key={b.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-sm"
                          >
                            <div className="mb-1 text-[10px] font-semibold text-slate-500">
                              {b.from} · <span className="tabular-nums">{b.date}</span>
                            </div>
                            <p className="text-slate-800">{b.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* FINANCE (Admin) */}
              {page === 'finance' && isAdmin && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">Financial Management</h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Gucunga fagitire n&apos;amafaranga y&apos;akazi (Admin).
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <span className="text-xs text-slate-500">Total invoiced amount</span>
                      <strong className="mt-1 block text-2xl font-extrabold text-[#10243d] tabular-nums">
                        {totalInvoiceRevenue.toLocaleString()} RWF
                      </strong>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <span className="text-xs text-slate-500">Invoices issued</span>
                      <strong className="mt-1 block text-2xl font-extrabold text-[#10243d] tabular-nums">
                        {data.invoices.length}
                      </strong>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="mb-3 text-sm font-extrabold text-[#10243d]">Invoices</h3>
                    {data.invoices.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Nta fagitire irakorwa. Kora fagitire muri Business Growth Tools.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {data.invoices.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-xs"
                          >
                            <div>
                              <strong className="font-mono">{inv.number}</strong> · {inv.customer} (
                              {inv.phone}) — {inv.description}
                            </div>
                            <div className="flex items-center gap-3">
                              <strong className="tabular-nums text-[#10243d]">
                                {Number(inv.amount).toLocaleString()} RWF
                              </strong>
                              <button
                                type="button"
                                onClick={() => setPrintInvoice(inv)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-bold text-[#10243d] hover:bg-slate-50"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Print
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* LIGHTING ACADEMY */}
              {page === 'academy' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h1 className="text-xl font-extrabold text-[#10243d]">Lighting Academy</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Inyigisho n&apos;inama ku matara ya LED.
                  </p>
                  <h3 className="mt-5 text-sm font-extrabold text-[#10243d]">
                    Kwita ku matara ya LED
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
                    <li>Irinde gukoresha itara rifite ibice byangiritse.</li>
                    <li>Hitamo socket ihuye n&apos;ubwoko bw&apos;itara, nka E27 cyangwa B22.</li>
                    <li>Iyo itara rihagaze gukora, ribanze risuzumwe mbere yo kurijugunya.</li>
                  </ul>
                </div>
              )}

              {/* CUSTOMER REVIEWS */}
              {page === 'reviews' && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h1 className="text-xl font-extrabold text-[#10243d]">Customer Reviews</h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Siga igitekerezo ku serivisi wahawe.
                    </p>
                    <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold">Igitekerezo cyawe</label>
                        <textarea
                          required
                          rows={3}
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          placeholder="Andika uko serivisi yakugendekeye..."
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold">Amanota (1–5)</label>
                        <select
                          value={reviewStars}
                          onChange={(e) => setReviewStars(Number(e.target.value))}
                          className="w-full max-w-xs rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                        >
                          <option value={5}>5 - Excellent</option>
                          <option value={4}>4 - Very good</option>
                          <option value={3}>3 - Good</option>
                          <option value={2}>2 - Fair</option>
                          <option value={1}>1 - Poor</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-2.5 text-xs font-extrabold text-white"
                      >
                        Ohereza igitekerezo
                      </button>
                    </form>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h3 className="mb-3 text-sm font-extrabold text-[#10243d]">
                      Ibitekerezo by&apos;abakiriya
                    </h3>
                    {data.reviews.length === 0 ? (
                      <p className="text-xs text-slate-500">Nta gitekerezo kiratangwa.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.reviews.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-sm"
                          >
                            <div className="flex items-center justify-between">
                              <strong className="text-[#10243d]">{r.name}</strong>
                              <span className="text-xs font-bold text-[#b47a12] tabular-nums">
                                {r.stars} / 5
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700">{r.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* BUSINESS GROWTH TOOLS (Admin) */}
              {page === 'business-tools' && isAdmin && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">
                      Business Growth Tools
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Ibikoresho 10 by&apos;ingenzi bya RELIGHT RWANDA.
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Live Repair Tracking */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        1. Live Repair Tracking
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Admin ahindura status y&apos;ubusabe; umukiriya akayibona.
                      </p>
                      <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                        {data.requests.length === 0 ? (
                          <p className="text-xs text-slate-400">Nta busabe burimo.</p>
                        ) : (
                          data.requests.map((r) => (
                            <div
                              key={r.id}
                              className="rounded-lg border border-slate-100 p-2.5 text-xs"
                            >
                              <div className="font-bold text-[#10243d]">
                                {r.owner} · #{r.id}
                              </div>
                              <select
                                value={r.status}
                                onChange={(e) =>
                                  void handleStatusChange(r.id, e.target.value as RequestStatus)
                                }
                                className="mt-1.5 w-full rounded border border-slate-200 p-1.5 text-xs"
                              >
                                {REQUEST_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))
                        )}
                      </div>
                    </section>

                    {/* 2. Invoices */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        2. Invoices &amp; Payments
                      </h3>
                      <form onSubmit={handleCreateInvoice} className="mt-3 space-y-2">
                        <input
                          required
                          value={invCustomer}
                          onChange={(e) => setInvCustomer(e.target.value)}
                          placeholder="Izina ry'umukiriya"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          required
                          value={invPhone}
                          onChange={(e) => setInvPhone(e.target.value)}
                          placeholder="Telefone"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          required
                          value={invDesc}
                          onChange={(e) => setInvDesc(e.target.value)}
                          placeholder="Serivisi / igicuruzwa"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          required
                          value={invAmount}
                          onChange={(e) => setInvAmount(e.target.value)}
                          placeholder="Amafaranga (RWF)"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-[#10243d] py-2 text-xs font-extrabold text-white"
                        >
                          Kora fagitire
                        </button>
                      </form>
                      <div className="mt-3 max-h-44 space-y-2 overflow-y-auto">
                        {data.invoices.map((i) => (
                          <div
                            key={i.id}
                            className="rounded border border-slate-100 p-2 text-xs"
                          >
                            <div className="font-bold">
                              <span className="font-mono">{i.number}</span> · {i.customer}
                            </div>
                            <div className="text-slate-600 tabular-nums">
                              {i.description} — {Number(i.amount).toLocaleString()} RWF
                            </div>
                            <button
                              type="button"
                              onClick={() => setPrintInvoice(i)}
                              className="mt-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-bold"
                            >
                              Print
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* 3. WhatsApp Integration */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        3. WhatsApp Integration
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Bika nimero ya WhatsApp ya business (urugero: 2507XXXXXXXX).
                      </p>
                      <input
                        value={waNumber}
                        onChange={(e) => setWaNumber(e.target.value)}
                        placeholder="2507XXXXXXXX"
                        className="mt-3 w-full rounded border border-slate-200 p-2 text-xs tabular-nums"
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleSaveWhatsApp}
                          className="rounded-lg bg-[#10243d] px-3 py-2 text-xs font-extrabold text-white"
                        >
                          Bika nimero
                        </button>
                        {waNumber.replace(/\D/g, '') && (
                          <a
                            href={`https://wa.me/${waNumber.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-[#10243d]"
                          >
                            Fungura WhatsApp
                          </a>
                        )}
                      </div>
                    </section>

                    {/* 4. Business Analytics */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        4. Business Analytics
                      </h3>
                      <div className="mt-3 space-y-2">
                        <div>
                          <div className="text-2xl font-extrabold text-[#10243d] tabular-nums">
                            {data.requests.length}
                          </div>
                          <div className="text-xs text-slate-500">Repair requests</div>
                        </div>
                        <div>
                          <div className="text-2xl font-extrabold text-[#10243d] tabular-nums">
                            {
                              data.requests.filter((x) =>
                                ['Completed', 'Delivered'].includes(x.status),
                              ).length
                            }
                          </div>
                          <div className="text-xs text-slate-500">Completed / Delivered</div>
                        </div>
                        <div>
                          <div className="text-2xl font-extrabold text-[#10243d] tabular-nums">
                            {totalInvoiceRevenue.toLocaleString()} RWF
                          </div>
                          <div className="text-xs text-slate-500">Invoice total</div>
                        </div>
                      </div>
                    </section>

                    {/* 5. LED Products Shop */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        5. LED Products Shop
                      </h3>
                      <form onSubmit={handleAddProduct} className="mt-3 space-y-2">
                        <input
                          required
                          value={productName}
                          onChange={(e) => setProductName(e.target.value)}
                          placeholder="Izina ry'igicuruzwa"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          required
                          value={productPrice}
                          onChange={(e) => setProductPrice(e.target.value)}
                          placeholder="Igiciro (RWF)"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          required
                          value={productStock}
                          onChange={(e) => setProductStock(e.target.value)}
                          placeholder="Stock"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-[#10243d] py-2 text-xs font-extrabold text-white"
                        >
                          Ongeraho igicuruzwa
                        </button>
                      </form>
                      <div className="mt-3 space-y-1.5">
                        {data.products.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded border border-slate-100 p-2 text-xs"
                          >
                            <div>
                              <strong>{p.name}</strong>
                              <div className="text-slate-500 tabular-nums">
                                {Number(p.price).toLocaleString()} RWF · Stock {p.stock}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  message: `Siba igicuruzwa "${p.name}"?`,
                                  onConfirm: async () => {
                                    await api.deleteProduct(p.id);
                                    await refreshWorkspace(true);
                                  },
                                })
                              }
                              className="rounded bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700"
                            >
                              Siba
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* 6. Technician Management */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        6. Technician Management
                      </h3>
                      <form onSubmit={handleAddTechnician} className="mt-3 space-y-2">
                        <input
                          required
                          value={techName}
                          onChange={(e) => setTechName(e.target.value)}
                          placeholder="Amazina ya technician"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          required
                          value={techPhone}
                          onChange={(e) => setTechPhone(e.target.value)}
                          placeholder="Telefone"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <input
                          required
                          value={techSkill}
                          onChange={(e) => setTechSkill(e.target.value)}
                          placeholder="Ubuhanga / inshingano"
                          className="w-full rounded border border-slate-200 p-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-[#10243d] py-2 text-xs font-extrabold text-white"
                        >
                          Ongeraho technician
                        </button>
                      </form>
                      <div className="mt-3 space-y-1.5">
                        {data.technicians.map((tech) => (
                          <div
                            key={tech.id}
                            className="flex items-center justify-between rounded border border-slate-100 p-2 text-xs"
                          >
                            <div>
                              <strong>{tech.name}</strong>
                              <div className="text-slate-500">
                                {tech.skill} · {tech.phone}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  message: `Siba technician "${tech.name}"?`,
                                  onConfirm: async () => {
                                    await api.deleteTechnician(tech.id);
                                    await refreshWorkspace(true);
                                  },
                                })
                              }
                              className="rounded bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700"
                            >
                              Siba
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* 7. Customer Ratings */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        7. Customer Ratings
                      </h3>
                      <p className="mt-2 text-sm font-bold text-[#10243d] tabular-nums">
                        {averageRating
                          ? `Average: ${averageRating} / 5 (${data.reviews.length})`
                          : 'Nta manota aratangwa.'}
                      </p>
                    </section>

                    {/* 8. Automatic Notifications */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        8. Automatic Notifications
                      </h3>
                      <p className="mt-2 text-xs text-slate-600">
                        Guhindura status byongeramo itangazo muri Notifications kandi bihita
                        bigaragara kuri konti y&apos;umukiriya.
                      </p>
                    </section>

                    {/* 9. Lighting Learning Center */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        9. Lighting Learning Center
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                        <li>Hitamo bulb na socket bihuye (E27/B22).</li>
                        <li>Zimya umuriro mbere yo gusuzuma fixture.</li>
                        <li>Ibikoresho by&apos;amashanyarazi bisuzumwe n&apos;umutekinisiye.</li>
                      </ul>
                    </section>

                    {/* 10. Admin Control Center */}
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-extrabold text-[#10243d]">
                        10. Admin Control Center
                      </h3>
                      <p className="mt-2 text-xs text-slate-600">
                        Gucunga ubusabe, fagitire, ibicuruzwa, abatekinisiye n&apos;imibare.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void refreshWorkspace()}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"
                        >
                          Refresh
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"
                        >
                          Print
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {/* REGISTERED ACCOUNTS (Admin) */}
              {page === 'customers' && isAdmin && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">Registered Accounts</h1>
                    <p className="mt-1 text-xs text-slate-500">
                      Abakiriya n&apos;abafatanyabikorwa biyandikishije.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[650px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="p-3">Amazina</th>
                          <th className="p-3">Telefone</th>
                          <th className="p-3">Aho atuye</th>
                          <th className="p-3">Account type</th>
                          <th className="p-3">Amatara</th>
                          <th className="p-3">Igikorwa cya Admin</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.accounts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-8 text-center text-slate-500">
                              Nta konti iriyandikisha.
                            </td>
                          </tr>
                        ) : (
                          data.accounts.map((a) => (
                            <tr key={a.id} className="border-b border-slate-100">
                              <td className="p-3 font-bold text-[#10243d]">{a.name}</td>
                              <td className="p-3 tabular-nums">{a.phone}</td>
                              <td className="p-3">{a.address}</td>
                              <td className="p-3">{a.role}</td>
                              <td className="p-3">
                                {a.bulbs || '—'} {a.bulbType || ''}
                              </td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      message: `Urashaka gusiba konti ya ${a.name} (${a.phone})?`,
                                      onConfirm: async () => {
                                        await api.deleteAccount(a.id);
                                        await refreshWorkspace(true);
                                        notify('ok', `Konti ya ${a.name} yasibwe.`);
                                      },
                                    })
                                  }
                                  className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                                >
                                  Siba konti
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* WEBSITE SETTINGS (Admin) */}
              {page === 'settings' && isAdmin && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl font-extrabold text-[#10243d]">Website Settings</h1>
                    <p className="mt-1 text-xs text-slate-500">Amakuru ya nyiri website.</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h3 className="text-sm font-extrabold text-[#10243d]">Admin profile photo</h3>
                    <div className="mt-4 space-y-4">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 2 * 1024 * 1024) {
                            notify('err', 'Ifoto igomba kuba munsi ya 2MB.');
                            return;
                          }
                          setPendingAdminPhoto(await readImageAsDataUrl(file));
                        }}
                        className="w-full max-w-md rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                      />
                      {(pendingAdminPhoto || data.adminProfilePhoto) && (
                        <img
                          src={pendingAdminPhoto || data.adminProfilePhoto}
                          alt="Admin preview"
                          className="h-28 w-28 rounded-full object-cover"
                        />
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleSaveAdminPhoto}
                          className="rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-2.5 text-xs font-extrabold text-white"
                        >
                          Bika ifoto kuri konti
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveAdminPhoto}
                          className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#10243d]"
                        >
                          Kuraho ifoto
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                    <h3 className="mb-3 text-sm font-extrabold text-[#10243d]">
                      Website creator &amp; owner
                    </h3>
                    <p className="font-bold text-[#10243d]">KWIBUKA Thierry</p>
                    <p>MUHANGA District, NYAMABUYE Sector</p>
                    <p>
                      Telephone:{' '}
                      <a href="tel:0736303601" className="font-semibold text-[#1677c8]">
                        0736303601
                      </a>
                    </p>
                    <p>
                      Email:{' '}
                      <a
                        href="mailto:nthierry371@gmail.com"
                        className="font-semibold text-[#1677c8]"
                      >
                        nthierry371@gmail.com
                      </a>
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmState && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <p className="text-sm font-semibold text-[#10243d]">{confirmState.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Oya
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmState.onConfirm;
                  setConfirmState(null);
                  await action();
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-700"
              >
                Yego, siba
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {printInvoice && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="space-y-2 border-b border-slate-200 pb-4">
              <h2 className="text-xl font-extrabold text-[#10243d]">RELIGHT RWANDA</h2>
              <p className="font-mono text-sm font-bold text-slate-700">
                INVOICE {printInvoice.number}
              </p>
              <p className="text-xs text-slate-500">
                {printInvoice.customer} · {printInvoice.phone} · {printInvoice.date}
              </p>
            </div>
            <div className="py-4">
              <p className="text-sm text-slate-700">{printInvoice.description}</p>
              <p className="mt-3 text-2xl font-extrabold text-[#10243d] tabular-nums">
                {Number(printInvoice.amount).toLocaleString()} RWF
              </p>
            </div>
            <div className="no-print flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPrintInvoice(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#10243d] px-4 py-2 text-xs font-extrabold text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-2">
            <img
              src={previewPhoto}
              alt="Bulb attachment"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
