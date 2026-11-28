import React, { useState } from 'react';
import { ArrowLeft, Check, History } from 'lucide-react';
import type { DayHistoryEntry, LanguageCode, ShopSettings } from '../shared/types.ts';

interface SettingsViewProps {
  settings: ShopSettings;
  history: DayHistoryEntry[];
  onSave: (next: ShopSettings) => void;
  onBack: () => void;
}

const LANGUAGE_OPTIONS: Array<{ value: LanguageCode; label: string }> = [
  { value: 'auto', label: 'Auto-detect (Hindi / Kannada / English)' },
  { value: 'hi-IN', label: 'Hindi / Hinglish (हिन्दी)' },
  { value: 'kn-IN', label: 'Kannada / Kanglish (ಕನ್ನಡ)' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'mr-IN', label: 'Marathi (मराठी)' },
  { value: 'ta-IN', label: 'Tamil (தமிழ்)' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  history,
  onSave,
  onBack,
}) => {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ownerPhone: form.ownerPhone.trim(),
      supplierName: form.supplierName.trim(),
      supplierPhone: form.supplierPhone.trim(),
      defaultLanguage: form.defaultLanguage,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 pb-28 sm:px-6 md:pb-10">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[56px] inline-flex items-center gap-2 rounded-[20px] bg-white px-5 py-3 text-base font-semibold text-[#1F2933] shadow-sm hover:bg-stone-50"
      >
        <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        <span>Back to Counter</span>
      </button>

      <form onSubmit={handleSubmit} className="mt-5 card-soft p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2933]">Shop &amp; Supplier Settings</h1>
          <p className="mt-1 text-base text-[#6B7280]">
            Saved on this phone. No extra setup needed.
          </p>
        </div>

        <div>
          <label htmlFor="owner-phone" className="block text-base font-semibold text-[#1F2933]">
            Owner WhatsApp Number
          </label>
          <input
            id="owner-phone"
            type="tel"
            inputMode="tel"
            placeholder="e.g. 9845012345"
            value={form.ownerPhone}
            onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
            className="mt-2 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="supplier-name" className="block text-base font-semibold text-[#1F2933]">
              Supplier Name
            </label>
            <input
              id="supplier-name"
              type="text"
              placeholder="e.g. Wholesaler / Distributor name"
              value={form.supplierName}
              onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              className="mt-2 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="supplier-phone" className="block text-base font-semibold text-[#1F2933]">
              Supplier WhatsApp Number
            </label>
            <input
              id="supplier-phone"
              type="tel"
              inputMode="tel"
              placeholder="e.g. 9845098765"
              value={form.supplierPhone}
              onChange={(e) => setForm({ ...form, supplierPhone: e.target.value })}
              className="mt-2 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="default-language" className="block text-base font-semibold text-[#1F2933]">
            Default Voice Language
          </label>
          <select
            id="default-language"
            value={form.defaultLanguage}
            onChange={(e) =>
              setForm({ ...form, defaultLanguage: e.target.value as LanguageCode })
            }
            className="mt-2 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg font-medium text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className={`flex min-h-[60px] w-full items-center justify-center gap-2 rounded-[22px] px-6 py-4 text-lg font-bold text-white shadow-md active:scale-[0.98] transition-all ${
            saved ? 'bg-[#2F9E44]' : 'bg-[#D9480F] hover:bg-[#B83B0A]'
          }`}
        >
          {saved ? (
            <>
              <Check className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              <span>Settings Saved</span>
            </>
          ) : (
            <span>Save Settings</span>
          )}
        </button>
      </form>

      {history.length > 0 && (
        <div className="mt-6 card-soft p-6">
          <div className="flex items-center gap-2 text-[#1F2933]">
            <History className="h-5 w-5 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-xl font-bold">Recent Order History</h2>
          </div>
          <div className="mt-4 space-y-3">
            {history.slice(0, 5).map((entry, idx) => (
              <div key={`${entry.date}-${entry.listName || idx}`} className="rounded-[20px] bg-[#FFF8EF] p-4">
                <div className="flex items-center justify-between text-sm font-bold text-[#1F2933]">
                  <span>
                    {entry.date}
                    {entry.listName ? ` · ${entry.listName}` : ''}
                  </span>
                  <span className="tabular-nums text-[#D9480F]">{entry.items.length} items</span>
                </div>
                <p className="mt-1 text-sm text-[#6B7280]">
                  {entry.items.map((i) => i.name).join(', ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
