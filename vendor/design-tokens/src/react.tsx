import { forwardRef, type Ref } from 'react';
import type * as React from 'react';
import { LUCIDE_TO_SF, SF_SYMBOLS } from './symbols';
import type { RawSymbol } from './symbols';

export * from './auth';
export * from './core';
export * from './buttons';
export * from './controls';
export * from './hooks';
export * from './inputs';
export * from './layout';
export * from './media';
export * from './messaging';
export * from './overlays';
export * from './profile';
export * from './selection';
export * from './social';
export * from './theme';
export * from './validation';

/* ═══════════════════════════════════════════════════════════════════════
   Tirbeo — SF Symbols (React)

   The HIG treats a symbol as part of the typeface: it should ride the text
   baseline and match the weight of the words beside it. So glyph aliases size
   in `em` off the line box instead of a fixed pixel square, and inherit colour
   through `currentColor` — Apple's monochrome rendering mode.

   A symbol that only decorates labelled text stays out of the accessibility
   tree, which is the default. When the symbol IS the control, pass `label`;
   that gives VoiceOver and Voice Control something to announce.

   Every alias also accepts lucide's props (`size`, `strokeWidth`) so migrated
   icon maps and dynamic `<Icon />` values keep compiling: `size` sets a pixel
   box, `strokeWidth` is ignored because monochrome symbols have no strokes.
   ═══════════════════════════════════════════════════════════════════════ */

export interface SymbolProps extends Omit<React.SVGAttributes<SVGSVGElement>, 'children' | 'dangerouslySetInnerHTML'> {
  /** Pixel size — mirrors lucide's `size`. Ignored for glyph aliases. */
  size?: number | string;
  /** Accepted for source compatibility; monochrome symbols have no strokes. */
  strokeWidth?: number | string;
  /** Accessible name. Omit for decorative symbols — providing it announces the symbol. */
  label?: string;
  /** Cap height in ems relative to the surrounding line. Defaults to 0.86. */
  scale?: number;
}

/** The type migrated icon maps use for their component values. */
export type LucideIcon = React.ComponentType<SymbolProps>;

type Variant = 'glyph' | 'display';

function renderSymbol(
  name: keyof typeof SF_SYMBOLS,
  variant: Variant,
  props: SymbolProps,
  ref: Ref<SVGSVGElement>,
) {
  const { svgContent, viewBox }: RawSymbol = SF_SYMBOLS[name];
  const { label, scale, size, strokeWidth: _sw, className, style, ...rest } = props;
  /* Three sizing modes, in priority order:
       1. an explicit `scale` — a hard request that beats everything;
       2. a CSS box (`size-*` class or inline width/height) — the symbol then
          fills it at its own aspect ratio, exactly like lucide sized icons;
       3. neither — the default: ride the text line at 0.86em. */
  const [, , w, h] = viewBox.split(' ').map(Number);
  const cssBox = /(?:^|\s)(?:size|w|h)-\[?[\d.]+/.test(className ?? '') ||
    (style?.width !== undefined && !String(style.width).includes('%'));

  if (variant === 'display') {
    const px = size !== undefined ? `${size}px` : undefined;
    return (
      <svg
        {...rest}
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        fill="currentColor"
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label}
        focusable="false"
        className={className}
        preserveAspectRatio="xMidYMid meet"
        style={{
          display: 'inline-block',
          verticalAlign: '-0.19em',
          flex: 'none',
          ...(px ? { width: px, height: px } : null),
          ...style,
        }}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    );
  }

  if (cssBox) {
    const px = size !== undefined ? `${size}px` : undefined;
    return (
      <svg
        {...rest}
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        fill="currentColor"
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label}
        focusable="false"
        className={className}
        preserveAspectRatio="xMidYMid meet"
        style={{
          display: 'inline-block',
          verticalAlign: '-0.19em',
          flex: 'none',
          ...(px ? { width: px, height: px } : null),
          ...style,
        }}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    );
  }

  const cap = scale ?? 0.86;
  return (
    <svg
      {...rest}
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      fill="currentColor"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
      className={className}
      style={{
        display: 'inline-block',
        verticalAlign: '-0.19em',
        width: `${(w / h) * cap}em`,
        height: `${cap}em`,
        flex: 'none',
        ...style,
      }}
      width={`${(w / h) * cap}em`}
      height={`${cap}em`}
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
}

/** An SF Symbol in the text flow. `name` is the library name (`SFEnvelope`). */
export const Symbol = forwardRef<SVGSVGElement, SymbolProps & {
  name: keyof typeof SF_SYMBOLS;
}>(function SymbolGlyph(props, ref) {
  const { name, ...rest } = props;
  return renderSymbol(name, 'glyph', rest, ref);
});

/** A named alias component, e.g. `<SfEnvelope />`. */
export function defineSymbol(name: keyof typeof SF_SYMBOLS) {
  return forwardRef<SVGSVGElement, SymbolProps>(function SfAlias(props, ref) {
    return renderSymbol(name, 'glyph', props, ref);
  });
}

/** A display-size alias that fills its container rather than the text line. */
export function defineDisplaySymbol(name: keyof typeof SF_SYMBOLS) {
  return forwardRef<SVGSVGElement, SymbolProps>(function SfDisplayAlias(props, ref) {
    return renderSymbol(name, 'display', props, ref);
  });
}

/** lucide-react name → the same symbol, so migrated call sites stay readable. */
export const LucideSymbol = forwardRef<SVGSVGElement, SymbolProps & {
  icon: keyof typeof LUCIDE_TO_SF;
}>(function LucideSymbol({ icon, ...rest }, ref) {
  return renderSymbol(LUCIDE_TO_SF[icon], 'glyph', rest, ref);
});
export const Activity = defineSymbol('SFWaveformPath');
export const AlertTriangle = defineSymbol('SFExclamationmarkTriangleFill');
export const AntennaRadiowavesLeftAndRight = defineSymbol('SFAntennaRadiowavesLeftAndRight');
export const Archive = defineSymbol('SFArchivebox');
export const ArrowDown = defineSymbol('SFArrowDown');
export const ArrowDownRight = defineSymbol('SFArrowDownRight');
export const ArrowLeft = defineSymbol('SFArrowLeft');
export const ArrowRight = defineSymbol('SFArrowRight');
export const ArrowUp = defineSymbol('SFArrowUp');
export const ArrowUpRight = defineSymbol('SFArrowUpRight');
export const ArrowUpRightSquare = defineSymbol('SFArrowUpRightSquare');
export const AtSign = defineSymbol('SFAt');
export const AudioLines = defineSymbol('SFWaveform');
export const Auto = defineSymbol('SFDesktopcomputer');
export const BarChart3 = defineSymbol('SFChartBar');
export const Bell = defineSymbol('SFBell');
export const Bookmark = defineSymbol('SFBookmark');
export const Boxes = defineSymbol('SFShippingbox');
export const Calendar = defineSymbol('SFCalendar');
export const Camera = defineSymbol('SFCamera');
export const Check = defineSymbol('SFCheckmark');
export const CheckCircle2 = defineSymbol('SFCheckmarkCircleFill');
export const CheckmarkSeal = defineSymbol('SFCheckmarkSeal');
export const ChevronDown = defineSymbol('SFChevronDown');
export const ChevronLeft = defineSymbol('SFChevronLeft');
export const ChevronRight = defineSymbol('SFChevronRight');
export const Circle = defineSymbol('SFCircle');
export const CircleAlert = defineSymbol('SFExclamationmarkCircleFill');
export const CircleCheck = defineSymbol('SFCheckmarkCircle');
export const CircleDashed = defineSymbol('SFCircleDashed');
export const CircleDot = defineSymbol('SFRecordCircle');
export const CircleHelp = defineSymbol('SFQuestionmarkCircle');
export const CircleX = defineSymbol('SFXmarkCircleFill');
export const Clock = defineSymbol('SFClock');
export const Compass = defineSymbol('SFMap');
export const Copy = defineSymbol('SFDocumentOnDocument');
export const CornerDownLeft = defineSymbol('SFArrowTurnDownLeft');
export const Daytime = defineSymbol('SFLightMax');
export const Download = defineSymbol('SFTrayAndArrowDown');
export const ExternalLink = defineSymbol('SFArrowUpRightSquare');
export const Eye = defineSymbol('SFEye');
export const EyeOff = defineSymbol('SFEyeSlash');
export const FileText = defineSymbol('SFDocument');
export const Fingerprint = defineSymbol('SFTouchid');
export const Flag = defineSymbol('SFFlag');
export const FolderTree = defineSymbol('SFFolder');
export const Gauge = defineSymbol('SFGaugeOpen');
export const Globe = defineSymbol('SFGlobe');
export const HardDrive = defineSymbol('SFInternaldrive');
export const Heart = defineSymbol('SFHeart');
export const HelpCircle = defineSymbol('SFQuestionmarkCircleFill');
export const History = defineSymbol('SFClockArrowTriangleheadCounterclockwiseRotate90');
export const Home = defineSymbol('SFHouse');
export const Hourglass = defineSymbol('SFHourglass');
export const Image = defineSymbol('SFPhoto');
export const ImageIcon = defineSymbol('SFPhoto');
export const ImagePlus = defineSymbol('SFPhotoBadgePlus');
export const Inbox = defineSymbol('SFTray');
export const Info = defineSymbol('SFInfoCircle');
export const KeyRound = defineSymbol('SFKeyHorizontal');
export const KeyShield = defineSymbol('SFKeyShield');
export const Languages = defineSymbol('SFCharacter');
export const Laptop = defineSymbol('SFMacbook');
export const LayoutGrid = defineSymbol('SFSquareGrid2x2');
export const LifeBuoy = defineSymbol('SFLifepreserver');
export const LightMax = defineSymbol('SFLightMax');
export const LightMode = defineSymbol('SFSunMax');
export const Link2 = defineSymbol('SFLink');
export const Loader = defineSymbol('SFProgressIndicator');
export const Loader2 = defineSymbol('SFArrowClockwise');
export const Lock = defineSymbol('SFLock');
export const LogIn = defineSymbol('SFArrowRightToLine');
export const LogOut = defineSymbol('SFArrowLeftToLine');
export const Mail = defineSymbol('SFEnvelope');
export const MailOpen = defineSymbol('SFEnvelopeOpen');
export const MailWarning = defineSymbol('SFEnvelopeBadge');
export const MapPin = defineSymbol('SFMappin');
export const Megaphone = defineSymbol('SFMegaphoneFill');
export const Menu = defineSymbol('SFLine3Horizontal');
export const MessageCircle = defineSymbol('SFBubble');
export const Minus = defineSymbol('SFMinus');
export const Monitor = defineSymbol('SFDesktopcomputer');
export const MonitorSmartphone = defineSymbol('SFPc');
export const MonitorX = defineSymbol('SFDesktopcomputerTrianglebadgeExclamationmark');
export const Moon = defineSymbol('SFMoonStarsFill');
export const MoreVertical = defineSymbol('SFEllipsisCircle');
export const OctagonAlert = defineSymbol('SFExclamationmarkOctagonFill');
export const Palette = defineSymbol('SFPaintpalette');
export const PanelLeftClose = defineSymbol('SFSidebarLeft');
export const PanelLeftOpen = defineSymbol('SFSidebarLeft');
export const Pause = defineSymbol('SFPause');
export const Pencil = defineSymbol('SFPencil');
export const Phone = defineSymbol('SFPhone');
export const Play = defineSymbol('SFPlay');
export const Plug = defineSymbol('SFPoweroutletTypeA');
export const Plus = defineSymbol('SFPlus');
export const Power = defineSymbol('SFPower');
export const PowerOff = defineSymbol('SFPoweroff');
export const RefreshCw = defineSymbol('SFArrowClockwise');
export const Repeat = defineSymbol('SFRepeat');
export const Rewind = defineSymbol('SFBackward');
export const RotateCcw = defineSymbol('SFArrowCounterclockwise');
export const RotateCw = defineSymbol('SFArrowClockwise');
export const Save = defineSymbol('SFTrayAndArrowDown');
export const ScrollText = defineSymbol('SFScroll');
export const Search = defineSymbol('SFMagnifyingglass');
export const SearchX = defineSymbol('SFMagnifyingglassCircle');
export const Send = defineSymbol('SFPaperplane');
export const Settings = defineSymbol('SFGearshape');
export const Settings2 = defineSymbol('SFGearshape');
export const Share = defineSymbol('SFSquareAndArrowUp');
export const ShieldAlert = defineSymbol('SFExclamationmarkShield');
export const ShieldCheck = defineSymbol('SFShieldLefthalfFilledBadgeCheckmark');
export const ShieldOff = defineSymbol('SFShieldSlash');
export const ShieldQuestion = defineSymbol('SFExclamationmarkShield');
export const ShieldX = defineSymbol('SFXmarkShield');
export const SlidersHorizontal = defineSymbol('SFLine3Horizontal');
export const Smartphone = defineSymbol('SFIphone');
export const Sparkles = defineSymbol('SFSparkles');
export const Square = defineSymbol('SFSquare');
export const Sun = defineSymbol('SFSunMax');
export const Tablet = defineSymbol('SFRectangle');
export const Trash2 = defineSymbol('SFTrash');
export const TriangleAlert = defineSymbol('SFExclamationmarkTriangleFill');
export const User = defineSymbol('SFPerson');
export const UserPlus = defineSymbol('SFPersonBadgePlus');
export const UserRound = defineSymbol('SFPersonCropCircle');
export const UserRoundPlus = defineSymbol('SFPersonCropCircleBadgePlus');
export const UserX = defineSymbol('SFPersonFillXmark');
export const Users = defineSymbol('SFPerson2');
export const WifiOff = defineSymbol('SFWifiSlash');
export const X = defineSymbol('SFXmark');
export const XCircle = defineSymbol('SFXmarkCircleFill');

export const SymbolAnnouncements = defineSymbol('SFAntennaRadiowavesLeftAndRight');
export const SymbolArrowClockwise = defineSymbol('SFArrowClockwise');
export const SymbolCamera = defineSymbol('SFCamera');
export const SymbolCheckmark = defineSymbol('SFCheckmark');
export const SymbolCheckmarkCircle = defineSymbol('SFCheckmarkCircleFill');
export const SymbolChevronDown = defineSymbol('SFChevronDown');
export const SymbolChevronRight = defineSymbol('SFChevronRight');
export const SymbolDesktop = defineSymbol('SFDesktopcomputer');
export const SymbolEnvelope = defineSymbol('SFEnvelope');
export const SymbolErrorCircle = defineSymbol('SFExclamationmarkCircleFill');
export const SymbolEye = defineSymbol('SFEye');
export const SymbolEyeSlash = defineSymbol('SFEyeSlash');
export const SymbolImage = defineSymbol('SFPhoto');
export const SymbolInfoCircle = defineSymbol('SFInfoCircle');
export const SymbolKey = defineSymbol('SFKeyHorizontal');
export const SymbolLifebuoy = defineSymbol('SFLifepreserver');
export const SymbolLight = defineSymbol('SFLightMax');
export const SymbolLink = defineSymbol('SFLink');
export const SymbolMegaphone = defineSymbol('SFMegaphoneFill');
export const SymbolMoon = defineSymbol('SFMoonStarsFill');
export const SymbolPasskey = defineSymbol('SFKeyShield');
export const SymbolQuestionCircle = defineSymbol('SFQuestionmarkCircleFill');
export const SymbolShieldCheckmark = defineSymbol('SFShieldLefthalfFilledBadgeCheckmark');
export const SymbolTrash = defineSymbol('SFTrash');
export const SymbolXmark = defineSymbol('SFXmark');
export const SymbolXmarkCircle = defineSymbol('SFXmarkCircleFill');

export const SfAntennaRadiowavesLeftAndRight = defineSymbol('SFAntennaRadiowavesLeftAndRight');
export const SfArchivebox = defineSymbol('SFArchivebox');
export const SfArrowClockwise = defineSymbol('SFArrowClockwise');
export const SfArrowCounterclockwise = defineSymbol('SFArrowCounterclockwise');
export const SfArrowDown = defineSymbol('SFArrowDown');
export const SfArrowDownRight = defineSymbol('SFArrowDownRight');
export const SfArrowLeft = defineSymbol('SFArrowLeft');
export const SfArrowLeftToLine = defineSymbol('SFArrowLeftToLine');
export const SfArrowRight = defineSymbol('SFArrowRight');
export const SfArrowRightToLine = defineSymbol('SFArrowRightToLine');
export const SfArrowTurnDownLeft = defineSymbol('SFArrowTurnDownLeft');
export const SfArrowUp = defineSymbol('SFArrowUp');
export const SfArrowUpRight = defineSymbol('SFArrowUpRight');
export const SfArrowUpRightSquare = defineSymbol('SFArrowUpRightSquare');
export const SfAt = defineSymbol('SFAt');
export const SfBackward = defineSymbol('SFBackward');
export const SfBell = defineSymbol('SFBell');
export const SfBookmark = defineSymbol('SFBookmark');
export const SfBubble = defineSymbol('SFBubble');
export const SfCalendar = defineSymbol('SFCalendar');
export const SfCamera = defineSymbol('SFCamera');
export const SfCharacter = defineSymbol('SFCharacter');
export const SfChartBar = defineSymbol('SFChartBar');
export const SfCheckmark = defineSymbol('SFCheckmark');
export const SfCheckmarkCircle = defineSymbol('SFCheckmarkCircle');
export const SfCheckmarkCircleFill = defineSymbol('SFCheckmarkCircleFill');
export const SfCheckmarkSeal = defineSymbol('SFCheckmarkSeal');
export const SfChevronDown = defineSymbol('SFChevronDown');
export const SfChevronLeft = defineSymbol('SFChevronLeft');
export const SfChevronRight = defineSymbol('SFChevronRight');
export const SfCircle = defineSymbol('SFCircle');
export const SfCircleDashed = defineSymbol('SFCircleDashed');
export const SfClock = defineSymbol('SFClock');
export const SfClockArrowTriangleheadCounterclockwiseRotate90 = defineSymbol('SFClockArrowTriangleheadCounterclockwiseRotate90');
export const SfDesktopcomputer = defineSymbol('SFDesktopcomputer');
export const SfDesktopcomputerTrianglebadgeExclamationmark = defineSymbol('SFDesktopcomputerTrianglebadgeExclamationmark');
export const SfDocument = defineSymbol('SFDocument');
export const SfDocumentOnDocument = defineSymbol('SFDocumentOnDocument');
export const SfEllipsisCircle = defineSymbol('SFEllipsisCircle');
export const SfEnvelope = defineSymbol('SFEnvelope');
export const SfEnvelopeBadge = defineSymbol('SFEnvelopeBadge');
export const SfEnvelopeOpen = defineSymbol('SFEnvelopeOpen');
export const SfExclamationmarkCircleFill = defineSymbol('SFExclamationmarkCircleFill');
export const SfExclamationmarkOctagonFill = defineSymbol('SFExclamationmarkOctagonFill');
export const SfExclamationmarkShield = defineSymbol('SFExclamationmarkShield');
export const SfExclamationmarkTriangleFill = defineSymbol('SFExclamationmarkTriangleFill');
export const SfEye = defineSymbol('SFEye');
export const SfEyeSlash = defineSymbol('SFEyeSlash');
export const SfFlag = defineSymbol('SFFlag');
export const SfFolder = defineSymbol('SFFolder');
export const SfGaugeOpen = defineSymbol('SFGaugeOpen');
export const SfGearshape = defineSymbol('SFGearshape');
export const SfGlobe = defineSymbol('SFGlobe');
export const SfHeart = defineSymbol('SFHeart');
export const SfHourglass = defineSymbol('SFHourglass');
export const SfHouse = defineSymbol('SFHouse');
export const SfInfoCircle = defineSymbol('SFInfoCircle');
export const SfInternaldrive = defineSymbol('SFInternaldrive');
export const SfIphone = defineSymbol('SFIphone');
export const SfKeyHorizontal = defineSymbol('SFKeyHorizontal');
export const SfKeyShield = defineSymbol('SFKeyShield');
export const SfLifepreserver = defineSymbol('SFLifepreserver');
export const SfLightMax = defineSymbol('SFLightMax');
export const SfLine3Horizontal = defineSymbol('SFLine3Horizontal');
export const SfLink = defineSymbol('SFLink');
export const SfLock = defineSymbol('SFLock');
export const SfMacbook = defineSymbol('SFMacbook');
export const SfMagnifyingglass = defineSymbol('SFMagnifyingglass');
export const SfMagnifyingglassCircle = defineSymbol('SFMagnifyingglassCircle');
export const SfMap = defineSymbol('SFMap');
export const SfMappin = defineSymbol('SFMappin');
export const SfMegaphoneFill = defineSymbol('SFMegaphoneFill');
export const SfMinus = defineSymbol('SFMinus');
export const SfMoonStarsFill = defineSymbol('SFMoonStarsFill');
export const SfPaintpalette = defineSymbol('SFPaintpalette');
export const SfPaperplane = defineSymbol('SFPaperplane');
export const SfPause = defineSymbol('SFPause');
export const SfPc = defineSymbol('SFPc');
export const SfPencil = defineSymbol('SFPencil');
export const SfPerson = defineSymbol('SFPerson');
export const SfPerson2 = defineSymbol('SFPerson2');
export const SfPersonBadgePlus = defineSymbol('SFPersonBadgePlus');
export const SfPersonCropCircle = defineSymbol('SFPersonCropCircle');
export const SfPersonCropCircleBadgePlus = defineSymbol('SFPersonCropCircleBadgePlus');
export const SfPersonFillXmark = defineSymbol('SFPersonFillXmark');
export const SfPhone = defineSymbol('SFPhone');
export const SfPhoto = defineSymbol('SFPhoto');
export const SfPhotoBadgePlus = defineSymbol('SFPhotoBadgePlus');
export const SfPlay = defineSymbol('SFPlay');
export const SfPlus = defineSymbol('SFPlus');
export const SfPower = defineSymbol('SFPower');
export const SfPoweroff = defineSymbol('SFPoweroff');
export const SfPoweroutletTypeA = defineSymbol('SFPoweroutletTypeA');
export const SfProgressIndicator = defineSymbol('SFProgressIndicator');
export const SfQuestionmarkCircle = defineSymbol('SFQuestionmarkCircle');
export const SfQuestionmarkCircleFill = defineSymbol('SFQuestionmarkCircleFill');
export const SfRecordCircle = defineSymbol('SFRecordCircle');
export const SfRectangle = defineSymbol('SFRectangle');
export const SfRepeat = defineSymbol('SFRepeat');
export const SfScroll = defineSymbol('SFScroll');
export const SfShieldLefthalfFilledBadgeCheckmark = defineSymbol('SFShieldLefthalfFilledBadgeCheckmark');
export const SfShieldSlash = defineSymbol('SFShieldSlash');
export const SfShippingbox = defineSymbol('SFShippingbox');
export const SfSidebarLeft = defineSymbol('SFSidebarLeft');
export const SfSparkles = defineSymbol('SFSparkles');
export const SfSquare = defineSymbol('SFSquare');
export const SfSquareAndArrowUp = defineSymbol('SFSquareAndArrowUp');
export const SfSquareGrid2x2 = defineSymbol('SFSquareGrid2x2');
export const SfSunMax = defineSymbol('SFSunMax');
export const SfTouchid = defineSymbol('SFTouchid');
export const SfTrash = defineSymbol('SFTrash');
export const SfTray = defineSymbol('SFTray');
export const SfTrayAndArrowDown = defineSymbol('SFTrayAndArrowDown');
export const SfWaveform = defineSymbol('SFWaveform');
export const SfWaveformPath = defineSymbol('SFWaveformPath');
export const SfWifiSlash = defineSymbol('SFWifiSlash');
export const SfXmark = defineSymbol('SFXmark');
export const SfXmarkCircleFill = defineSymbol('SFXmarkCircleFill');
export const SfXmarkShield = defineSymbol('SFXmarkShield');

/* Display-size variants for container-filled slots (avatar plate, badges). */
export const DisplayAvatarPlate = defineDisplaySymbol('SFPersonCropCircleBadgePlus');
export const DisplayTrash = defineDisplaySymbol('SFTrash');
