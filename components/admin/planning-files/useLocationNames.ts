"use client";

import { useEffect, useState } from "react";
import {
  fetchLocationOptions,
  type SimpleOption,
} from "@/components/dashboard/import-wizard/api";
import type { PlanningMapFile } from "@/lib/planning-files";

export type LocationNames = {
  province: string | null;
  district: string | null;
};

/** Danh sách tỉnh / quận-huyện chỉ tải 1 lần cho mỗi khoá và dùng chung cho mọi dòng của danh sách */
const cache = new Map<string, Promise<SimpleOption[]>>();

function load(key: string, run: () => Promise<SimpleOption[]>) {
  let p = cache.get(key);
  if (!p) {
    p = run().catch(() => {
      cache.delete(key); // lần sau thử lại
      return [] as SimpleOption[];
    });
    cache.set(key, p);
  }
  return p;
}

const nameIn = (rows: SimpleOption[], id: string | null) =>
  id ? (rows.find((r) => r.id === id)?.name ?? null) : null;

/**
 * Tên tỉnh + quận/huyện của 1 file (dịch vụ chỉ lưu mã). Chưa tải xong / không tìm thấy → null (hiển thị rơi về mã).
 * Địa chỉ mới không có quận/huyện nên district luôn null.
 */
export function useLocationNames(
  f: Pick<
    PlanningMapFile,
    "ssn" | "provinceId" | "provinceNewId" | "districtId"
  >,
): LocationNames {
  const [names, setNames] = useState<LocationNames>({
    province: null,
    district: null,
  });
  const provinceId = f.ssn ? f.provinceNewId : f.provinceId;
  const districtId = f.ssn ? null : f.districtId;

  useEffect(() => {
    let alive = true;
    if (!provinceId) {
      setNames({ province: null, district: null });
      return;
    }
    const mode = f.ssn ? "new" : "old";
    (async () => {
      const provinces = await load(`${mode}:province`, () =>
        fetchLocationOptions(mode, "province"),
      );
      const districts = districtId
        ? await load(`old:district:${provinceId}`, () =>
            fetchLocationOptions("old", "district", provinceId),
          )
        : [];
      if (alive)
        setNames({
          province: nameIn(provinces, provinceId),
          district: nameIn(districts, districtId),
        });
    })();
    return () => {
      alive = false;
    };
  }, [f.ssn, provinceId, districtId]);

  return names;
}
