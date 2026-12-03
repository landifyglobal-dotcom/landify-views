'use client';

import {
  AMENITY_GROUPS,
  RENTAL_CONDITION_PAIRS,
  RENTAL_PREFERENCE_OPTIONS,
  SPECIAL_AMENITIES,
  SPECIAL_AMENITY_META,
  type SpecialAmenity,
} from '@/lib/user-listings';
import { useMemo, useState, type ReactNode } from 'react';

export type ListingAmenityGroup = {
  id: string;
  label: string;
  description?: string;
  items: string[];
};

export type ListingSpecialAmenity = {
  id: string;
  label: string;
  hint?: string;
};

export type ListingRentalPair = {
  id: string;
  label: string;
  allowLabel: string;
  denyLabel: string;
  allow: string;
  deny: string;
};

export type ListingRentalPreference = {
  id: string;
  label: string;
  exclusiveGroup?: string;
};

export type ListingRentalConditions = {
  pairs: ListingRentalPair[];
  preferences: ListingRentalPreference[];
};

type ConditionChoice = 'allow' | 'deny' | 'unset';

function fallbackGroups(): ListingAmenityGroup[] {
  return AMENITY_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    description: g.description,
    items: [...g.items],
  }));
}

function fallbackSpecials(): ListingSpecialAmenity[] {
  return SPECIAL_AMENITIES.map((label) => ({
    id: label,
    label,
    hint: SPECIAL_AMENITY_META[label as SpecialAmenity]?.hint,
  }));
}

function fallbackRental(): ListingRentalConditions {
  return {
    pairs: RENTAL_CONDITION_PAIRS.map((p) => ({
      id: p.id,
      label: p.label,
      allowLabel: p.allowLabel,
      denyLabel: p.denyLabel,
      allow: p.allow,
      deny: p.deny,
    })),
    preferences: RENTAL_PREFERENCE_OPTIONS.map((label, i) => ({
      id: `pref_${i}`,
      label,
      exclusiveGroup:
        label === 'Chỉ cho nữ' || label === 'Chỉ cho nam'
          ? 'gender'
          : label === 'Khu nữ riêng' || label === 'Khu nam riêng'
            ? 'zone'
            : undefined,
    })),
  };
}

function initConditionChoices(pairs: ListingRentalPair[], defaultSelected: string[]) {
  const next: Record<string, ConditionChoice> = {};
  for (const pair of pairs) {
    if (defaultSelected.includes(pair.allow)) next[pair.id] = 'allow';
    else if (defaultSelected.includes(pair.deny)) next[pair.id] = 'deny';
    else next[pair.id] = 'unset';
  }
  return next;
}

export function ListingAmenitiesFields({
  defaultSelected = [],
  compact = false,
  groups: groupsProp,
  specials: specialsProp,
  rental: rentalProp,
  rentalTerms,
  cardClassName,
  legendClassName = 'text-xs font-bold uppercase tracking-wide text-slate-500',
}: {
  defaultSelected?: string[];
  compact?: boolean;
  groups?: ListingAmenityGroup[];
  specials?: ListingSpecialAmenity[];
  rental?: ListingRentalConditions;
  /**
   * Điều kiện thuê dạng số (RentalTermsFields bare) — gộp chung 1 thẻ "Điều kiện thuê"
   * với các điều kiện Có / Không / Chưa nêu và ưu tiên đối tượng bên dưới.
   */
  rentalTerms?: ReactNode;
  /** Có → render 2 thẻ riêng: "Điều kiện thuê" (trước) và "Tiện ích trọ" */
  cardClassName?: string;
  legendClassName?: string;
}) {
  const groups = groupsProp && groupsProp.length > 0 ? groupsProp : fallbackGroups();
  const specials = specialsProp && specialsProp.length > 0 ? specialsProp : fallbackSpecials();
  const rental =
    rentalProp && (rentalProp.pairs.length > 0 || rentalProp.preferences.length > 0)
      ? rentalProp
      : fallbackRental();

  const rentalValueSet = useMemo(() => {
    const set = new Set<string>();
    for (const pair of rental.pairs) {
      set.add(pair.allow);
      set.add(pair.deny);
    }
    for (const item of rental.preferences) set.add(item.label);
    return set;
  }, [rental]);

  const preferenceByLabel = useMemo(() => {
    const map = new Map<string, ListingRentalPreference>();
    for (const item of rental.preferences) map.set(item.label, item);
    return map;
  }, [rental.preferences]);

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(defaultSelected.filter((item) => !rentalValueSet.has(item))),
  );
  const [conditionChoices, setConditionChoices] = useState(() =>
    initConditionChoices(rental.pairs, defaultSelected),
  );
  const [preferences, setPreferences] = useState<Set<string>>(
    () =>
      new Set(defaultSelected.filter((item) => rental.preferences.some((p) => p.label === item))),
  );

  const selectedCount =
    selected.size +
    preferences.size +
    Object.values(conditionChoices).filter((c) => c !== 'unset').length;
  const totalCount = useMemo(
    () =>
      groups.reduce((sum, g) => sum + g.items.length, 0) +
      specials.length +
      rental.pairs.length +
      rental.preferences.length,
    [groups, specials, rental],
  );
  const specialOnCount = specials.filter((item) => selected.has(item.label)).length;

  const toggle = (item: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  };

  const selectGroup = (items: readonly string[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = items.every((item) => next.has(item));
      if (allOn) items.forEach((item) => next.delete(item));
      else items.forEach((item) => next.add(item));
      return next;
    });
  };

  const setCondition = (pairId: string, choice: ConditionChoice) => {
    setConditionChoices((prev) => ({ ...prev, [pairId]: choice }));
  };

  const togglePreference = (label: string) => {
    const meta = preferenceByLabel.get(label);
    setPreferences((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
        return next;
      }
      if (meta?.exclusiveGroup) {
        for (const other of rental.preferences) {
          if (other.exclusiveGroup === meta.exclusiveGroup && other.label !== label) {
            next.delete(other.label);
          }
        }
      }
      next.add(label);
      return next;
    });
  };

  const clearAll = () => {
    setSelected(new Set());
    setPreferences(new Set());
    setConditionChoices(initConditionChoices(rental.pairs, []));
  };

  const chip = (on: boolean, tone: 'blue' | 'amber' = 'blue') =>
    [
      'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition',
      on
        ? tone === 'amber'
          ? 'border-amber-500 bg-amber-50 font-semibold text-amber-900'
          : 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
        : 'border-slate-200 bg-white font-medium text-slate-700 hover:border-slate-300',
    ].join(' ');

  const triChip = (on: boolean) =>
    [
      'inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-1 text-xs transition',
      on
        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
        : 'border-slate-200 bg-white font-medium text-slate-600 hover:border-slate-300',
    ].join(' ');

  const hasRentalChoices = rental.pairs.length > 0 || rental.preferences.length > 0;

  /** Các điều kiện Có / Không / Chưa nêu + ưu tiên đối tượng */
  const rentalChoices = hasRentalChoices ? (
    <div className={rentalTerms ? 'mt-3 border-t border-slate-100 pt-3' : ''}>
      <p className="mb-2 text-[11px] text-slate-500">
        Mỗi mục chọn <span className="font-semibold text-slate-700">Có</span>,{' '}
        <span className="font-semibold text-slate-700">Không</span>, hoặc{' '}
        <span className="font-semibold text-slate-700">Chưa nêu</span> (không ghi lên tin).
      </p>
          {rental.pairs.length > 0 ? (
            <div className="space-y-2.5">
              {rental.pairs.map((pair) => {
                const choice = conditionChoices[pair.id] || 'unset';
                return (
                  <div
                    key={pair.id}
                    className="flex flex-col gap-1.5 border-t border-slate-100 pt-2 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="shrink-0 text-[12px] font-medium text-slate-600">{pair.label}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <label className={triChip(choice === 'allow')}>
                        <input
                          type="radio"
                          name={`condition_${pair.id}`}
                          value="allow"
                          checked={choice === 'allow'}
                          onChange={() => setCondition(pair.id, 'allow')}
                          className="sr-only"
                        />
                        {pair.allowLabel}
                      </label>
                      <label className={triChip(choice === 'deny')}>
                        <input
                          type="radio"
                          name={`condition_${pair.id}`}
                          value="deny"
                          checked={choice === 'deny'}
                          onChange={() => setCondition(pair.id, 'deny')}
                          className="sr-only"
                        />
                        {pair.denyLabel}
                      </label>
                      <label className={triChip(choice === 'unset')}>
                        <input
                          type="radio"
                          name={`condition_${pair.id}`}
                          value="unset"
                          checked={choice === 'unset'}
                          onChange={() => setCondition(pair.id, 'unset')}
                          className="sr-only"
                        />
                        Chưa nêu
                      </label>
                    </div>
                    {choice === 'allow' ? (
                      <input type="hidden" name="amenities" value={pair.allow} />
                    ) : null}
                    {choice === 'deny' ? (
                      <input type="hidden" name="amenities" value={pair.deny} />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {rental.preferences.length > 0 ? (
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <p className="mb-1.5 text-[12px] font-medium text-slate-600">
                Ưu tiên đối tượng{' '}
                <span className="font-normal text-slate-400">(không chọn = chưa nêu)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {rental.preferences.map((item) => {
                  const on = preferences.has(item.label);
                  return (
                    <label key={item.id} className={chip(on)}>
                      <input
                        type="checkbox"
                        name="amenities"
                        value={item.label}
                        checked={on}
                        onChange={() => togglePreference(item.label)}
                        className="sr-only"
                      />
                      {item.label}
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}
    </div>
  ) : null;

  const amenitiesBody = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className={legendClassName}>Tiện ích trọ</legend>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
            {selectedCount}/{totalCount}
          </span>
          {selectedCount > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              Bỏ hết
            </button>
          ) : null}
        </div>
      </div>

      {specials.length > 0 ? (
        <div
          className={[
            'rounded-lg border px-3 py-2',
            specialOnCount > 0
              ? 'border-amber-400 bg-amber-50/70'
              : 'border-dashed border-amber-300 bg-amber-50/30',
          ].join(' ')}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
                Thuộc tính đặc biệt
              </p>
              <p className="text-[11px] text-slate-600">
                Tách khỏi phân loại Chủ nhà · Môi giới
              </p>
            </div>
            {specialOnCount > 0 ? (
              <span className="text-[11px] font-bold text-amber-700">{specialOnCount} ON</span>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {specials.map((item) => {
              const on = selected.has(item.label);
              return (
                <label key={item.id} className={chip(on, 'amber')} title={item.hint || item.label}>
                  <input
                    type="checkbox"
                    name="amenities"
                    value={item.label}
                    checked={on}
                    onChange={() => toggle(item.label)}
                    className="sr-only"
                  />
                  {item.label}
                </label>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        {groups.map((group) => {
          const groupSelected = group.items.filter((item) => selected.has(item)).length;
          const allOn = group.items.length > 0 && groupSelected === group.items.length;

          return (
            <section key={group.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  {group.label}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {groupSelected}/{group.items.length}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => selectGroup(group.items)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {allOn ? 'Bỏ nhóm' : 'Chọn nhóm'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {group.items.map((item) => {
                  const on = selected.has(item);
                  return (
                    <label key={item} className={chip(on)}>
                      <input
                        type="checkbox"
                        name="amenities"
                        value={item}
                        checked={on}
                        onChange={() => toggle(item)}
                        className="sr-only"
                      />
                      {item}
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );

  // 2 thẻ riêng: "Điều kiện thuê" (gộp số + Có/Không + ưu tiên) rồi "Tiện ích trọ"
  if (cardClassName) {
    return (
      <>
        {rentalTerms || hasRentalChoices ? (
          <fieldset className={cardClassName}>
            <legend className="sr-only">Điều kiện thuê</legend>
            <p className={legendClassName}>Điều kiện thuê</p>
            {rentalTerms}
            {rentalChoices}
          </fieldset>
        ) : null}
        <fieldset className={`${cardClassName} ${compact ? 'space-y-3' : 'space-y-4'}`}>{amenitiesBody}</fieldset>
      </>
    );
  }

  return (
    <fieldset className={compact ? 'space-y-3' : 'space-y-4'}>
      {amenitiesBody}
      {rentalTerms || hasRentalChoices ? (
        <section className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
          <h3 className="mb-2 text-sm font-semibold text-slate-800">Điều kiện thuê</h3>
          {rentalTerms}
          {rentalChoices}
        </section>
      ) : null}
    </fieldset>
  );
}
