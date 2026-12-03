'use client';

import { sendMyTestPushAction } from '@/app/actions/push-test.actions';
import {
  getPushDiagnostics,
  showLocalTestNotification,
  syncPushToken,
  type PushDiagnostics,
} from '@/lib/firebase-messaging';
import { useEffect, useRef, useState } from 'react';

type Msg = { tone: 'ok' | 'err' | 'info'; text: string };

const DELAY_SEC = 5;

/**
 * Gửi thử & chẩn đoán thông báo đẩy trên trình duyệt này.
 * - Gửi ngay: đang mở tab LANDIFY → toast góc phải trên (PushForegroundListener); không có thông báo hệ điều hành.
 * - Gửi sau 5 giây: chuyển sang ỨNG DỤNG / TRANG WEB KHÁC → thông báo của hệ điều hành.
 * - Kiểm tra hiển thị: hiện thông báo cục bộ (không qua FCM) → biết hệ điều hành có chặn không.
 */
export function PushTestButton() {
  const [busy, setBusy] = useState<'now' | 'delay' | 'local' | 'diag' | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [diag, setDiag] = useState<PushDiagnostics | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  const send = async (mode: 'now' | 'delay') => {
    setMsg(null);
    setBusy(mode);
    // Đảm bảo backend có đúng token của trình duyệt này trước khi gửi
    await syncPushToken();
    if (mode === 'delay') {
      setCountdown(DELAY_SEC);
      await new Promise<void>((resolve) => {
        let left = DELAY_SEC;
        timer.current = window.setInterval(() => {
          left -= 1;
          setCountdown(left);
          if (left <= 0) {
            if (timer.current) window.clearInterval(timer.current);
            timer.current = null;
            resolve();
          }
        }, 1000);
      });
    }
    const { result, error } = await sendMyTestPushAction();
    setBusy(null);
    setCountdown(0);
    if (error || !result) {
      setMsg({ tone: 'err', text: error || 'Không gửi được thông báo thử.' });
    } else if (result.ok) {
      setMsg({
        tone: 'ok',
        text:
          mode === 'now'
            ? `Đã gửi tới ${result.sent} thiết bị${result.failed ? ` (${result.failed} lỗi)` : ''}. Đang mở tab LANDIFY nên thông báo hiện dạng khung ở góc phải trên của trang (không phải thông báo hệ điều hành).`
            : `Đã gửi tới ${result.sent} thiết bị. Nếu bạn đang ở ứng dụng khác mà không thấy thông báo, bấm "Kiểm tra hiển thị trên máy này".`,
      });
    } else {
      setMsg({ tone: 'err', text: result.hint || 'Không có thiết bị nào nhận được thông báo.' });
    }
  };

  const local = async () => {
    setBusy('local');
    const r = await showLocalTestNotification();
    setBusy(null);
    setMsg(
      r.ok
        ? {
            tone: 'info',
            text: 'Đã yêu cầu hiện 1 thông báo trên máy này. Nếu KHÔNG thấy → hệ điều hành / trình duyệt đang chặn (xem hướng dẫn bên dưới).',
          }
        : { tone: 'err', text: r.error || 'Không hiện được thông báo.' },
    );
  };

  const runDiag = async () => {
    setBusy('diag');
    setDiag(await getPushDiagnostics());
    setBusy(null);
  };

  const btn =
    'h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50 border-teal-600 text-teal-800 hover:bg-teal-50';

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void send('now')} disabled={!!busy} className={btn}>
          {busy === 'now' ? 'Đang gửi…' : 'Gửi thông báo thử'}
        </button>
        <button type="button" onClick={() => void send('delay')} disabled={!!busy} className={btn}>
          {busy === 'delay'
            ? countdown > 0
              ? `Chuyển sang ứng dụng khác… gửi sau ${countdown}s`
              : 'Đang gửi…'
            : `Gửi sau ${DELAY_SEC} giây`}
        </button>
        <button
          type="button"
          onClick={() => void local()}
          disabled={!!busy}
          className="h-8 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Kiểm tra hiển thị trên máy này
        </button>
        <button
          type="button"
          onClick={() => void runDiag()}
          disabled={!!busy}
          className="h-8 rounded-lg px-2 text-xs font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-50"
        >
          {busy === 'diag' ? 'Đang kiểm tra…' : 'Chẩn đoán'}
        </button>
      </div>

      {msg ? (
        <p
          className={`text-xs ${msg.tone === 'ok' ? 'text-emerald-700' : msg.tone === 'info' ? 'text-slate-700' : 'text-rose-700'}`}
        >
          {msg.text}
        </p>
      ) : null}

      {diag ? (
        <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg bg-slate-50 p-3 text-[11px]">
          <dt className="text-slate-500">Quyền thông báo</dt>
          <dd className={diag.permission === 'granted' ? 'text-emerald-700' : 'text-rose-700'}>{diag.permission}</dd>
          <dt className="text-slate-500">Service worker</dt>
          <dd className={diag.swIsFirebase ? 'text-emerald-700' : 'text-rose-700'}>
            {diag.swScript ? `${new URL(diag.swScript).pathname} (${diag.swState})` : 'Chưa đăng ký'}
            {diag.swScript && !diag.swIsFirebase ? ' — không phải firebase-messaging-sw.js' : ''}
          </dd>
          <dt className="text-slate-500">Token máy này</dt>
          <dd className="font-mono text-slate-700">{diag.tokenPrefix ? `${diag.tokenPrefix}…` : '—'}</dd>
          {diag.error ? (
            <>
              <dt className="text-slate-500">Lỗi</dt>
              <dd className="text-rose-700">{diag.error}</dd>
            </>
          ) : null}
        </dl>
      ) : null}

      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">
          Gửi thành công nhưng không thấy thông báo?
        </summary>
        <ul className="mt-1.5 list-disc space-y-1 pl-5">
          <li>
            Đang mở tab LANDIFY thì trình duyệt <b>không</b> hiện thông báo hệ điều hành — thông báo hiện dạng khung ở
            góc phải trên của trang. Dùng “Gửi sau {DELAY_SEC} giây” rồi chuyển sang ứng dụng khác.
          </li>
          <li>
            <b>macOS:</b> Cài đặt hệ thống › Thông báo › Google Chrome (hoặc trình duyệt bạn dùng) → bật “Cho phép thông
            báo”, kiểu hiển thị “Biểu ngữ” hoặc “Cảnh báo”. Tắt chế độ <b>Tập trung / Không làm phiền</b>.
          </li>
          <li>
            <b>Windows:</b> Cài đặt › Hệ thống › Thông báo → bật cho trình duyệt; tắt “Hỗ trợ tập trung”.
          </li>
          <li>
            Chrome: mở <span className="font-mono">chrome://settings/content/notifications</span> → đảm bảo trang này ở
            mục “Được phép”.
          </li>
          <li>
            Nếu “Kiểm tra hiển thị trên máy này” hiện được mà gửi thử thì không → bấm “Làm mới kết nối” rồi thử lại.
          </li>
        </ul>
      </details>
    </div>
  );
}
