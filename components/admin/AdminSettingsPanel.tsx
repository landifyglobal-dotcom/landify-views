'use client';

import { updateAdminSystemSettingsAction } from '@/app/actions/admin-system-settings.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import {
  SYSTEM_SETTING_GROUPS,
  type SystemSettingField,
  type SystemSettingGroupId,
  type SystemSettingsMap,
} from '@/lib/system-settings-schema';
import { clearSessionPublicSiteContact } from '@/lib/public-site-settings';
import { cn } from '@/lib/cn';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL = { error: null as string | null, message: null as string | null };

function SettingFieldInput({
  field,
  value,
}: {
  field: SystemSettingField;
  value: string | number | boolean;
}) {
  const inputClass =
    'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100';
  const [checked, setChecked] = useState(Boolean(value));

  if (field.type === 'bool') {
    return (
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
        <input
          type="checkbox"
          name={field.key}
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
        />
        <span className="text-sm text-slate-700">{checked ? 'Đang bật' : 'Đang tắt'}</span>
      </label>
    );
  }

  if (field.type === 'int' || field.type === 'decimal') {
    return (
      <input
        type="number"
        name={field.key}
        defaultValue={Number(value)}
        min={field.min}
        max={field.max}
        step={field.step ?? (field.type === 'decimal' ? 0.0001 : 1)}
        className={inputClass}
      />
    );
  }

  return (
    <input
      type="text"
      name={field.key}
      defaultValue={String(value ?? '')}
      placeholder={field.placeholder}
      className={inputClass}
    />
  );
}

function GroupSettingsForm({
  groupId,
  settings,
}: {
  groupId: SystemSettingGroupId;
  settings: SystemSettingsMap;
}) {
  const group = SYSTEM_SETTING_GROUPS.find((g) => g.id === groupId)!;
  const [state, action] = useFormState(updateAdminSystemSettingsAction, INITIAL);

  useEffect(() => {
    if (state.message && groupId === 'contact') {
      clearSessionPublicSiteContact();
    }
  }, [state.message, groupId]);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="_group" value={group.id} />

      <div className="grid gap-4 sm:grid-cols-2">
        {group.fields.map((field) => (
          <label
            key={field.key}
            className={cn('space-y-1.5', field.type === 'bool' && 'sm:col-span-2')}
          >
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-medium text-slate-800">{field.label}</span>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                {field.key}
              </code>
            </span>
            <SettingFieldInput field={field} value={settings[field.key] ?? field.defaultValue} />
            <span className="block text-xs text-slate-500">
              {field.hint ? `${field.hint} · ` : null}
              Mặc định:{' '}
              <span className="font-medium text-slate-600">
                {String(field.defaultValue === '' ? '(trống)' : field.defaultValue)}
              </span>
              {' · '}
              Kiểu: {field.type}
            </span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        <button
          type="submit"
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Lưu nhóm {group.title}
        </button>
        <NotificationBanner message={state.error} tone="error" />
        <ToastNotification message={state.message} tone="success" title="Đã lưu cấu hình" />
      </div>
    </form>
  );
}

export function AdminSettingsPanel({ settings }: { settings: SystemSettingsMap }) {
  const [activeGroup, setActiveGroup] = useState<SystemSettingGroupId>(
    SYSTEM_SETTING_GROUPS[0].id,
  );

  const activeMeta = useMemo(
    () => SYSTEM_SETTING_GROUPS.find((g) => g.id === activeGroup)!,
    [activeGroup],
  );

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Cấu hình hệ thống</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Quản lý <code className="rounded bg-slate-100 px-1 text-xs">system_setting</code> theo
            miền. Giá trị mặc định được seed khi chưa có dữ liệu.
          </p>
        </div>
        <Link
          href="/admin/users"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Danh sách user
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="h-fit rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
          <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Nhóm cấu hình
          </p>
          <nav className="space-y-1">
            {SYSTEM_SETTING_GROUPS.map((group) => {
              const active = group.id === activeGroup;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveGroup(group.id)}
                  className={cn(
                    'flex w-full flex-col rounded-lg px-3 py-2.5 text-left transition',
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100',
                  )}
                >
                  <span className="text-sm font-medium">{group.title}</span>
                  <span
                    className={cn(
                      'mt-0.5 text-xs',
                      active ? 'text-teal-100' : 'text-slate-500',
                    )}
                  >
                    {group.fields.length} khóa
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <p className="text-sm font-medium text-brand-700">system_setting</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{activeMeta.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{activeMeta.description}</p>
          </div>

          <GroupSettingsForm
            key={activeGroup}
            groupId={activeGroup}
            settings={settings}
          />
        </div>
      </div>
    </section>
  );
}
