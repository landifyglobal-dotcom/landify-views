'use client';

import {
  searchAdminAccountsAction,
  type AdminAccountOption,
} from '@/app/actions/admin-users.actions';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

function accountLabel(item: Pick<AdminAccountOption, 'fullname' | 'phone'>) {
  const name = item.fullname.trim();
  const phone = item.phone.trim();
  if (name && phone) return `${name} · ${phone}`;
  return name || phone || 'Không có tên';
}

export function AccountFilterCombobox({
  name = 'accountId',
  initialAccountId = '',
  initialAccount = null,
}: {
  name?: string;
  initialAccountId?: string;
  initialAccount?: AdminAccountOption | null;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(() =>
    initialAccount ? accountLabel(initialAccount) : '',
  );
  const [accountId, setAccountId] = useState(initialAccountId);
  const [options, setOptions] = useState<AdminAccountOption[]>(
    initialAccount ? [initialAccount] : [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = useCallback(async (keyword: string) => {
    setLoading(true);
    setError(null);
    const result = await searchAdminAccountsAction(keyword);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      setOptions([]);
      return;
    }
    setOptions(result.items);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      // Khi đang chọn sẵn, ô hiện label — search bằng chuỗi rỗng nếu query là label đã chọn
      const selectedLabel = initialAccount ? accountLabel(initialAccount) : '';
      const keyword =
        accountId && query === selectedLabel
          ? ''
          : query.trim();
      void loadOptions(keyword);
    }, 250);
    return () => window.clearTimeout(t);
  }, [open, query, accountId, initialAccount, loadOptions]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const selectAccount = (item: AdminAccountOption) => {
    setAccountId(String(item.id));
    setQuery(accountLabel(item));
    setOpen(false);
  };

  const clearAccount = () => {
    setAccountId('');
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <input type="hidden" name={name} value={accountId} />
      <div className="flex h-10 overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-100">
        <input
          type="text"
          value={query}
          placeholder="Account: tên / SĐT…"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setAccountId('');
            setOpen(true);
          }}
          className="min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
        {accountId || query ? (
          <button
            type="button"
            onClick={clearAccount}
            className="shrink-0 px-2 text-slate-400 hover:text-slate-700"
            aria-label="Xóa account"
          >
            ×
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full min-w-[16rem] overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {loading ? (
            <p className="px-3 py-2 text-xs text-slate-500">Đang tìm…</p>
          ) : null}
          {error ? (
            <p className="px-3 py-2 text-xs text-rose-600">{error}</p>
          ) : null}
          {!loading && !error && options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">Không có account phù hợp</p>
          ) : null}
          {options.map((item) => {
            const selected = String(item.id) === accountId;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => selectAccount(item)}
                className={[
                  'flex w-full flex-col items-start px-3 py-2 text-left hover:bg-slate-50',
                  selected ? 'bg-teal-50' : '',
                ].join(' ')}
              >
                <span className="text-sm font-medium text-slate-900">
                  {item.fullname.trim() || 'Chưa có tên'}
                </span>
                <span className="text-xs tabular-nums text-slate-500">
                  {item.phone.trim() || '—'}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
