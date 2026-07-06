import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};

function Icon({ d, children, ...props }: IconProps & { d?: string }) {
  return (
    <svg {...base} width="20" height="20" {...props}>
      {d ? <path d={d} /> : children}
    </svg>
  );
}

export const FolderIcon = (p: IconProps) => (
  <Icon {...p} d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
);
export const GridIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </Icon>
);
export const PlusIcon = (p: IconProps) => <Icon {...p} d="M12 5v14M5 12h14" />;
export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </Icon>
);
export const ChevronRightIcon = (p: IconProps) => <Icon {...p} d="m9 6 6 6-6 6" />;
export const ChevronDownIcon = (p: IconProps) => <Icon {...p} d="m6 9 6 6 6-6" />;
export const ArrowLeftIcon = (p: IconProps) => <Icon {...p} d="M19 12H5M11 6l-6 6 6 6" />;
export const ArrowRightIcon = (p: IconProps) => <Icon {...p} d="M5 12h14M13 6l6 6-6 6" />;
export const CheckIcon = (p: IconProps) => <Icon {...p} d="M20 6 9 17l-5-5" />;
export const CheckCircleIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12.5 2.5 2.5 4.5-5" />
  </Icon>
);
export const TrashIcon = (p: IconProps) => (
  <Icon {...p} d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7" />
);
export const CalculatorIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 7h8M8 11h.01M12 11h.01M16 11v6M8 15h.01M12 15h.01M8 18h4" />
  </Icon>
);
export const TrendingUpIcon = (p: IconProps) => <Icon {...p} d="M3 17l6-6 4 4 7-7M14 8h7v7" />;
export const LayoutIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18M9 21V9" />
  </Icon>
);
export const DownloadIcon = (p: IconProps) => <Icon {...p} d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />;
export const EditIcon = (p: IconProps) => (
  <Icon {...p} d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
);
export const BoxIcon = (p: IconProps) => (
  <Icon {...p} d="M21 8 12 3 3 8m18 0v8l-9 5-9-5V8m18 0-9 5m0 0L3 8m9 5v8" />
);
export const SunIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
);
export const MapPinIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="3" />
  </Icon>
);
export const UserIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Icon>
);
export const PhoneIcon = (p: IconProps) => (
  <Icon {...p} d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.4-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
);
export const LoaderIcon = (p: IconProps) => (
  <Icon {...p} className={`animate-spin ${p.className ?? ""}`} d="M21 12a9 9 0 1 1-6.2-8.5" />
);
export const SaveIcon = (p: IconProps) => (
  <Icon {...p} d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8" />
);
export const SparklesIcon = (p: IconProps) => (
  <Icon {...p} d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4L12 3zM5 16l.8 2 .2.8 2 .2-2 .8-.8 2-.8-2-2-.2 2-.2.8-2z" />
);
export const LogOutIcon = (p: IconProps) => (
  <Icon {...p} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
);
export const RupeeIcon = (p: IconProps) => <Icon {...p} d="M6 4h12M6 8h12M9 8c4 0 4 8 0 8H6l8 6M6 12h6" />;
export const ActivityIcon = (p: IconProps) => <Icon {...p} d="M3 12h4l3 8 4-16 3 8h4" />;
export const MenuIcon = (p: IconProps) => <Icon {...p} d="M3 6h18M3 12h18M3 18h18" />;
export const RefreshIcon = (p: IconProps) => (
  <Icon {...p} d="M21 12a9 9 0 1 1-2.6-6.4M21 3v5h-5" />
);
export const FileTextIcon = (p: IconProps) => (
  <Icon {...p} d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h6" />
);
export const DashboardIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </Icon>
);
export const ListIcon = (p: IconProps) => <Icon {...p} d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />;
export const KanbanIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4" width="5" height="16" rx="1" />
    <rect x="10" y="4" width="5" height="11" rx="1" />
    <rect x="17" y="4" width="4" height="7" rx="1" />
  </Icon>
);
export const BarChartIcon = (p: IconProps) => <Icon {...p} d="M3 3v18h18M8 17V9M13 17V5M18 17v-6" />;
export const BuildingIcon = (p: IconProps) => (
  <Icon {...p} d="M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M9 7h.01M9 11h.01M9 15h.01M19 21V11a1 1 0 0 0-1-1h-3" />
);
export const MailIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Icon>
);
export const SettingsIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 7 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 2.6 15H2.5a2 2 0 0 1 0-4H3a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6V4.5a2 2 0 0 1 4 0V5a1.65 1.65 0 0 0 2.82 1.17l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 12H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </Icon>
);
export const PencilIcon = EditIcon;
export const EyeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);
export const ClipboardIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="8" y="3" width="8" height="4" rx="1" />
    <path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 12l2 2 4-4" />
  </Icon>
);
export const MonitorIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="2" y="3" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </Icon>
);
export const UserPlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="9" cy="8" r="4" />
    <path d="M3 21a6 6 0 0 1 12 0M18 8v6M21 11h-6" />
  </Icon>
);
export const DropletIcon = (p: IconProps) => (
  <Icon {...p} d="M12 2.7 6.3 8.4a8 8 0 1 0 11.4 0L12 2.7z" />
);
export const DollarIcon = (p: IconProps) => (
  <Icon {...p} d="M12 2v20M17 6.5A4 4 0 0 0 13 4h-2a3.5 3.5 0 0 0 0 7h2a3.5 3.5 0 0 1 0 7h-2a4 4 0 0 1-4-2.5" />
);
export const BookIcon = (p: IconProps) => (
  <Icon {...p} d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 0 4 5.5v14zM8 3v14" />
);
export const PieIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 2a10 10 0 1 0 10 10h-10z" />
    <path d="M12 2v10h10A10 10 0 0 0 12 2z" />
  </Icon>
);
export const ThumbsUpIcon = (p: IconProps) => (
  <Icon {...p} d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm0 0 4-8a2.5 2.5 0 0 1 2.5 2.5V8h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 18.3 19H7" />
);
export const BellIcon = (p: IconProps) => (
  <Icon {...p} d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
);
export const CommandIcon = (p: IconProps) => (
  <Icon {...p} d="M9 3a3 3 0 1 1-3 3v12a3 3 0 1 1 3-3H15a3 3 0 1 1 3 3V6a3 3 0 1 1-3 3H9z" />
);
export const MoreVerticalIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="19" r="1" />
  </Icon>
);
export const ZapIcon = (p: IconProps) => <Icon {...p} d="M13 2 3 14h8l-1 8 10-12h-8l1-8z" />;
export const MapPinToggleIcon = MapPinIcon;
export const CalendarIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Icon>
);
export const ClockIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);
export const XIcon = (p: IconProps) => <Icon {...p} d="M18 6 6 18M6 6l12 12" />;
export const AlertTriangleIcon = (p: IconProps) => (
  <Icon {...p} d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" />
);
export const WalletIcon = (p: IconProps) => (
  <Icon {...p} d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2m0 0h-3a2 2 0 0 0 0 4h3m0-4v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7" />
);
export const ReceiptIcon = (p: IconProps) => (
  <Icon {...p} d="M5 3v18l2-1 2 1 2-1 2 1 2-1 2 1V3l-2 1-2-1-2 1-2-1-2 1-2-1zM9 8h6M9 12h6M9 16h4" />
);
export const TruckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M1 5h13v11H1zM14 8h4l3 3v5h-7" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="18" r="2" />
  </Icon>
);
export const UsersIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7" />
  </Icon>
);
export const PrinterIcon = (p: IconProps) => (
  <Icon {...p} d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M6 14h12v7H6z" />
);
export const ShareIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5 8.6 10.5" />
  </Icon>
);
export const ArrowUpIcon = (p: IconProps) => <Icon {...p} d="M12 19V5M5 12l7-7 7 7" />;
export const ArrowDownIcon = (p: IconProps) => <Icon {...p} d="M12 5v14M5 12l7 7 7-7" />;
export const FilterIcon = (p: IconProps) => <Icon {...p} d="M3 4h18l-7 8v6l-4 2v-8L3 4z" />;
export const QrCodeIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3M20 14v.01M14 20v.01M20 20v.01M17 17h.01M20 17h.01M17 20h.01" />
  </Icon>
);
