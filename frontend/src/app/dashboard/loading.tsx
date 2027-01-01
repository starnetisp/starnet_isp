import { LogoImage } from '@/components/ui/StarNetLogo';

export default function DashboardLoading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
      <LogoImage width={220} height={110} priority />
      <div className="flex items-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-400">
        <i className="fa-solid fa-spinner fa-spin text-[#E31837]" />
        Loading…
      </div>
    </div>
  );
}
