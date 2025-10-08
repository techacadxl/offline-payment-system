import type { SVGProps } from "react";

export function AcadxlLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 40"
      aria-label="AcadXL Logo"
      {...props}
    >
      <defs>
        <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style={{ stopColor: "hsl(var(--primary))", stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: "hsl(var(--accent))", stopOpacity: 1 }} />
        </linearGradient>
      </defs>
      <text
        x="0"
        y="30"
        fontFamily="'Inter', sans-serif"
        fontSize="36"
        fontWeight="800"
        fill="url(#logoGradient)"
      >
        Acad
      </text>
      <text
        x="95"
        y="30"
        fontFamily="'Inter', sans-serif"
        fontSize="36"
        fontWeight="800"
        fill="currentColor"
      >
        XL
      </text>
    </svg>
  );
}
