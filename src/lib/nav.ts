import {
  BookCopy,
  FolderKanban,
  PanelLeft,
  Settings2,
} from "lucide-react";

export const NAV_ITEMS = [
  {
    href: "/",
    label: "Dashboard",
    icon: PanelLeft,
  },
  {
    href: "/historical",
    label: "Historical Library",
    icon: BookCopy,
  },
  {
    href: "/settings",
    label: "Settings & Templates",
    icon: Settings2,
  },
  {
    href: "/projects/new",
    label: "New Estimate",
    icon: FolderKanban,
  },
] as const;
