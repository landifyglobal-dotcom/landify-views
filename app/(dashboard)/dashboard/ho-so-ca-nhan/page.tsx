import { redirect } from 'next/navigation';

/** Hồ sơ cá nhân đã chuyển vào Cài đặt › Hồ sơ cá nhân */
export default function PersonalProfilePage() {
  redirect('/dashboard/settings?tab=public-profile');
}
