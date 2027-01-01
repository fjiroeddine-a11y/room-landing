import { useEffect, useId, useState, type SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Svg({
  children,
  width = 16,
  height = 16,
  ...props
}: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={width}
      height={height}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** The mark: an open corner of a room, with a warm light left on inside. */
export function LogoMark({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="6.6" style={{ fill: "var(--surface-high)" }} />
      <path
        d="M1 7.2C1 3.8 3.8 1 7.2 1h9.6C20.2 1 23 3.8 23 7.2v2.6C19.2 11.8 4.8 11.8 1 9.8V7.2Z"
        fill="rgba(255,255,255,0.055)"
      />
      <rect
        x="0.75"
        y="0.75"
        width="22.5"
        height="22.5"
        rx="6.6"
        fill="none"
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="0.9"
      />
      <path
        d="M7.3 17.2V9.8c0-1.4 1.1-2.5 2.5-2.5h7"
        fill="none"
        style={{ stroke: "var(--text)" }}
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.6" style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

export function IconArrowDown(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.75v11.4" />
      <path d="m7.35 10.55 4.65 4.6 4.65-4.6" />
      <path d="M4.75 19.75h14.5" />
    </Svg>
  );
}

export function IconArrowUpRight(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7.25 16.75 16.75 7.25" />
      <path d="M8.75 7.25h8v8" />
    </Svg>
  );
}

export function IconArrowUp(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 19.25V5.25" />
      <path d="m5.75 11.5 6.25-6.25 6.25 6.25" />
    </Svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m4.75 12.5 4.7 4.7 9.8-10.4" />
    </Svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="8.75" y="8.75" width="10.75" height="10.75" rx="2.6" />
      <path d="M15.5 8.75v-1.6a2.4 2.4 0 0 0-2.4-2.4H6.9a2.4 2.4 0 0 0-2.4 2.4v6.2a2.4 2.4 0 0 0 2.4 2.4h1.85" />
    </Svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="10.5" width="14" height="9.75" rx="2.6" />
      <path d="M8.5 10.5V7.75a3.5 3.5 0 0 1 7 0v2.75" />
    </Svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 8h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 16h15" />
    </Svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m6.5 6.5 11 11" />
      <path d="m17.5 6.5-11 11" />
    </Svg>
  );
}

export function IconTerminal(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m5 7.5 4.5 4.5L5 16.5" />
      <path d="M12.5 16.5H19" />
    </Svg>
  );
}

export function IconMonitor(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="4.5" width="17" height="12" rx="2.6" />
      <path d="M8.5 20h7" />
      <path d="M12 16.5V20" />
      <path d="m7.75 8.5 2 2-2 2" />
      <path d="M11.75 12.5h3.5" />
    </Svg>
  );
}

export function IconMessage(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7.6A3.6 3.6 0 0 1 7.6 4h8.8A3.6 3.6 0 0 1 20 7.6v4.8a3.6 3.6 0 0 1-3.6 3.6H11l-4.25 3.5V16H7.6A3.6 3.6 0 0 1 4 12.4V7.6Z" />
    </Svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.5V12l3.1 1.85" />
    </Svg>
  );
}

export function IconLeaf(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5.25 19c-.35-7.6 4.35-13.2 13.5-14.25C18.6 13.9 13.65 18.8 5.25 19Z" />
      <path d="M5.25 19c2.3-4.65 5.65-8.05 10.6-10.55" />
    </Svg>
  );
}

export function IconKey(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="8" cy="16" r="4.25" />
      <path d="m11.05 12.95 8.45-8.45" />
      <path d="m15.75 8.25 2.7 2.7" />
      <path d="m18.75 5.25 2.35 2.35" />
    </Svg>
  );
}

export function IconPulse(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 12.25h3.8l2.4-6.25 4.5 12.25 2.4-6h4.9" />
    </Svg>
  );
}

export function IconHardDrive(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <path d="M3.5 14.5h17" />
      <path d="M7.5 17.25h.01" />
      <path d="M11 17.25h.01" />
    </Svg>
  );
}

export function IconShield(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.4 5.25 6.1v5.15c0 4.25 2.85 7.55 6.75 9.15 3.9-1.6 6.75-4.9 6.75-9.15V6.1L12 3.4Z" />
      <path d="m9.1 11.95 2.1 2.15 3.85-4.2" />
    </Svg>
  );
}

export function IconEyeOff(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 12s3.15-6.4 8.5-6.4c1.3 0 2.5.36 3.6.96" />
      <path d="M20.5 12s-3.15 6.4-8.5 6.4c-1.4 0-2.68-.4-3.8-1.04" />
      <path d="M9.95 9.95a2.9 2.9 0 0 0 4.1 4.1" />
      <path d="m4.25 4.25 15.5 15.5" />
    </Svg>
  );
}

export function IconEye(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 12s3.15-6.4 8.5-6.4S20.5 12 20.5 12s-3.15 6.4-8.5 6.4S3.5 12 3.5 12Z" />
      <circle cx="12" cy="12" r="2.9" />
    </Svg>
  );
}

export function IconGlobe(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M3.9 12h16.2" />
      <path d="M12 3.75c2.15 2.3 3.25 5.05 3.25 8.25S14.15 17.95 12 20.25C9.85 17.95 8.75 15.2 8.75 12S9.85 6.05 12 3.75Z" />
    </Svg>
  );
}

export function IconPackage(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 8.2 12 3.25 3 8.2v7.6L12 20.75l9-4.95V8.2Z" />
      <path d="m3.3 8.4 8.7 5.05 8.7-5.05" />
      <path d="M12 13.45v7.3" />
    </Svg>
  );
}

export function IconDisc(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" opacity="0.45" />
    </Svg>
  );
}

export function IconDroplet(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5c3.2 3.9 5.75 6.9 5.75 10.15a5.75 5.75 0 0 1-11.5 0C6.25 10.4 8.8 7.4 12 3.5Z" />
    </Svg>
  );
}

/** Windows-style four panes for the platform card. */
export function IconGrid(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="6.9" height="6.9" rx="1.5" />
      <rect x="13.1" y="4" width="6.9" height="6.9" rx="1.5" />
      <rect x="4" y="13.1" width="6.9" height="6.9" rx="1.5" />
      <rect x="13.1" y="13.1" width="6.9" height="6.9" rx="1.5" />
    </Svg>
  );
}

export function IconLaptop(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="4.5" width="14" height="10.25" rx="2.2" />
      <path d="M3 18.5h18" />
      <path d="M9.5 18.5h5" />
    </Svg>
  );
}

export function IconPhone(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="7" y="3" width="10" height="18" rx="2.6" />
      <path d="M10.8 17.6h2.4" />
    </Svg>
  );
}

/** Provider profile photo when available, with a warm illustrated fallback. */
export function ProfileAvatar({
  size = 40,
  className,
  src,
  alt = "",
}: {
  size?: number;
  className?: string;
  src?: string | null;
  alt?: string;
}) {
  const clipId = `pfp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [failed, setFailed] = useState(false);
  const classes = ["profile-avatar", className].filter(Boolean).join(" ");

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        className={classes}
        src={src}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          display: "block",
          flex: "none",
        }}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={classes}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="24" cy="24" r="24" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="48" height="48" fill="#e2b48c" />
        <circle cx="40" cy="8" r="12" fill="#f0cbaa" opacity="0.55" />
        <circle cx="7" cy="38" r="13" fill="#c99772" opacity="0.35" />
        <path d="M4 49c1.6-10.3 9.6-15.8 20-15.8S42.4 38.7 44 49Z" fill="#4b5a51" />
        <path
          d="M18.6 32.8h10.8v5.2c0 3-2.4 5.4-5.4 5.4s-5.4-2.4-5.4-5.4v-5.2Z"
          fill="#e6b790"
        />
        <path
          d="M13.2 24.6c-.8-8 4.4-14.1 11.4-14.1 6.9 0 11.6 5.4 10.9 13.4-.3 3.1-.9 5.9-1.9 8.4-1.5-.9-2.3-2.7-2.4-5.4-3.1.9-8.8.6-12.1-1.6-.4 2.4-1.4 4.4-3.2 5.5-1.3-1.9-2.3-4-2.7-6.2Z"
          fill="#352b25"
        />
        <ellipse cx="24" cy="22.6" rx="8.1" ry="9.3" fill="#f6dcc3" />
        <path
          d="M15.7 20.8c.2-5.1 3.6-8.5 8.4-8.5 4.5 0 7.6 2.6 8.3 7.2-2.7-.6-5.6-2.2-7.1-4.2-1.6 2.7-5.4 4.8-9.6 5.5Z"
          fill="#352b25"
        />
        <circle cx="20.8" cy="23.5" r="0.95" fill="#2c2420" />
        <circle cx="27.2" cy="23.5" r="0.95" fill="#2c2420" />
        <path
          d="M21.6 27.1c1.5 1.2 3.3 1.2 4.8 0"
          fill="none"
          stroke="#b27f62"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="m20 34.7 4 3.4 4-3.4"
          fill="none"
          stroke="#f6dcc3"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.55"
        />
      </g>
    </svg>
  );
}
