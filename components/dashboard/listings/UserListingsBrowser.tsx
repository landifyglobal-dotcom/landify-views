"use client";

import { useEffect, useMemo, useState } from "react";
import {
  USER_LISTING_STATUS_LABEL,
  type UserListing,
  type UserListingStatus,
} from "@/lib/user-listings";
import {
  UserListingsTable,
  daysUntilExpiry,
} from "@/components/dashboard/listings/UserListingsTable";
import type { ListingRenewalOffer } from "@/components/dashboard/listings/ListingRowActions";
import { useListingFilter } from "@/components/dashboard/listings/ListingFilterContext";

type StatusFilter = "all" | UserListingStatus;
type DatePreset = "all" | "7" | "30" | "90" | "custom";
type SortMode = "default" | "newest" | "oldest";

/** "Sắp hết hạn" = còn tối đa ngần này ngày */
const EXPIRING_DAYS = 3;

const STATUS_ORDER: UserListingStatus[] = [
  "active",
  "pending",
  "draft",
  "expired",
  "rejected",
];

const fieldCls =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none";
const labelCls =
  "mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase";

/** Bỏ dấu + chữ thường để tìm "xuan khanh" ra "Xuân Khánh" */
function fold(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** YYYY-MM-DD theo giờ máy người dùng (không dùng toISOString để khỏi lệch múi giờ) */
function localDay(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

const isExpiredListing = (l: UserListing) =>
  l.status === "expired" || Boolean(l.isExpired);

/** Đang hiển thị, có hạn, còn 0–3 ngày (tin đã hết hạn tính riêng) */
function isExpiringSoon(l: UserListing): boolean {
  if (l.noExpiry || isExpiredListing(l) || l.status !== "active") return false;
  const left = daysUntilExpiry(l);
  return left !== null && left >= 0 && left <= EXPIRING_DAYS;
}

/** Hai checkbox lọc hạn tin — đặt cạnh nhãn "Tin đăng" ở đầu danh sách */
function ExpiryChecks({
  soon,
  expired,
  soonCount,
  expiredCount,
  onSoon,
  onExpired,
}: {
  soon: boolean;
  expired: boolean;
  soonCount: number;
  expiredCount: number;
  onSoon: (v: boolean) => void;
  onExpired: (v: boolean) => void;
}) {
  const box =
    "h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600";
  const label =
    "inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium tracking-normal text-slate-600 normal-case";
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <label className={label}>
        <input
          type="checkbox"
          checked={soon}
          onChange={(e) => onSoon(e.target.checked)}
          className={box}
        />
        Sắp hết hạn (≤ {EXPIRING_DAYS} ngày)
        <span className="tabular-nums text-slate-400">{soonCount}</span>
      </label>
      <label className={label}>
        <input
          type="checkbox"
          checked={expired}
          onChange={(e) => onExpired(e.target.checked)}
          className={box}
        />
        Đã hết hạn
        <span className="tabular-nums text-slate-400">{expiredCount}</span>
      </label>
    </span>
  );
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDay(d);
}

/**
 * Danh sách tin của tôi + bộ lọc tra cứu: từ khoá (tiêu đề / mã / địa chỉ), trạng thái, loại phòng,
 * khoảng ngày đăng, sắp xếp theo ngày đăng. Lọc ngay trên trình duyệt (trang tải sẵn các tin của chủ tin).
 */
export function UserListingsBrowser({
  listings,
  renewal,
  focusCode = "",
}: {
  listings: UserListing[];
  renewal?: ListingRenewalOffer;
  focusCode?: string;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [roomType, setRoomType] = useState("all");
  const [preset, setPreset] = useState<DatePreset>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<SortMode>("default");
  const [soon, setSoon] = useState(false);
  const [expired, setExpired] = useState(false);
  // Ẩn / hiện khung lọc do nút "Bộ lọc" cạnh "+ Đăng tin" điều khiển (ListingFilterContext)
  const { open, setActive } = useListingFilter();

  const roomTypes = useMemo(
    () =>
      [...new Set(listings.map((l) => l.roomType).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, "vi"),
      ),
    [listings],
  );
  const statusCounts = useMemo(() => {
    const counts: Partial<Record<UserListingStatus, number>> = {};
    for (const l of listings) counts[l.status] = (counts[l.status] ?? 0) + 1;
    return counts;
  }, [listings]);

  const soonCount = useMemo(
    () => listings.filter(isExpiringSoon).length,
    [listings],
  );
  const expiredCount = useMemo(
    () => listings.filter(isExpiredListing).length,
    [listings],
  );

  // Khoảng ngày hiệu lực: preset 7/30/90 ngày gần đây hoặc tuỳ chọn từ–đến
  const range = useMemo(() => {
    if (preset === "all") return { from: "", to: "" };
    if (preset === "custom") return { from, to };
    return { from: daysAgo(Number(preset)), to: "" };
  }, [preset, from, to]);

  const filtered = useMemo(() => {
    const needle = fold(q.trim());
    const out = listings.filter((l) => {
      if (status !== "all" && l.status !== status) return false;
      if (roomType !== "all" && l.roomType !== roomType) return false;
      // Hai checkbox hạn tin: chọn cả hai = tin thuộc một trong hai nhóm
      if (
        (soon || expired) &&
        !((soon && isExpiringSoon(l)) || (expired && isExpiredListing(l)))
      )
        return false;
      const posted = String(l.postedAt ?? "").slice(0, 10);
      if (range.from && (!posted || posted < range.from)) return false;
      if (range.to && (!posted || posted > range.to)) return false;
      if (needle) {
        const hay = fold(
          [l.title, l.code, l.address, l.ward, l.district, l.roomType].join(
            " ",
          ),
        );
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    if (sort === "default") return out;
    const dir = sort === "newest" ? -1 : 1;
    return [...out].sort(
      (a, b) =>
        dir *
          String(a.postedAt ?? "").localeCompare(String(b.postedAt ?? "")) ||
        a.id.localeCompare(b.id),
    );
  }, [listings, q, status, roomType, range, sort, soon, expired]);

  const filtering =
    q.trim() !== "" ||
    status !== "all" ||
    roomType !== "all" ||
    preset !== "all" ||
    sort !== "default" ||
    soon ||
    expired;
  // Số bộ lọc đang áp dụng (sắp xếp không tính)
  const activeCount = [
    q.trim() !== "",
    status !== "all",
    roomType !== "all",
    preset !== "all",
    soon,
    expired,
  ].filter(Boolean).length;
  useEffect(() => setActive(activeCount), [activeCount, setActive]);
  const reset = () => {
    setQ("");
    setStatus("all");
    setRoomType("all");
    setPreset("all");
    setFrom("");
    setTo("");
    setSort("default");
    setSoon(false);
    setExpired(false);
  };
  const expiryChecks = (
    <ExpiryChecks
      soon={soon}
      expired={expired}
      soonCount={soonCount}
      expiredCount={expiredCount}
      onSoon={setSoon}
      onExpired={setExpired}
    />
  );

  // Chưa có tin nào: để bảng tự hiện màn hình trống
  if (listings.length === 0)
    return (
      <UserListingsTable
        listings={listings}
        renewal={renewal}
        focusCode={focusCode}
      />
    );

  return (
    <div className="space-y-3">
      {/* Màn hẹp (và khi lọc không còn tin) không có tiêu đề cột → thanh nhỏ chứa các checkbox */}
      <div
        className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 ${
          filtered.length ? "lg:hidden" : ""
        }`}
      >
        <span className="text-sm font-semibold text-slate-800">Tin đăng</span>
        {expiryChecks}
      </div>

      {!open && filtering ? (
        <p
          className="flex flex-wrap items-center gap-x-3 text-sm text-slate-500"
          aria-live="polite"
        >
          <span>
            Đang lọc · hiển thị{" "}
            <b className="font-semibold text-slate-800">{filtered.length}</b>/
            {listings.length} tin
          </span>
          <button
            type="button"
            onClick={reset}
            className="font-semibold text-teal-700 hover:underline"
          >
            Xoá bộ lọc
          </button>
        </p>
      ) : null}

      <form
        id="tin-filters"
        hidden={!open}
        role="search"
        aria-label="Tra cứu tin đăng của tôi"
        onSubmit={(e) => e.preventDefault()}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="tin-q" className={labelCls}>
              Tìm kiếm
            </label>
            <input
              id="tin-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tiêu đề, mã tin, địa chỉ…"
              className={fieldCls}
            />
          </div>
          <div>
            <label htmlFor="tin-status" className={labelCls}>
              Trạng thái
            </label>
            <select
              id="tin-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className={fieldCls}
            >
              <option value="all">Tất cả ({listings.length})</option>
              {STATUS_ORDER.filter((s) => statusCounts[s]).map((s) => (
                <option key={s} value={s}>
                  {USER_LISTING_STATUS_LABEL[s]} ({statusCounts[s]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tin-room" className={labelCls}>
              Loại phòng
            </label>
            <select
              id="tin-room"
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className={fieldCls}
            >
              <option value="all">Tất cả loại</option>
              {roomTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tin-date" className={labelCls}>
              Ngày đăng
            </label>
            <select
              id="tin-date"
              value={preset}
              onChange={(e) => setPreset(e.target.value as DatePreset)}
              className={fieldCls}
            >
              <option value="all">Mọi lúc</option>
              <option value="7">7 ngày gần đây</option>
              <option value="30">30 ngày gần đây</option>
              <option value="90">90 ngày gần đây</option>
              <option value="custom">Chọn khoảng ngày…</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {preset === "custom" ? (
            <>
              <div>
                <label htmlFor="tin-from" className={labelCls}>
                  Từ ngày
                </label>
                <input
                  id="tin-from"
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFrom(e.target.value)}
                  className={`${fieldCls} w-40`}
                />
              </div>
              <div>
                <label htmlFor="tin-to" className={labelCls}>
                  Đến ngày
                </label>
                <input
                  id="tin-to"
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setTo(e.target.value)}
                  className={`${fieldCls} w-40`}
                />
              </div>
            </>
          ) : null}
          <div>
            <label htmlFor="tin-sort" className={labelCls}>
              Sắp xếp
            </label>
            <select
              id="tin-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className={`${fieldCls} w-52`}
            >
              <option value="default">Mặc định</option>
              <option value="newest">Ngày đăng: mới → cũ</option>
              <option value="oldest">Ngày đăng: cũ → mới</option>
            </select>
          </div>
          <p
            className="ml-auto flex items-center gap-3 pb-1.5 text-sm text-slate-500"
            aria-live="polite"
          >
            <span>
              Hiển thị{" "}
              <b className="font-semibold text-slate-800">{filtered.length}</b>/
              {listings.length} tin
            </span>
            {filtering ? (
              <button
                type="button"
                onClick={reset}
                className="font-semibold text-teal-700 hover:underline"
              >
                Xoá bộ lọc
              </button>
            ) : null}
          </p>
        </div>
      </form>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-sm">
          <p className="text-base font-semibold text-slate-900">
            Không có tin nào phù hợp bộ lọc
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-2 text-sm font-semibold text-teal-700 hover:underline"
          >
            Xoá bộ lọc
          </button>
        </div>
      ) : (
        <UserListingsTable
          listings={filtered}
          renewal={renewal}
          focusCode={focusCode}
          titleAction={expiryChecks}
        />
      )}
    </div>
  );
}
