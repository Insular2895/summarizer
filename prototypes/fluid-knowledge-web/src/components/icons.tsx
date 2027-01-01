import type { ComponentType, SVGProps } from "react";
import {
  Archive,
  ArrowLeft,
  Bookmark,
  ChatBubble,
  Check,
  CheckCircle,
  Copy,
  Download,
  InfoCircle,
  Journal,
  Key,
  Lock,
  MoreHoriz,
  MultiplePages,
  NavArrowRight,
  OpenNewWindow,
  Page,
  Plus,
  Refresh,
  Search,
  Trash,
  Undo,
  VideoCamera,
  WarningTriangle,
  Xmark,
  XmarkCircle,
} from "iconoir-react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "ref">;

/** Toutes les icônes de l'interface viennent d'Iconoir : même trait, même grille. */
function icon(Glyph: ComponentType<IconProps>) {
  return function Icon({ width = 18, ...props }: IconProps) {
    return <Glyph strokeWidth={1.7} {...props} width={width} height={width} />;
  };
}

export const ArchiveIcon = icon(Archive);
export const ArrowLeftIcon = icon(ArrowLeft);
export const BookmarkIcon = icon(Bookmark);
export const CardStackIcon = icon(MultiplePages);
export const ChatBubbleIcon = icon(ChatBubble);
export const CheckCircledIcon = icon(CheckCircle);
export const CheckIcon = icon(Check);
export const ChevronRightIcon = icon(NavArrowRight);
export const CopyIcon = icon(Copy);
export const Cross1Icon = icon(Xmark);
export const CrossCircledIcon = icon(XmarkCircle);
export const DotsHorizontalIcon = icon(MoreHoriz);
export const DownloadIcon = icon(Download);
export const ExclamationTriangleIcon = icon(WarningTriangle);
export const ExternalLinkIcon = icon(OpenNewWindow);
export const FileTextIcon = icon(Page);
export const InfoCircledIcon = icon(InfoCircle);
export const KeyIcon = icon(Key);
export const LockClosedIcon = icon(Lock);
export const MagnifyingGlassIcon = icon(Search);
export const PlusIcon = icon(Plus);
export const ReaderIcon = icon(Journal);
export const ReloadIcon = icon(Refresh);
export const TrashIcon = icon(Trash);
export const UndoIcon = icon(Undo);
export const VideoIcon = icon(VideoCamera);
