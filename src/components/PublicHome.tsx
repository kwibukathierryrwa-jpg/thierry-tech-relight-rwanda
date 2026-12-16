import React, {useState} from 'react';
import {MessageSquare, Phone, Mail, MapPin, CheckCircle2, Wrench} from 'lucide-react';
import type {
  PublicBootstrapData,
  SessionUser,
  SiteLanguage,
} from '../types.ts';
import {getText} from '../i18n.ts';
import {api, setAuthToken} from '../lib/api.ts';

interface PublicHomeProps {
  lang: SiteLanguage;
  onChangeLang: (lang: SiteLanguage) => void;
  publicData: PublicBootstrapData;
  onOpenLogin: () => void;
  onAuthenticated: (user: SessionUser) => void;
  onRefreshPublic: () => Promise<void>;
}

export function PublicHome({
  lang,
  onChangeLang,
  publicData,
  onOpenLogin,
  onAuthenticated,
  onRefreshPublic,
}: PublicHomeProps) {
  const t = (key: Parameters<typeof getText>[1]) => getText(lang, key);

  // Direct message form state (works for any visitor on any phone/computer)
  const [msgName, setMsgName] = useState('');
  const [msgPhone, setMsgPhone] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgSending, setMsgSending] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(
    null,
  );

  // Repair question & customer registration
  const [repairChoice, setRepairChoice] = useState<'none' | 'yes' | 'no'>('none');
  const [regName, setRegName] = useState('');
  const [regDistrict, setRegDistrict] = useState('Muhanga');
  const [regSector, setRegSector] = useState('Nyamabuye');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regError, setRegError] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Admin login / first-run setup (matches toggleHomeAdminLogin + auto-open on initial setup)
  const [showAdminLogin, setShowAdminLogin] = useState<boolean>(publicData.needsAdminSetup);
  const [adminUser, setAdminUser] = useState(publicData.needsAdminSetup ? 'Thierry' : '');
  const [adminPass, setAdminPass] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  const waHref = `https://wa.me/${(publicData.waBusinessNumber || '250736303601').replace(/\D/g, '')}`;

  function handleToggleAdminLogin() {
    const next = !showAdminLogin;
    setShowAdminLogin(next);
    if (next) {
      window.setTimeout(() => {
        document.getElementById('homeAdminLogin')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 40);
    }
  }

  async function handleDirectContact(e: React.FormEvent) {
    e.preventDefault();
    setMsgFeedback(null);
    setMsgSending(true);
    try {
      await api.sendPublicContact({
        name: msgName.trim(),
        phone: msgPhone.trim(),
        text: msgText.trim(),
      });
      setMsgName('');
      setMsgPhone('');
      setMsgText('');
      setMsgFeedback({type: 'ok', text: t('directMessageSent')});
    } catch (err) {
      setMsgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send message',
      });
    } finally {
      setMsgSending(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError('');
    if (regPass !== regConfirm) {
      setRegError(
        lang === 'en'
          ? 'Passwords do not match.'
          : lang === 'fr'
            ? 'Les mots de passe ne correspondent pas.'
            : 'Amagambo y’ibanga ntabwo ahura.',
      );
      return;
    }
    setRegSubmitting(true);
    try {
      const res = await api.register({
        name: regName.trim(),
        district: regDistrict.trim(),
        sector: regSector.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        password: regPass,
        role: 'Customer',
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setRegSubmitting(false);
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdminError('');
    setAdminLoading(true);
    try {
      const res = publicData.needsAdminSetup
        ? await api.adminSetup({username: adminUser.trim(), password: adminPass})
        : await api.adminLogin({username: adminUser.trim(), password: adminPass});
      setAuthToken(res.token);
      await onRefreshPublic();
      onAuthenticated(res.user);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Admin login failed');
    } finally {
      setAdminLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f6fb] text-[#172536]">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            className="shrink-0 whitespace-nowrap text-lg font-extrabold tracking-tight text-[#10243d]"
          >
            RELIGHT <span className="text-[#d59a2b]">RWANDA</span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a
              href="#direct-contact"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#10243d] hover:underline"
            >
              {t('navContact')}
            </a>
            <a
              href="#completedWork"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#10243d] hover:underline"
            >
              {t('navWork')}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAdminLogin}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#10243d] transition-colors hover:bg-slate-50"
            >
              {t('navAdmin')}
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="shrink-0 whitespace-nowrap rounded-lg bg-[#10243d] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#19385d]"
            >
              {t('loginBtn')}
            </button>
            <a
              href="#serviceQuestion"
              className="hidden shrink-0 whitespace-nowrap rounded-lg bg-[#f2b84b] px-3.5 py-2 text-xs font-extrabold text-[#10243d] transition-colors hover:bg-[#e5a835] sm:inline-flex"
            >
              {t('getStarted')}
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Language selector bar */}
        <div className="flex justify-end">
          <label htmlFor="siteLanguage" className="sr-only">
            Language
          </label>
          <select
            id="siteLanguage"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#10243d] shadow-xs outline-none focus:border-[#1677c8]"
          >
            <option value="rw">Kinyarwanda (RW)</option>
            <option value="en">English (EN)</option>
            <option value="fr">Français (FR)</option>
          </select>
        </div>

        {/* Hero Section (matches updated therry_kwibuka_a02927c1.html) */}
        <section className="rounded-2xl bg-gradient-to-br from-[#10243d] via-[#126b9f] to-[#7150bb] p-6 text-white shadow-lg sm:p-10">
          <div className="max-w-2xl space-y-5">
            <img
              src="/images/thierry-logo.webp"
              alt="THIERRY TECH Repair Reuse Illuminate logo"
              className="h-auto max-h-52 w-full max-w-sm rounded-2xl object-contain"
            />
            <h1
              className="font-extrabold tracking-tight text-white"
              style={{fontSize: 'clamp(2rem, 4vw, 3.1rem)', lineHeight: 1.08, textWrap: 'balance'}}
            >
              {t('heroTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-slate-100 sm:text-base">{t('heroDesc')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#serviceQuestion"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#f2b84b] px-5 py-3 text-sm font-extrabold text-[#10243d] transition-transform hover:-translate-y-0.5"
              >
                {t('requestRepair')}
              </a>
              <a
                href="#completedWork"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/20"
              >
                {t('viewCompleted')}
              </a>
              <a
                href="#direct-contact"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/20"
              >
                <MessageSquare className="h-4 w-4" />
                {t('directMessageTitle')}
              </a>
            </div>
          </div>
        </section>

        {/* Dedicated Owner Contact Card (matches .owner-public-card) */}
        <section
          id="ownerContact"
          className="flex flex-col items-start gap-5 rounded-2xl border border-[#dce8f5] bg-gradient-to-r from-white to-[#eef5ff] p-6 shadow-xs sm:flex-row sm:items-center"
        >
          <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#1769a5] to-[#7254c7] text-3xl font-black text-white">
            {publicData.adminProfilePhoto ? (
              <img
                src={publicData.adminProfilePhoto}
                alt="Ifoto ya KWIBUKA Thierry"
                className="h-full w-full object-cover"
              />
            ) : (
              'KT'
            )}
          </div>
          <div className="flex-1 space-y-1.5">
            <h2 className="text-xl font-extrabold text-[#10243d]">{t('contactOwner')}</h2>
            <p className="text-sm font-bold text-slate-800">KWIBUKA Thierry</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-[#1769a5]" />
                <a href="tel:0736303601" className="font-bold text-[#1769a5] hover:underline tabular-nums">
                  0736303601
                </a>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-[#1769a5]" />
                <a
                  href="mailto:nthierry371@gmail.com"
                  className="font-bold text-[#1769a5] hover:underline"
                >
                  nthierry371@gmail.com
                </a>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#1769a5]" />
                <span>MUHANGA District, NYAMABUYE Sector</span>
              </span>
            </div>
            <div className="pt-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-lg bg-[#16845f] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#126b4d]"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </section>

        {/* Direct Message to Thierry (Cross-Device Cloud Inbox) */}
        <section
          id="direct-contact"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-extrabold text-[#10243d]">{t('directMessageTitle')}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{t('directMessageDesc')}</p>

            {msgFeedback && (
              <div
                className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
                  msgFeedback.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {msgFeedback.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{msgFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleDirectContact} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="directName" className="block text-xs font-bold text-slate-700">
                  {t('yourName')}
                </label>
                <input
                  id="directName"
                  required
                  value={msgName}
                  onChange={(e) => setMsgName(e.target.value)}
                  placeholder={t('yourName')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="directPhone" className="block text-xs font-bold text-slate-700">
                  {t('yourPhone')}
                </label>
                <input
                  id="directPhone"
                  type="tel"
                  required
                  value={msgPhone}
                  onChange={(e) => setMsgPhone(e.target.value)}
                  placeholder="07XXXXXXXX"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#1677c8] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="directText" className="block text-xs font-bold text-slate-700">
                  {t('yourMessage')}
                </label>
                <textarea
                  id="directText"
                  required
                  rows={3}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={t('yourMessage')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={msgSending}
                  className="inline-flex items-center justify-center rounded-lg bg-[#f2b84b] px-6 py-3 text-sm font-extrabold text-[#10243d] transition-colors hover:bg-[#e5a835] disabled:opacity-60"
                >
                  {msgSending ? '...' : t('sendDirectMessage')}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Service Question + Registration */}
        <section
          id="serviceQuestion"
          className="rounded-2xl border-2 border-[#edc45f] bg-gradient-to-br from-white to-[#f2f7ff] p-6 text-center"
        >
          <h2 className="text-xl font-extrabold text-[#10243d]">{t('repairQuestionTitle')}</h2>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setRepairChoice('yes')}
              className="min-w-[110px] rounded-lg bg-[#f2b84b] px-5 py-2.5 text-sm font-extrabold text-[#10243d] hover:bg-[#e5a835]"
            >
              {t('yes')}
            </button>
            <button
              type="button"
              onClick={() => setRepairChoice('no')}
              className="min-w-[110px] rounded-lg bg-[#10243d] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#19385d]"
            >
              {t('no')}
            </button>
          </div>
          {repairChoice === 'no' && (
            <p className="mt-4 text-sm text-slate-600">{t('noThanksMsg')}</p>
          )}
        </section>

        {repairChoice === 'yes' && (
          <section
            id="publicRegister"
            className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <h2 className="text-xl font-extrabold text-[#10243d]">{t('registerTitle')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('registerDesc')}</p>

            <form onSubmit={handleRegister} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700">{t('yourName')}</label>
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder={t('yourName')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">{t('district')}</label>
                <input
                  required
                  value={regDistrict}
                  onChange={(e) => setRegDistrict(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">{t('sector')}</label>
                <input
                  required
                  value={regSector}
                  onChange={(e) => setRegSector(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700">{t('yourPhone')}</label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="07XXXXXXXX"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700">
                  {t('emailOptional')}
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('createPassword')}
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('confirmPassword')}
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={regConfirm}
                  onChange={(e) => setRegConfirm(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              {regError && (
                <p className="text-xs font-semibold text-red-700 sm:col-span-2">{regError}</p>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={regSubmitting}
                  className="w-full rounded-lg bg-[#f2b84b] px-5 py-3 text-sm font-extrabold text-[#10243d] hover:bg-[#e5a835] disabled:opacity-60"
                >
                  {regSubmitting ? '...' : t('registerContinue')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Admin Login / First-Run Setup Section (toggleable from header Admin Login, open on initial setup) */}
        {(showAdminLogin || publicData.needsAdminSetup) && (
          <section
            id="homeAdminLogin"
            className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <h2 className="text-xl font-extrabold text-[#10243d]">
              {publicData.needsAdminSetup ? t('adminSetupTitle') : t('adminHomeTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {publicData.needsAdminSetup ? t('adminSetupDesc') : t('adminHomeDesc')}
            </p>

            <form onSubmit={handleAdminSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('adminUsername')}
                </label>
                <input
                  required
                  value={adminUser}
                  onChange={(e) => setAdminUser(e.target.value)}
                  placeholder="Username"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('adminPassword')}
                </label>
                <input
                  type="password"
                  minLength={publicData.needsAdminSetup ? 6 : 1}
                  required
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
                />
              </div>

              {adminError && (
                <p className="text-xs font-semibold text-red-700 sm:col-span-2">{adminError}</p>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={adminLoading}
                  className="rounded-lg bg-[#f2b84b] px-6 py-3 text-sm font-extrabold text-[#10243d] transition-colors hover:bg-[#e5a835] disabled:opacity-60"
                >
                  {adminLoading
                    ? '...'
                    : publicData.needsAdminSetup
                      ? t('adminClaimBtn')
                      : t('adminSignIn')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Completed Repair Work Gallery */}
        <section id="completedWork" className="space-y-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[#10243d]">{t('completedWorkTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('completedWorkDesc')}</p>
          </div>

          {publicData.projects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {t('noProjectsYet')}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicData.projects.map((p) => (
                <article
                  key={p.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex h-44 items-center justify-center bg-slate-100">
                    <img
                      src={p.image}
                      alt={p.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[#10243d]">{p.title}</h3>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16845f]">
                        <Wrench className="h-3.5 w-3.5" />
                        {t('completed')}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {p.description || 'LED repair completed by RELIGHT RWANDA'}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-600">
          <strong className="text-[#10243d]">RELIGHT RWANDA</strong> · KWIBUKA Thierry ·{' '}
          <span className="tabular-nums">0736303601</span> · nthierry371@gmail.com · MUHANGA,
          NYAMABUYE
        </footer>
      </main>
    </div>
  );
}
