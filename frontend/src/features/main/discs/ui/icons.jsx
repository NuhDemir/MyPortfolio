/** Minimal stroke icon set for the disc homepage (currentColor, 24px grid). */
const Svg = ({ children, size = 20, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
    {children}
  </svg>
);

export const PlayIcon = (p) => <Svg {...p}><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" /></Svg>;
export const PauseIcon = (p) => <Svg {...p}><path d="M7 4.5h3.2v15H7zM13.8 4.5H17v15h-3.2z" fill="currentColor" stroke="none" /></Svg>;
export const PrevIcon = (p) => <Svg {...p}><path d="M18 5.5v13L8.5 12z" fill="currentColor" stroke="none" /><path d="M6 5.5v13" /></Svg>;
export const NextIcon = (p) => <Svg {...p}><path d="M6 5.5v13l9.5-6.5z" fill="currentColor" stroke="none" /><path d="M18 5.5v13" /></Svg>;
export const VolumeIcon = (p) => <Svg {...p}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Svg>;
export const MuteIcon = (p) => <Svg {...p}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></Svg>;
export const CloseIcon = (p) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const ListIcon = (p) => <Svg {...p}><path d="M4 7h16M4 12h16M4 17h10" /></Svg>;
export const ChevronDown = (p) => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>;
export const ExternalIcon = (p) => <Svg {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Svg>;
export const SunIcon = (p) => <Svg {...p}><path d="M12 4V2M12 22v-2M4.9 4.9L3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" /></Svg>;
export const MoonIcon = (p) => <Svg {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></Svg>;
