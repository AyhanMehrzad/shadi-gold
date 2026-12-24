import type { SVGProps } from 'react';

export interface ShadiIconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
  color?: string;
  strokeWidth?: number;
}

export function SolitaireRingIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="14.5" r="6.5"/><circle cx="12" cy="14.5" r="4.5"/><path d="M9.6 3.5h4.8l1.6 2.2L12 8.8 8 5.7l1.6-2.2Z"/><path d="M8 5.7h8"/>
    </svg>
  );
}

export function WeddingBandsIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="9.2" cy="13" r="5.2"/><circle cx="14.8" cy="13" r="5.2"/><path d="M12 4.5l1.2 1.8L12 8.1 10.8 6.3 12 4.5Z"/>
    </svg>
  );
}

export function BrilliantDiamondIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6.5 4h11l4 5L12 20.5 2.5 9l4-5Z"/><path d="M2.5 9h19"/><path d="M6.5 4l3 5L12 20.5 14.5 9l3-5"/><path d="M9.5 9l2.5-5 2.5 5"/>
    </svg>
  );
}

export function EmeraldCutIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M7.5 3h9l3.5 3.5v11L16.5 21h-9L4 17.5v-11L7.5 3Z"/><rect x="8" y="7" width="8" height="10" rx="1"/><path d="M4 6.5L8 7M20 6.5L16 7M4 17.5L8 17M20 17.5L16 17"/>
    </svg>
  );
}

export function NecklaceIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5 4c0 5.5 3.2 9.5 7 9.5s7-4 7-9.5"/><path d="M12 13.5l2.5 3.3L12 20.5l-2.5-3.7 2.5-3.3Z"/><path d="M9.5 16.8h5"/>
    </svg>
  );
}

export function BraceletIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <ellipse cx="12" cy="12" rx="8.5" ry="5.5"/><ellipse cx="12" cy="12" rx="6" ry="3.2"/><path d="M12 5.2v2.4M10.8 6.4h2.4"/>
    </svg>
  );
}

export function EarringsIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="7.5" cy="6" r="1.8"/><path d="M7.5 7.8v3.2"/><path d="M7.5 11l2.3 4.2-2.3 4.3-2.3-4.3L7.5 11Z"/><circle cx="16.5" cy="6" r="1.8"/><path d="M16.5 7.8v3.2"/><path d="M16.5 11l2.3 4.2-2.3 4.3-2.3-4.3 2.3-4.2Z"/>
    </svg>
  );
}

export function CrownIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3.5 17.5L5 7.5l4.5 4L12 5.5l2.5 6 4.5-4 1.5 10H3.5Z"/><path d="M5 20.5h14"/><circle cx="12" cy="4.2" r="0.8"/>
    </svg>
  );
}

export function GoldBarIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M4.5 18l3-7.5h9l3 7.5H4.5Z"/><path d="M7.5 10.5l2.2-3.5h4.6l2.2 3.5"/><path d="M9.5 14.5h5"/>
    </svg>
  );
}

export function SparkleIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3l1.9 6.2L20 11l-6.1 1.9L12 19l-1.9-6.1L4 11l6.1-1.8L12 3Z"/><path d="M19 4l.6 1.9L21.5 6.5l-1.9.6L19 9l-.6-1.9-1.9-.6 1.9-.6L19 4Z"/>
    </svg>
  );
}

export function ShoppingBagIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5 8h14l-1.2 12H6.2L5 8Z"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/>
    </svg>
  );
}

export function GiftBoxIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3.5" y="9" width="17" height="4" rx="1"/><path d="M5 13v7.5h14V13"/><path d="M12 9v11.5"/><path d="M12 9c-2.2 0-4-1.2-4-2.8 0-1.1.9-2.2 2.2-2.2 1.2 0 1.8 1.5 1.8 5ZM12 9c2.2 0 4-1.2 4-2.8 0-1.1-.9-2.2-2.2-2.2-1.2 0-1.8 1.5-1.8 5Z"/>
    </svg>
  );
}

export function CertificateIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5 4h11v16H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M7.5 8h6M7.5 11.5h4"/><circle cx="16.5" cy="14" r="3.5"/><path d="M14.8 17l-.8 4 2.5-1.4L19 21l-.8-4"/>
    </svg>
  );
}

export function GoldScaleIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 4v16M7.5 20h9M5 8h14"/><path d="M5 8l-2.3 5a2.5 2.5 0 0 0 4.6 0L5 8ZM19 8l-2.3 5a2.5 2.5 0 0 0 4.6 0L19 8Z"/>
    </svg>
  );
}

export function LoupeIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="10.5" cy="10.5" r="5.8"/><path d="M15 15l5 5"/><path d="M8.5 10.5l2-2 2 2-2 2-2-2Z"/>
    </svg>
  );
}

export function WishlistIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>
    </svg>
  );
}

export function InsuredShieldIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3l7.5 3v6c0 4.7-3.2 7.8-7.5 9-4.3-1.2-7.5-4.3-7.5-9V6L12 3Z"/><path d="M8.8 12.2l2.1 2.2 4.3-4.6"/>
    </svg>
  );
}

export function DeliveryIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3.5 6.5h11v10h-11v-10Z"/><path d="M14.5 10h3.8l2.2 2.8v3.7h-6V10Z"/><circle cx="7.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>
    </svg>
  );
}

export function PhoneIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="7" y="2.8" width="10" height="18.4" rx="2.2"/><path d="M10.5 18.2h3"/><path d="M4.2 7.2c-.8 1.5-.8 3.6 0 5.1M19.8 7.2c.8 1.5.8 3.6 0 5.1"/>
    </svg>
  );
}

export function LocationPinIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>
    </svg>
  );
}

export function ClockIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>
    </svg>
  );
}

export function MailIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>
    </svg>
  );
}

export function QrCodeIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5H14V14ZM18 14h2.5v6.5H18M14 18h2.5v2.5"/>
    </svg>
  );
}

export function InstagramIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.9"/>
    </svg>
  );
}

export function WhatsappIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.4-1.2A8.5 8.5 0 1 0 12 3.5Z"/><path d="M9.4 8.8c-.3 0-.7.2-.9.6-.4.8 0 2.5 1.8 4.2 1.7 1.7 3.4 2.1 4.2 1.7.4-.2.6-.6.6-.9l-1.5-.8c-.3-.1-.6 0-.8.3l-.5.6c-.8-.3-2.1-1.6-2.4-2.4l.6-.5c.3-.2.4-.5.3-.8l-.8-1.5c-.2-.3-.4-.5-.6-.5Z"/>
    </svg>
  );
}

export function TelegramIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M20.5 4.8L3.2 11.4l5.4 2 2.1 6.1 3.1-3.3 4.3 3.2 2.4-14.6Z"/><path d="M8.6 13.4l8.8-6.4-6.7 7.9"/>
    </svg>
  );
}

export function ShareIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>
    </svg>
  );
}

export function ExternalLinkIcon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...props }: ShadiIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>
    </svg>
  );
}

export const SHADI_ICON_MAP = {
  'solitaire-ring': SolitaireRingIcon,
  'wedding-bands': WeddingBandsIcon,
  'brilliant-diamond': BrilliantDiamondIcon,
  'emerald-cut': EmeraldCutIcon,
  'necklace': NecklaceIcon,
  'bracelet': BraceletIcon,
  'earrings': EarringsIcon,
  'crown': CrownIcon,
  'gold-bar': GoldBarIcon,
  'sparkle': SparkleIcon,
  'shopping-bag': ShoppingBagIcon,
  'gift-box': GiftBoxIcon,
  'certificate': CertificateIcon,
  'gold-scale': GoldScaleIcon,
  'loupe': LoupeIcon,
  'wishlist': WishlistIcon,
  'insured-shield': InsuredShieldIcon,
  'delivery': DeliveryIcon,
  'phone': PhoneIcon,
  'location-pin': LocationPinIcon,
  'clock': ClockIcon,
  'mail': MailIcon,
  'qr-code': QrCodeIcon,
  'instagram': InstagramIcon,
  'whatsapp': WhatsappIcon,
  'telegram': TelegramIcon,
  'share': ShareIcon,
  'external-link': ExternalLinkIcon
} as const;

export type ShadiIconId = keyof typeof SHADI_ICON_MAP;
