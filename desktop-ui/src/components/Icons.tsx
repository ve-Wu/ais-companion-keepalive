import React from 'react';

type IconProps = { size?: number; className?: string };

const Base: React.FC<IconProps & { children: React.ReactNode }> = ({
  size = 16,
  className,
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    {children}
  </svg>
);

/* Navigation Icons (Material Symbols Rounded Style) */
export const IconNavOverview: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.2 9.4L10 3.6L16.8 9.4" />
    <path d="M5.2 8.2V15.6C5.2 16.2 5.7 16.7 6.3 16.7H13.7C14.3 16.7 14.8 16.2 14.8 15.6V8.2" />
    <path d="M8.4 16.7V12.2C8.4 11.7 8.8 11.3 9.3 11.3H10.7C11.2 11.3 11.6 11.7 11.6 12.2V16.7" />
  </Base>
);

export const IconNavAccounts: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10" cy="6.8" r="3.1" />
    <path d="M4.2 16.4C4.8 13.6 7.1 12 10 12C12.9 12 15.2 13.6 15.8 16.4" />
  </Base>
);

export const IconNavModels: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M10 3C10.5 6.8 13.2 9.5 17 10C13.2 10.5 10.5 13.2 10 17C9.5 13.2 6.8 10.5 3 10C6.8 9.5 9.5 6.8 10 3Z" />
  </Base>
);

export const IconNavSettings: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <line x1="3.5" y1="6" x2="16.5" y2="6" />
    <circle cx="7.5" cy="6" r="2" fill="var(--mb-bg-channel, currentColor)" />
    <line x1="3.5" y1="14" x2="16.5" y2="14" />
    <circle cx="12.5" cy="14" r="2" fill="var(--mb-bg-channel, currentColor)" />
  </Base>
);

export const IconNavDiagnostics: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polyline points="2.8,10.5 6.2,10.5 8.2,5.2 11.8,14.8 13.8,10.5 17.2,10.5" />
  </Base>
);

/* Action Icons */
export const IconPlay: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 4.4L15.2 10L6 15.6V4.4Z" fill="currentColor" stroke="none" />
  </Base>
);

export const IconStop: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4.8" y="4.8" width="10.4" height="10.4" rx="2.2" fill="currentColor" stroke="none" />
  </Base>
);

export const IconRefresh: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M16.2 10A6.2 6.2 0 1 1 14.3 5.5" />
    <polyline points="14.7,2.8 15.1,6.1 11.8,6.4" />
  </Base>
);

export const IconCopy: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="7" y="7" width="9.5" height="9.5" rx="2" />
    <path d="M13 7V4.8C13 3.9 12.3 3.2 11.4 3.2H4.8C3.9 3.2 3.2 3.9 3.2 4.8V11.4C3.2 12.3 3.9 13 4.8 13H7" />
  </Base>
);

export const IconCheck: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polyline points="4,10.4 8.2,14.4 16.2,5.8" />
  </Base>
);

export const IconKey: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="7" cy="10" r="3.4" />
    <path d="M10.4 10H17V12.8M14.2 10V12.2" />
  </Base>
);

export const IconEye: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M2.2 10C4 6.2 6.9 4.6 10 4.6C13.1 4.6 16 6.2 17.8 10C16 13.8 13.1 15.4 10 15.4C6.9 15.4 4 13.8 2.2 10Z" />
    <circle cx="10" cy="10" r="2.2" />
  </Base>
);

export const IconEyeOff: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3 3L17 17" />
    <path d="M8.3 4.8C8.9 4.7 9.4 4.6 10 4.6C13.1 4.6 16 6.2 17.8 10C17.1 11.5 16 12.8 14.8 13.7" />
    <path d="M11.8 15.1C11.2 15.3 10.6 15.4 10 15.4C6.9 15.4 4 13.8 2.2 10C3.1 8.1 4.4 6.7 6 5.8" />
  </Base>
);

export const IconUpload: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M10 13.2V3.8" />
    <polyline points="5.8,7.8 10,3.6 14.2,7.8" />
    <path d="M3.5 13.8V15.4C3.5 16.1 4.1 16.7 4.8 16.7H15.2C15.9 16.7 16.5 16.1 16.5 15.4V13.8" />
  </Base>
);

export const IconDownload: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M10 3.6V13" />
    <polyline points="5.8,9 10,13.2 14.2,9" />
    <path d="M3.5 13.8V15.4C3.5 16.1 4.1 16.7 4.8 16.7H15.2C15.9 16.7 16.5 16.1 16.5 15.4V13.8" />
  </Base>
);

export const IconExternal: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M11.8 3.5H16.5V8.2" />
    <path d="M16.5 3.5L9.6 10.4" />
    <path d="M14.8 11.6V15.2C14.8 16 14.2 16.6 13.4 16.6H4.8C4 16.6 3.4 16 3.4 15.2V6.6C3.4 5.8 4 5.2 4.8 5.2H8.4" />
  </Base>
);

export const IconTrash: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 5.6H16.5" />
    <path d="M7.6 5.6V3.6C7.6 3.2 7.9 2.9 8.3 2.9H11.7C12.1 2.9 12.4 3.2 12.4 3.6V5.6" />
    <path d="M5.2 5.6L6 15.4C6.1 16.2 6.7 16.8 7.5 16.8H12.5C13.3 16.8 13.9 16.2 14 15.4L14.8 5.6" />
  </Base>
);

export const IconEdit: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M13.4 3.4L16.6 6.6L7 16.2H3.8V13L13.4 3.4Z" />
  </Base>
);

export const IconSearch: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="8.8" cy="8.8" r="5" />
    <path d="M12.6 12.6L16.8 16.8" />
  </Base>
);

export const IconClose: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.8 4.8L15.2 15.2M15.2 4.8L4.8 15.2" />
  </Base>
);

export const IconChevron: React.FC<IconProps & { open?: boolean }> = ({ open, ...p }) => (
  <Base {...p}>
    <polyline points={open ? '5,12.2 10,7.2 15,12.2' : '5,7.8 10,12.8 15,7.8'} />
  </Base>
);

export const IconGlobe: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.8" />
    <path d="M3.2 10H16.8M10 3.2C12 5.2 13 7.5 13 10C13 12.5 12 14.8 10 16.8C8 14.8 7 12.5 7 10C7 7.5 8 5.2 10 3.2Z" />
  </Base>
);

export const IconShield: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M10 2.8L16 5.2V10.2C16 13.5 13.5 16 10 17.2C6.5 16 4 13.5 4 10.2V5.2L10 2.8Z" />
  </Base>
);

export const IconFolder: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M2.8 5.2C2.8 4.4 3.4 3.8 4.2 3.8H7.8L9.6 5.6H15.8C16.6 5.6 17.2 6.2 17.2 7V14.8C17.2 15.6 16.6 16.2 15.8 16.2H4.2C3.4 16.2 2.8 15.6 2.8 14.8V5.2Z" />
  </Base>
);

export const IconSun: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="3.4" />
    <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" />
  </Base>
);

export const IconMoon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M15.6 12.6A6.2 6.2 0 0 1 7.4 4.4A6.5 6.5 0 1 0 15.6 12.6Z" />
  </Base>
);

export const IconThemeAuto: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.6" />
    <path d="M10 3.4A6.6 6.6 0 0 1 10 16.6Z" fill="currentColor" stroke="none" />
  </Base>
);
