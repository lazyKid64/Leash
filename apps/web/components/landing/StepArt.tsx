import type { CSSProperties, ReactNode } from "react";

/**
 * One flat illustration per "How it works" step: the vault, the agent's authorize call, the six onchain
 * checks, the phone approval, the one-time EIP-3009 payment and the breaker. Leash palette only; the small
 * motions (dashes, coin, ticks, timer) are CSS in app/landing.css and stop under reduced motion.
 */

const INK = "#0F1A17";
const TEAL = "#0F766E";
const MID = "#14B8A6";
const WASH = "#E6F4F1";
const LINE = "#CFDDD9";
const RED = "#B91C1C";

const t = (i: number) => ({ "--t": i }) as CSSProperties;

function Label({ x, y, children, fill = INK, size = 8, anchor = "start" }: {
  x: number;
  y: number;
  children: ReactNode;
  fill?: string;
  size?: number;
  anchor?: "start" | "middle" | "end";
}) {
  return (
    <text x={x} y={y} fill={fill} fontSize={size} textAnchor={anchor} className="lm-svg-label">
      {children}
    </text>
  );
}

/** Pointy-top hexagon, the shape of the Leash mark. */
function Hex({ cx, cy, r, fill = "#fff", stroke = INK }: { cx: number; cy: number; r: number; fill?: string; stroke?: string }) {
  const pts = Array.from({ length: 6 }, (_, k) => {
    const a = ((-90 + 60 * k) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" />;
}

function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke={INK} strokeWidth={1.5}>
      <rect x={-9} y={-2} width={18} height={14} rx={2} fill={WASH} />
      <path d="M-5 -2 v-5 a5 5 0 0 1 10 0 v5" />
      <circle cx={0} cy={5} r={1.6} fill={TEAL} stroke="none" />
    </g>
  );
}

function Check({ x, y, i }: { x: number; y: number; i: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={7} fill={TEAL} />
      <path d="M-3.2 0.2 L-0.8 2.6 L3.4 -2.2" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="lm-tick" style={t(i)} />
    </g>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-hidden="true" className="block h-full w-full" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="lm-dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.9" fill={LINE} />
        </pattern>
      </defs>
      <rect width="320" height="200" fill="url(#lm-dots)" />
      {children}
    </svg>
  );
}

/** 01: the vault holds a task budget for a few sellers, until an expiry. */
function Budget() {
  return (
    <Frame>
      <Hex cx={80} cy={100} r={50} />
      <Hex cx={80} cy={100} r={38} fill={WASH} stroke={TEAL} />
      <Label x={80} y={94} anchor="middle" size={7} fill={TEAL}>USDC</Label>
      <text x={80} y={114} textAnchor="middle" className="lm-svg-display" fontSize={22} fill={INK}>10.00</text>

      <Label x={150} y={46} size={7} fill={TEAL}>Task budget</Label>
      <rect x={150} y={52} width={146} height={10} rx={5} fill="#fff" stroke={INK} strokeWidth={1.5} />
      <rect x={152} y={54} width={50} height={6} rx={3} fill={TEAL} className="lm-grow" />
      <Label x={296} y={74} size={7} anchor="end" fill="#5B6B66">3.50 / 10.00</Label>

      {["ClimaAPI", "StayData", "SkyFare"].map((s, i) => (
        <g key={s} transform={`translate(150 ${88 + i * 24})`}>
          <rect width={112} height={18} rx={9} fill="#fff" stroke={LINE} strokeWidth={1.2} />
          <circle cx={10} cy={9} r={3} fill={i === 2 ? MID : TEAL} />
          <Label x={20} y={12} size={7}>{s}</Label>
        </g>
      ))}
      <g transform="translate(284 115)" fill="none" stroke={INK} strokeWidth={1.5}>
        <circle r={12} fill="#fff" />
        <path d="M0 -7 V0 L5 3" strokeLinecap="round" className="lm-hand" />
      </g>
      <Label x={284} y={142} size={6.5} anchor="middle" fill="#5B6B66">2H</Label>
    </Frame>
  );
}

/** 02: the agent calls authorize on the vault; it cannot pay on its own. */
function Ask() {
  return (
    <Frame>
      <g transform="translate(22 66)">
        <rect width={66} height={66} rx={14} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <line x1={33} y1={0} x2={33} y2={-10} stroke={INK} strokeWidth={1.5} />
        <circle cx={33} cy={-12} r={3} fill={MID} className="lm-pulse" />
        <rect x={14} y={22} width={38} height={18} rx={9} fill={WASH} />
        <circle cx={25} cy={31} r={3.2} fill={INK} />
        <circle cx={41} cy={31} r={3.2} fill={INK} />
        <path d="M24 50 h18" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      </g>
      <Label x={55} y={150} anchor="middle" size={7}>Agent</Label>

      <path d="M96 99 H206" stroke={TEAL} strokeWidth={1.8} className="lm-flow" fill="none" />
      <path d="M200 93 L208 99 L200 105" fill="none" stroke={TEAL} strokeWidth={1.8} strokeLinejoin="round" />
      <g transform="translate(102 68)">
        <rect width={96} height={20} rx={10} fill={INK} />
        <Label x={48} y={13} anchor="middle" size={7.5} fill="#E6F4F1">authorize()</Label>
      </g>
      <Label x={151} y={122} anchor="middle" size={6.5} fill="#5B6B66">seller · 0.10 · origin</Label>

      <Hex cx={256} cy={100} r={44} />
      <Hex cx={256} cy={100} r={32} fill={WASH} stroke={TEAL} />
      <Lock x={256} y={98} />
      <Label x={256} y={162} anchor="middle" size={7}>Vault</Label>
    </Frame>
  );
}

/** 03: six checks run in order, like blocks in a chain. */
function Checks() {
  const names = ["Frozen", "Task", "Payee", "Price", "Budget", "Day cap"];
  const pos = [[18, 36], [118, 36], [218, 36], [218, 118], [118, 118], [18, 118]];
  return (
    <Frame>
      <path d="M102 58 H118 M202 58 H218 M260 80 V118 M218 140 H202 M118 140 H102" stroke={INK} strokeWidth={1.5} strokeDasharray="3 3" fill="none" />
      {names.map((n, i) => (
        <g key={n} transform={`translate(${pos[i][0]} ${pos[i][1]})`}>
          <rect width={84} height={44} rx={8} fill="#fff" stroke={INK} strokeWidth={1.5} />
          <path d="M0.75 8 a7.25 7.25 0 0 1 7.25 -7.25 h68 a7.25 7.25 0 0 1 7.25 7.25 v4 h-82.5 z" fill={WASH} />
          <Label x={8} y={9} size={6} fill={TEAL}>{String(i + 1).padStart(2, "0")}</Label>
          <Label x={8} y={32} size={7.5}>{n}</Label>
          <Check x={70} y={29} i={i} />
        </g>
      ))}
    </Frame>
  );
}

/** 04: big, new or fast payments wait for the owner's fingerprint, and expire. */
function Approve() {
  return (
    <Frame>
      <g transform="translate(112 10)">
        <rect width={96} height={180} rx={16} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <rect x={34} y={8} width={28} height={5} rx={2.5} fill={INK} />
        <Label x={48} y={34} anchor="middle" size={6.5} fill={TEAL}>Approve?</Label>
        <text x={48} y={60} textAnchor="middle" className="lm-svg-display" fontSize={22} fill={INK}>7.00</text>
        <Label x={48} y={72} anchor="middle" size={6.5} fill="#5B6B66">USDC · SkyFare</Label>
        <g transform="translate(48 120)">
          <circle r={26} fill="none" stroke={LINE} strokeWidth={2} />
          <circle r={26} fill="none" stroke={TEAL} strokeWidth={2} strokeLinecap="round" className="lm-ring" transform="rotate(-90)" />
          <g fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round">
            <path d="M-12 4 a12 12 0 0 1 24 0" />
            <path d="M-8 9 a8 8 0 0 1 16 0 v4" />
            <path d="M-4 14 v-4 a4 4 0 0 1 8 0 v8" />
            <path d="M0 10 v10" />
            <path d="M-16 -2 a16 16 0 0 1 32 0" />
          </g>
        </g>
        <Label x={48} y={168} anchor="middle" size={6.5} fill="#5B6B66">Expires 300 s</Label>
      </g>
      {["Over threshold", "New seller", "Too fast"].map((c, i) => (
        <g key={c} transform={`translate(${i === 1 ? 222 : 8} ${i === 1 ? 92 : 56 + i * 36})`}>
          <rect width={88} height={18} rx={9} fill={i === 0 ? INK : "#fff"} stroke={INK} strokeWidth={1.2} />
          <Label x={44} y={12} anchor="middle" size={6.2} fill={i === 0 ? "#E6F4F1" : INK}>{c}</Label>
        </g>
      ))}
    </Frame>
  );
}

/** 05: one exact EIP-3009 authorisation moves USDC from the vault to the seller, once. */
function PaidOnce() {
  return (
    <Frame>
      <Hex cx={58} cy={96} r={40} />
      <Hex cx={58} cy={96} r={29} fill={WASH} stroke={TEAL} />
      <Lock x={58} y={94} />
      <Label x={58} y={152} anchor="middle" size={7}>Vault</Label>

      <path d="M104 96 H222" stroke={LINE} strokeWidth={1.5} strokeDasharray="3 4" fill="none" />
      <g className="lm-coin">
        <circle cx={112} cy={96} r={13} fill={TEAL} />
        <circle cx={112} cy={96} r={9.5} fill="none" stroke="#5EEAD4" strokeWidth={1.2} />
        <Label x={112} y={99} anchor="middle" size={7} fill="#fff">$</Label>
      </g>
      <g transform="translate(118 56)">
        <rect width={92} height={20} rx={10} fill="#fff" stroke={INK} strokeWidth={1.2} />
        <Label x={46} y={13} anchor="middle" size={6.5}>EIP-3009 · 1×</Label>
      </g>
      <Label x={164} y={128} anchor="middle" size={6.5} fill="#5B6B66">valid ≤ 10 min</Label>

      <g transform="translate(232 62)">
        <path d="M0 18 L8 0 H64 L72 18 Z" fill={WASH} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
        <rect x={4} y={18} width={64} height={52} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <rect x={26} y={42} width={20} height={28} fill={WASH} stroke={INK} strokeWidth={1.2} />
      </g>
      <Label x={268} y={152} anchor="middle" size={7}>Seller</Label>
      <g transform="translate(232 166)">
        <rect width={72} height={18} rx={9} fill={INK} />
        <Label x={36} y={12} anchor="middle" size={6.2} fill="#E6F4F1">Nonce used</Label>
      </g>
    </Frame>
  );
}

/** 06: three blocks within five minutes pause the task or cut off the seller. */
function Breaker() {
  return (
    <Frame>
      <line x1={18} y1={62} x2={178} y2={62} stroke={INK} strokeWidth={1.5} />
      {[46, 96, 146].map((x, i) => (
        <g key={x} transform={`translate(${x} 62)`}>
          <g className="lm-blink" style={t(i)}>
            <circle r={11} fill="#fff" stroke={RED} strokeWidth={1.8} />
            <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke={RED} strokeWidth={1.8} strokeLinecap="round" />
          </g>
        </g>
      ))}
      <path d="M34 86 v6 h124 v-6" fill="none" stroke={INK} strokeWidth={1.2} />
      <Label x={96} y={106} anchor="middle" size={6.5} fill="#5B6B66">3 blocks · 300 s</Label>

      <path d="M180 62 C206 62 206 64 222 64" stroke={TEAL} strokeWidth={1.8} fill="none" className="lm-flow" />
      <g transform="translate(222 34)">
        <rect width={84} height={60} rx={10} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <Label x={42} y={16} anchor="middle" size={6.5} fill={TEAL}>Task 1</Label>
        <rect x={20} y={26} width={44} height={20} rx={10} fill={WASH} stroke={INK} strokeWidth={1.2} />
        <circle cx={31} cy={36} r={7} fill={INK} className="lm-switch" />
        <Label x={42} y={56} anchor="middle" size={6}>Paused</Label>
      </g>

      <Label x={162} y={132} anchor="middle" size={6.5} fill="#5B6B66">or, when one seller repeats</Label>
      <g transform="translate(112 144)">
        <rect width={100} height={22} rx={11} fill="#fff" stroke={RED} strokeWidth={1.4} />
        <Label x={50} y={14.5} anchor="middle" size={7} fill={RED}>Seller blocked</Label>
      </g>
    </Frame>
  );
}

const ART = [Budget, Ask, Checks, Approve, PaidOnce, Breaker];

export function StepArt({ step }: { step: number }) {
  const Art = ART[step];
  return Art ? <Art /> : null;
}
