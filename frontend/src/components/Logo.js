import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// Rounded-square mark with the brand gradient and a white graduation cap (same as the web logo.svg).
export default function Logo({ size = 36 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="CDC Connect">
      <Defs>
        <LinearGradient id="cdcLogoBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#1E3A8A" />
          <Stop offset="1" stopColor="#101A36" />
        </LinearGradient>
      </Defs>
      <Rect width="48" height="48" rx="11" fill="url(#cdcLogoBg)" />
      <Path d="M24 13 L39 19.5 L24 26 L9 19.5 Z" fill="#FFFFFF" />
      <Path d="M15 22.5 V29 C15 31.6 19 33.5 24 33.5 C29 33.5 33 31.6 33 29 V22.5 L24 26.4 Z" fill="#E4EBFB" />
      <Line x1="39" y1="19.5" x2="39" y2="28" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      <Circle cx="39" cy="29.2" r="1.9" fill="#FFFFFF" />
    </Svg>
  );
}
