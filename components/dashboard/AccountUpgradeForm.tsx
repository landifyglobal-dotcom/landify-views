'use client';

import {
  AccountTypeSwitchFees,
  AccountTypeFormState,
  switchAccountTypeAction,
} from '@/app/actions/profile.actions';
import { NotificationBanner, ToastNotification } from '@/components/ui/NotificationToast';
import { useMemo, useState } from 'react';
import { useFormState } from 'react-dom';

const INITIAL_STATE: AccountTypeFormState = { error: null, message: null };

type AccountUpgradeFormProps = {
  currentAccountType?: string;
  switchFees: AccountTypeSwitchFees;
  currentLandBalance?: number;
};

function normalizeAccountType(value?: string) {
  const normalized = (value ?? '').toUpperCase();
  return normalized === 'ORGANIZATION' ? 'ORGANIZATION' : 'PERSONAL';
}

export function AccountUpgradeForm({
  currentAccountType,
  switchFees,
  currentLandBalance = 0,
}: AccountUpgradeFormProps) {
  const [state, formAction] = useFormState(switchAccountTypeAction, INITIAL_STATE);
  const current = normalizeAccountType(currentAccountType);
  const [selectedAccountType, setSelectedAccountType] = useState<'PERSONAL' | 'ORGANIZATION'>(current);
  const estimatedFee = useMemo(() => {
    if (selectedAccountType === current) return 0;
    if (current === 'PERSONAL' && selectedAccountType === 'ORGANIZATION') {
      return Math.max(0, Number(switchFees.switchToOrganizationFeeLand || 0));
    }
    if (current === 'ORGANIZATION' && selectedAccountType === 'PERSONAL') {
      return Math.max(0, Number(switchFees.switchToPersonalFeeLand || 0));
    }
    return 0;
  }, [current, selectedAccountType, switchFees.switchToOrganizationFeeLand, switchFees.switchToPersonalFeeLand]);
  const estimatedBalanceAfter = Math.max(0, Number(currentLandBalance || 0) - estimatedFee);
  const isInsufficient = estimatedFee > Number(currentLandBalance || 0);

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Nâng cấp tài khoản</h2>
        <p className="mt-1 text-sm text-slate-600">
          Chuyển đổi giữa tài khoản cá nhân và tổ chức để mở rộng quyền quản lý.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        Loại tài khoản hiện tại:{' '}
        <span className="font-semibold">{current === 'ORGANIZATION' ? 'Tổ chức' : 'Cá nhân'}</span>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Phí chuyển đổi loại tài khoản:
        <div className="mt-1">
          - Cá nhân → Tổ chức: <span className="font-semibold">{switchFees.switchToOrganizationFeeLand} LAND</span>
        </div>
        <div>
          - Tổ chức → Cá nhân: <span className="font-semibold">{switchFees.switchToPersonalFeeLand} LAND</span>
        </div>
        <div className="mt-2 border-t border-amber-200 pt-2 text-amber-900">
          <div>
            Số dư hiện tại: <span className="font-semibold">{Number(currentLandBalance || 0)} LAND</span>
          </div>
          <div>
            Dự kiến trừ: <span className="font-semibold">{estimatedFee} LAND</span>
          </div>
          <div>
            Dự kiến còn lại: <span className="font-semibold">{estimatedBalanceAfter} LAND</span>
          </div>
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-slate-700">Chọn loại tài khoản muốn chuyển</legend>
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
          <input
            type="radio"
            name="accountType"
            value="PERSONAL"
            defaultChecked={current === 'PERSONAL'}
            onChange={() => setSelectedAccountType('PERSONAL')}
            className="mt-1 h-4 w-4 text-brand-600"
          />
          <span>
            <span className="block font-medium text-slate-900">Cá nhân</span>
            <span className="text-sm text-slate-600">
              Phù hợp người dùng độc lập, quản lý dữ liệu riêng lẻ.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
          <input
            type="radio"
            name="accountType"
            value="ORGANIZATION"
            defaultChecked={current === 'ORGANIZATION'}
            onChange={() => setSelectedAccountType('ORGANIZATION')}
            className="mt-1 h-4 w-4 text-brand-600"
          />
          <span>
            <span className="block font-medium text-slate-900">Tổ chức</span>
            <span className="text-sm text-slate-600">
              Hỗ trợ cộng tác nhiều người, quản lý team và phân quyền.
            </span>
          </span>
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={selectedAccountType === current || isInsufficient}
        onClick={(event) => {
          if (!window.confirm('Bạn có chắc chắn muốn chuyển đổi loại tài khoản không?')) {
            event.preventDefault();
          }
        }}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Gửi yêu cầu chuyển đổi
      </button>

      {isInsufficient ? (
        <NotificationBanner
          message={`Số dư LAND không đủ để chuyển đổi. Cần thêm ${estimatedFee - Number(currentLandBalance || 0)} LAND.`}
          tone="error"
        />
      ) : null}
      <NotificationBanner message={state.error} tone="error" />
      <ToastNotification message={state.message} tone="success" title="Yêu cầu đã được lưu" />
    </form>
  );
}
