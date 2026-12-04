import { cn } from '@/lib/cn';
import { telHref } from '@/lib/service-partners';
import {
  formatSupportPhone,
  mapsHref,
  supportAreaLabel,
  supportHoursLabel,
  type PublicSupportContact,
  type SupportContactType,
} from '@/lib/support-contacts';
import Link from 'next/link';

/** Thẻ 1 đơn vị Hỗ trợ / Cứu hộ: tên, phân loại, người phụ trách, thời gian, khu vực, nút gọi */
export function SupportContactCard({
  contact,
  type,
}: {
  contact: PublicSupportContact;
  type: SupportContactType | undefined;
}) {
  const emergency = !!type?.isEmergency;
  const hours = supportHoursLabel(contact);
  const map = mapsHref(contact);
  return (
    <article
      className={cn(
        'flex flex-col gap-2 rounded-2xl border bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)]',
        emergency ? 'border-rose-200' : 'border-slate-200',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl',
            emergency ? 'bg-rose-50' : 'bg-slate-100',
          )}
          aria-hidden
        >
          {type?.icon ?? '☎️'}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold leading-snug text-slate-900">{contact.name}</h3>
          <p className={cn('text-xs font-semibold', emergency ? 'text-rose-700' : 'text-slate-500')}>
            {type?.name ?? 'Hỗ trợ'}
          </p>
        </div>
        {contact.is24h ? (
          <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">24/7</span>
        ) : null}
      </div>

      <dl className="space-y-1 text-xs text-slate-600">
        {contact.contactName ? (
          <Row label="Phụ trách">
            <span className="font-semibold text-slate-800">{contact.contactName}</span>
          </Row>
        ) : null}
        {hours && !contact.is24h ? <Row label="Thời gian">{hours}</Row> : null}
        {contact.address ? <Row label="Địa chỉ">{contact.address}</Row> : null}
        <Row label="Khu vực">{supportAreaLabel(contact)}</Row>
      </dl>
      {contact.note ? (
        <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{contact.note}</p>
      ) : null}

      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <a
          href={telHref(contact.phone)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white',
            emergency ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-700 hover:bg-teal-800',
          )}
        >
          📞 {formatSupportPhone(contact.phone)}
        </a>
        {contact.phoneAlt ? (
          <a
            href={telHref(contact.phoneAlt)}
            className="inline-flex items-center rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {formatSupportPhone(contact.phoneAlt)}
          </a>
        ) : null}
        {contact.email ? (
          <a
            href={`mailto:${contact.email}`}
            className="inline-flex items-center rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Email
          </a>
        ) : null}
        {map ? (
          <a
            href={map}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Chỉ đường
          </a>
        ) : null}
      </div>
    </article>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-16 shrink-0 text-slate-400">{label}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

/**
 * Mục "Hỗ trợ / Cứu hộ" trên /dich-vu: lọc theo phân loại, nhóm khẩn cấp lên đầu.
 * `typeHref(id)` tạo link lọc loại (0 = tất cả).
 */
export function SupportContactsDirectory({
  items,
  types,
  activeTypeId,
  wardLabel,
  typeHref,
}: {
  items: PublicSupportContact[];
  types: SupportContactType[];
  activeTypeId: number;
  wardLabel: string | null;
  typeHref: (typeId: number) => string;
}) {
  const typeById = new Map(types.map((t) => [t.id, t]));
  const emergency = items.filter((c) => typeById.get(c.typeId)?.isEmergency);
  const others = items.filter((c) => !typeById.get(c.typeId)?.isEmergency);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 p-4">
        <p className="text-sm font-bold text-rose-800">🆘 Hỗ trợ / Cứu hộ</p>
        <p className="mt-0.5 text-xs text-rose-900/80">
          Danh bạ công an, cứu hộ, chữa cháy, UBND, cơ quan nhà nước, công chứng… do LANDIFY tổng hợp
          {wardLabel ? ` cho ${wardLabel}` : ''}. Trường hợp khẩn cấp gọi ngay{' '}
          <a href="tel:113" className="font-bold underline">
            113
          </a>{' '}
          (công an),{' '}
          <a href="tel:114" className="font-bold underline">
            114
          </a>{' '}
          (cứu hoả, cứu nạn),{' '}
          <a href="tel:115" className="font-bold underline">
            115
          </a>{' '}
          (cấp cứu),{' '}
          <a href="tel:111" className="font-bold underline">
            111
          </a>{' '}
          (phòng chống bạo lực gia đình).
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link
            href="/maps/dich-vu-cong/khan-cap"
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
          >
            🚨 Bản đồ khẩn cấp →
          </Link>
          <Link
            href="/maps/dich-vu-cong"
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            🏛️ Bản đồ dịch vụ công →
          </Link>
        </div>
      </div>

      <nav aria-label="Phân loại đơn vị hỗ trợ" className="-mx-4 overflow-x-auto px-4 pb-1">
        <div className="flex w-max gap-2">
          <TypePill href={typeHref(0)} active={!activeTypeId}>
            Tất cả
          </TypePill>
          {types.map((t) => (
            <TypePill key={t.id} href={typeHref(t.id)} active={activeTypeId === t.id} emergency={t.isEmergency}>
              {t.icon ? `${t.icon} ` : ''}
              {t.name}
            </TypePill>
          ))}
        </div>
      </nav>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <p className="font-semibold text-slate-800">Chưa có đơn vị hỗ trợ phù hợp</p>
          <p className="mt-1 text-sm text-slate-500">Thử chọn khu vực khác hoặc xem tất cả phân loại.</p>
        </div>
      ) : (
        <>
          {emergency.length ? <Group title="Khẩn cấp" tone="rose" items={emergency} typeById={typeById} /> : null}
          {others.length ? (
            <Group title="Hành chính & dịch vụ công" tone="slate" items={others} typeById={typeById} />
          ) : null}
        </>
      )}
    </section>
  );
}

function Group({
  title,
  tone,
  items,
  typeById,
}: {
  title: string;
  tone: 'rose' | 'slate';
  items: PublicSupportContact[];
  typeById: Map<number, SupportContactType>;
}) {
  return (
    <div className="space-y-2">
      <h3
        className={cn(
          'text-xs font-bold uppercase tracking-[0.1em]',
          tone === 'rose' ? 'text-rose-700' : 'text-slate-500',
        )}
      >
        {title} · {items.length}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <SupportContactCard key={c.id} contact={c} type={typeById.get(c.typeId)} />
        ))}
      </div>
    </div>
  );
}

function TypePill({
  href,
  active,
  emergency = false,
  children,
}: {
  href: string;
  active: boolean;
  emergency?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition',
        active
          ? emergency
            ? 'bg-rose-600 text-white'
            : 'bg-slate-800 text-white'
          : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50',
      )}
    >
      {children}
    </Link>
  );
}
