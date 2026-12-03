import { FEATURE_API_KEYS } from '@/lib/features';
import { redirect } from 'next/navigation';

export default function ApiKeysPage() {
  // Quản lý API key đang ẩn (lib/features.ts) → về trang Cài đặt mặc định
  redirect(FEATURE_API_KEYS ? '/dashboard/settings?tab=api-keys' : '/dashboard/settings');
}
