'use client';

import {
  generateMyApiKeysAction,
  type MyApiKeys,
} from '@/app/actions/api-keys.actions';
import { useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

function KeyField({
  label,
  value,
  onCopied,
}: {
  label: string;
  value: string | null;
  onCopied?: () => void;
}) {
  const [copyError, setCopyError] = useState<string | null>(null);

  async function handleCopy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopyError(null);
      onCopied?.();
    } catch {
      setCopyError('Không thể copy, vui lòng thử lại.');
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-600">{label}</p>
        <button
          type="button"
          onClick={handleCopy}
          disabled={!value}
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Copy
        </button>
      </div>
      <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800">
        {value || 'Chưa có'}
      </div>
      {copyError ? <p className="text-xs text-red-600">{copyError}</p> : null}
    </div>
  );
}

export function ApiKeyManager({ data }: { data: MyApiKeys | null }) {
  const [state, action] = useFormState(generateMyApiKeysAction, INITIAL);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const canManage = data?.canManage === true;

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">API Keys</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hệ thống dùng 2 chuỗi key riêng biệt, mỗi key 46 ký tự:
          <br />- Query key: truyền qua query URL.
          <br />- Data key: dùng mã hóa dữ liệu trả về.
        </p>
      </div>

      {!canManage ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Chỉ tài khoản tổ chức (trưởng nhóm) mới có quyền tạo/cập nhật API key.
        </p>
      ) : null}

      <div className="grid gap-3">
        <KeyField
          label="Query key (URL)"
          value={data?.queryKey ?? null}
          onCopied={() => setCopiedText('Đã copy Query key')}
        />
        <KeyField
          label="Data key (mã hóa dữ liệu)"
          value={data?.dataKey ?? null}
          onCopied={() => setCopiedText('Đã copy Data key')}
        />
      </div>
      {copiedText ? <p className="text-xs text-emerald-700">{copiedText}</p> : null}

      {state.error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.message}
        </p>
      ) : null}

      <form action={action}>
        <button
          type="submit"
          disabled={!canManage}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {data?.hasKeys ? 'Thay đổi API key' : 'Tạo API key'}
        </button>
      </form>
    </section>
  );
}
