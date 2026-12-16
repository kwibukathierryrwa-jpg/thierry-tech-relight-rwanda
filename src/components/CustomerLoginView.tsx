import React, {useState} from 'react';
import {Lightbulb} from 'lucide-react';
import type {SessionUser, SiteLanguage} from '../types.ts';
import {getText} from '../i18n.ts';
import {api, setAuthToken} from '../lib/api.ts';

interface CustomerLoginViewProps {
  lang: SiteLanguage;
  onChangeLang: (lang: SiteLanguage) => void;
  onBackHome: () => void;
  onAuthenticated: (user: SessionUser) => void;
}

export function CustomerLoginView({
  lang,
  onChangeLang,
  onBackHome,
  onAuthenticated,
}: CustomerLoginViewProps) {
  const t = (key: Parameters<typeof getText>[1]) => getText(lang, key);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login({phone: phone.trim(), password});
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-[#102238] md:grid-cols-2">
      <section className="hidden flex-col justify-center bg-gradient-to-br from-[#102238] to-[#214b66] p-10 text-white md:flex">
        <div className="flex items-center gap-3 text-xl font-extrabold">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f2b84b] text-[#102238]">
            <Lightbulb className="h-6 w-6" />
          </span>
          <span>
            RELIGHT <span className="text-[#f2b84b]">RWANDA</span>
          </span>
        </div>

        <h1 className="mt-6 text-5xl font-extrabold leading-tight">
          RELIGHT <span className="text-[#f2b84b]">RWANDA</span>
        </h1>

        <div className="my-6 flex justify-center">
          <img
            src="/images/led-bulbs.jpg"
            alt="Amatara abiri ya LED: E27 na B22"
            className="h-72 w-auto rounded-2xl object-contain"
          />
        </div>

        <p className="max-w-md text-sm leading-relaxed text-slate-200">
          Gusana amatara ya LED, kwakira abafite amatara no guhuza abakiriya na serivisi zizewe.
          Ukoresheje konti yawe, ushobora gusaba gusanirwa no gukurikirana akazi kawe.
        </p>

        <div className="mt-6 flex flex-wrap gap-2 text-xs text-slate-200">
          <span className="rounded-full border border-white/25 px-3 py-1.5">LED bulb repair</span>
          <span className="rounded-full border border-white/25 px-3 py-1.5">E27 &amp; B22</span>
          <span className="rounded-full border border-white/25 px-3 py-1.5">Customers</span>
          <span className="rounded-full border border-white/25 px-3 py-1.5">Partners</span>
        </div>

        <p className="mt-8 text-xs text-slate-300">
          Website yakozwe na <strong>KWIBUKA Thierry</strong>
        </p>
      </section>

      <section className="relative grid place-items-center p-5">
        <div className="absolute top-4 right-4">
          <select
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#10243d]"
          >
            <option value="rw">Kinyarwanda</option>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </div>

        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-6 flex items-center gap-2.5 text-lg font-extrabold text-[#102238]">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f2b84b] text-[#102238]">
              <Lightbulb className="h-5 w-5" />
            </span>
            <span>
              RELIGHT <span className="text-[#b47a12]">RWANDA</span>
            </span>
          </div>

          <h2 className="text-2xl font-extrabold text-[#102238]">{t('loginTitle')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('loginDesc')}</p>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">{t('yourPhone')}</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07XXXXXXXX"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#1677c8]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1677c8]"
              />
            </div>

            {error && <p className="text-xs font-semibold text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-[#1677c8] to-[#7254c7] px-5 py-3 text-sm font-extrabold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {loading ? '...' : 'Login'}
            </button>
          </form>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={onBackHome}
              className="text-sm font-bold text-[#94640b] hover:underline"
            >
              {t('backHome')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
