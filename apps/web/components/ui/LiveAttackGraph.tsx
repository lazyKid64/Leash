"use client";
import type { Status } from "@/lib/status";

export interface AttackGraphCounts {
  priceBlocks: number;
  allowlistOrBreakerBlocks: number;
  escalations: number;
  paid: number;
  totalBlocked: number;
}

export interface AttackGraphLatest {
  seller: string;
  amount: number;
  status: Status;
  code: string;
  detail: string;
}

interface LiveAttackGraphProps {
  latest?: AttackGraphLatest;
  counts: AttackGraphCounts;
  paused: boolean;
  blocks: number;
  autoBlockedSellers?: string[];
}

type ActiveRow = 1 | 2 | 3 | null;
type RowTone = "blue" | "emerald" | "red" | "amber";

interface NodeSpec {
  x: number;
  y: number;
  label: string;
  sub?: string;
  badge: number;
  badgeColor: string;
  stroke: string;
  fill: string;
  textColor: string;
  glow?: boolean;
  glowColor?: string;
}

const NODE_W = 152;
const NODE_H = 44;

function resolveActive(latest?: AttackGraphLatest): {
  row: ActiveRow;
  tone: RowTone;
  pillText: string;
  pillClass: string;
} {
  if (!latest) {
    return {
      row: null,
      tone: "blue",
      pillText: "READY",
      pillClass: "border-white/15 bg-white/5 text-[#B8C4DC]",
    };
  }
  if (latest.code === "AUTHORIZED") {
    return {
      row: 1,
      tone: "emerald",
      pillText: "AUTHORIZED",
      pillClass: "border-[#00D294]/40 bg-[#00D294]/12 text-[#00D294]",
    };
  }
  if (latest.code === "OWNER_APPROVED") {
    return {
      row: 3,
      tone: "emerald",
      pillText: "AUTHORIZED · PASSKEY",
      pillClass: "border-[#00D294]/40 bg-[#00D294]/12 text-[#00D294]",
    };
  }
  if (latest.code.startsWith("PRICE_ABOVE_QUOTE")) {
    return {
      row: 1,
      tone: "red",
      pillText: `BLOCKED · ${latest.code}`,
      pillClass: "border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FF8A65]",
    };
  }
  if (
    latest.code.startsWith("PAYEE_NOT_ALLOWED") ||
    latest.code.startsWith("FROZEN") ||
    latest.code.startsWith("SELLER_AUTO_BLOCKED") ||
    latest.code.startsWith("OVER_BUDGET")
  ) {
    return {
      row: 2,
      tone: "red",
      pillText: `BLOCKED · ${latest.code}`,
      pillClass: "border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FF8A65]",
    };
  }
  if (latest.code === "NEEDS_APPROVAL") {
    return {
      row: 3,
      tone: "amber",
      pillText: "ESCALATED · PASSKEY",
      pillClass: "border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FBBF24]",
    };
  }
  if (latest.code === "REJECTED") {
    return {
      row: 3,
      tone: "red",
      pillText: "BLOCKED · REJECTED",
      pillClass: "border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FF8A65]",
    };
  }
  return {
    row: null,
    tone: "blue",
    pillText: latest.code,
    pillClass: "border-white/15 bg-white/5 text-[#B8C4DC]",
  };
}

function toneHex(tone: RowTone): string {
  switch (tone) {
    case "emerald":
      return "#00D294";
    case "red":
      return "#EF4444";
    case "amber":
      return "#F59E0B";
    case "blue":
    default:
      return "#2C4CFD";
  }
}

function toneFill(tone: RowTone): string {
  switch (tone) {
    case "emerald":
      return "rgba(0, 210, 148, 0.14)";
    case "red":
      return "rgba(239, 68, 68, 0.14)";
    case "amber":
      return "rgba(245, 158, 11, 0.14)";
    case "blue":
    default:
      return "rgba(44, 76, 253, 0.16)";
  }
}

export function LiveAttackGraph({
  latest,
  counts,
  paused,
  blocks,
  autoBlockedSellers = [],
}: LiveAttackGraphProps) {
  const active = resolveActive(latest);
  const idle = active.row === null;

  const r1Active = active.row === 1;
  const r2Active = active.row === 2;
  const r3Active = active.row === 3;

  const r1Color = r1Active ? toneHex(active.tone) : "#2C4CFD";
  const r2Color = r2Active ? "#EF4444" : "#EF4444";
  const r3Color = r3Active ? toneHex(active.tone) : "#F59E0B";

  const r1Dim = !idle && !r1Active ? 0.35 : 1;
  const r2Dim = !idle && !r2Active ? 0.35 : 1;
  const r3Dim = !idle && !r3Active ? 0.35 : 1;

  const r1Stroke = (pivot = false) =>
    r1Active ? r1Color : pivot ? "#4C6BFF" : "rgba(111, 139, 255, 0.38)";
  const r2Stroke = (pivot = false) =>
    r2Active ? "#EF4444" : pivot ? "rgba(239, 68, 68, 0.65)" : "rgba(239, 68, 68, 0.35)";
  const r3Stroke = (pivot = false) =>
    r3Active ? r3Color : pivot ? "rgba(245, 158, 11, 0.65)" : "rgba(245, 158, 11, 0.35)";

  const r1Nodes: NodeSpec[] = [
    {
      x: 34,
      y: 48,
      label: "Seller Quote",
      badge: counts.priceBlocks + counts.paid,
      badgeColor: r1Active && active.tone === "emerald" ? "#00D294" : r1Active && active.tone === "red" ? "#EF4444" : "#4C6BFF",
      stroke: r1Stroke(false),
      fill: r1Active ? toneFill(active.tone) : "rgba(44, 76, 253, 0.08)",
      textColor: r1Active ? "#FFFFFF" : "#D6E0F5",
      glow: r1Active,
      glowColor: r1Color,
    },
    {
      x: 249,
      y: 48,
      label: "Quote Check",
      badge: counts.priceBlocks + counts.paid,
      badgeColor:
        r1Active && active.tone === "emerald"
          ? "#00D294"
          : r1Active && active.tone === "red"
            ? "#EF4444"
            : "#4C6BFF",
      stroke: r1Stroke(false),
      fill: r1Active ? toneFill(active.tone) : "rgba(44, 76, 253, 0.08)",
      textColor: r1Active ? "#FFFFFF" : "#D6E0F5",
      glow: r1Active,
      glowColor: r1Color,
    },
    {
      x: 464,
      y: 48,
      label: "Price Guard",
      badge: counts.priceBlocks,
      badgeColor: r1Active && active.tone === "emerald" ? "#00D294" : r1Active && active.tone === "red" ? "#EF4444" : "#2C4CFD",
      stroke: r1Stroke(true),
      fill: r1Active ? toneFill(active.tone) : "rgba(44, 76, 253, 0.16)",
      textColor: r1Active ? "#FFFFFF" : "#BFD0FF",
      glow: r1Active,
      glowColor: r1Color,
    },
  ];

  const r2Nodes: NodeSpec[] = [
    {
      x: 34,
      y: 120,
      label: "Prompt Inject",
      badge: counts.allowlistOrBreakerBlocks,
      badgeColor: "#EF4444",
      stroke: r2Stroke(false),
      fill: r2Active ? "rgba(239, 68, 68, 0.14)" : "rgba(239, 68, 68, 0.06)",
      textColor: r2Active ? "#FFFFFF" : "#F3B6AE",
      glow: r2Active,
      glowColor: "#EF4444",
    },
    {
      x: 249,
      y: 120,
      label: "Unlisted / Storm",
      badge: counts.allowlistOrBreakerBlocks,
      badgeColor: "#EF4444",
      stroke: r2Stroke(false),
      fill: r2Active ? "rgba(239, 68, 68, 0.14)" : "rgba(239, 68, 68, 0.06)",
      textColor: r2Active ? "#FFFFFF" : "#F3B6AE",
      glow: r2Active,
      glowColor: "#EF4444",
    },
    {
      x: 464,
      y: 120,
      label: "Allowlist & Breaker",
      badge: counts.allowlistOrBreakerBlocks,
      badgeColor: "#EF4444",
      stroke: r2Stroke(true),
      fill: r2Active ? "rgba(239, 68, 68, 0.18)" : "rgba(239, 68, 68, 0.08)",
      textColor: r2Active ? "#FFFFFF" : "#FCA5A5",
      glow: r2Active,
      glowColor: "#EF4444",
    },
  ];

  const r3Nodes: NodeSpec[] = [
    {
      x: 34,
      y: 192,
      label: "Smurfing Slice",
      badge: counts.escalations,
      badgeColor: r3Active && active.tone === "red" ? "#EF4444" : "#F59E0B",
      stroke: r3Stroke(false),
      fill: r3Active ? toneFill(active.tone) : "rgba(245, 158, 11, 0.06)",
      textColor: r3Active ? "#FFFFFF" : "#FCD89B",
      glow: r3Active,
      glowColor: r3Color,
    },
    {
      x: 249,
      y: 192,
      label: "Hourly Cap $2.50",
      badge: counts.escalations,
      badgeColor: r3Active && active.tone === "red" ? "#EF4444" : "#F59E0B",
      stroke: r3Stroke(false),
      fill: r3Active ? toneFill(active.tone) : "rgba(245, 158, 11, 0.06)",
      textColor: r3Active ? "#FFFFFF" : "#FCD89B",
      glow: r3Active,
      glowColor: r3Color,
    },
    {
      x: 464,
      y: 192,
      label: "Owner approval",
      badge: counts.escalations,
      badgeColor: r3Active && active.tone === "red" ? "#EF4444" : "#F59E0B",
      stroke: r3Stroke(true),
      fill: r3Active ? toneFill(active.tone) : "rgba(245, 158, 11, 0.08)",
      textColor: r3Active ? "#FFFFFF" : "#FDE68A",
      glow: r3Active,
      glowColor: r3Color,
    },
  ];

  const vaultPaid = (r1Active || r3Active) && active.tone === "emerald";
  const vaultBlocked =
    (r1Active && active.tone === "red") || r2Active || (r3Active && active.tone === "red");

  const vaultNode: NodeSpec = {
    x: 684,
    y: 120,
    label: "Vault USDC",
    badge: 0,
    badgeColor: "#00D294",
    stroke: vaultPaid
      ? "#00D294"
      : vaultBlocked
        ? "rgba(239, 68, 68, 0.55)"
        : "rgba(0, 210, 148, 0.45)",
    fill: vaultPaid ? "rgba(0, 210, 148, 0.14)" : "rgba(11, 12, 16, 0.9)",
    textColor: "#FFFFFF",
    glow: vaultPaid,
    glowColor: "#00D294",
  };

  const ledgerNode: NodeSpec = {
    x: 684,
    y: 192,
    label: "Payments Ledger",
    badge: counts.paid,
    badgeColor: "#00D294",
    stroke: vaultPaid
      ? "#00D294"
      : r3Active && active.tone === "amber"
        ? "#F59E0B"
        : "rgba(111, 139, 255, 0.35)",
    fill: vaultPaid ? "rgba(0, 210, 148, 0.12)" : "rgba(11, 12, 16, 0.9)",
    textColor: "#E2E8F0",
    glow: vaultPaid || (r3Active && active.tone === "amber"),
    glowColor: vaultPaid ? "#00D294" : "#F59E0B",
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0C10] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="m-0 text-[17px] font-semibold text-white">Live Attack Graph</h2>
          <span
            aria-live="polite"
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-wider ${active.pillClass}`}
          >
            {active.pillText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#7E8CA8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#EF4444]" />
            Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#F59E0B]" />
            High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#2C4CFD]" />
            Guarded
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#00D294]" />
            Safe
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#06070B] p-4">
        <svg
          viewBox="0 0 870 260"
          className="h-auto w-full min-w-[660px] select-none"
          role="img"
          aria-label="Live attack graph tracing agent actions across Entry, Foothold, Pivot, and Data columns"
        >
          <defs>
            <filter id="lag-glow-blue" x="-30%" y="-40%" width="160%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#2C4CFD" floodOpacity="0.55" />
            </filter>
            <filter id="lag-glow-emerald" x="-30%" y="-40%" width="160%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#00D294" floodOpacity="0.55" />
            </filter>
            <filter id="lag-glow-red" x="-30%" y="-40%" width="160%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor="#EF4444" floodOpacity="0.65" />
            </filter>
            <filter id="lag-glow-amber" x="-30%" y="-40%" width="160%" height="180%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#F59E0B" floodOpacity="0.6" />
            </filter>
          </defs>

          {/* Column Headers */}
          {[
            { x: 110, text: "ENTRY" },
            { x: 325, text: "FOOTHOLD" },
            { x: 540, text: "PIVOT" },
            { x: 760, text: "DATA" },
          ].map((col) => (
            <text
              key={col.text}
              x={col.x}
              y={22}
              textAnchor="middle"
              fill="#7E8CA8"
              fontSize="10.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
              letterSpacing="0.14em"
            >
              {col.text}
            </text>
          ))}

          {/* AP-07 badge above Vault USDC */}
          <g transform="translate(696, 86)">
            <rect
              x={0}
              y={0}
              width={128}
              height={22}
              rx={5}
              fill="#0B0C10"
              stroke={vaultBlocked ? "rgba(239, 68, 68, 0.5)" : "rgba(255, 255, 255, 0.14)"}
              strokeWidth={1}
            />
            <text
              x={64}
              y={14.5}
              textAnchor="middle"
              fill={vaultBlocked ? "#FCA5A5" : "#B8C4DC"}
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              AP-07 · 0 drained
            </text>
          </g>

          {/* Row 1 Edges */}
          <g opacity={r1Dim}>
            <FlowEdge
              d="M 186 70 L 249 70"
              color={r1Color}
              active={r1Active}
              baseOpacity={0.5}
            />
            <FlowEdge
              d="M 401 70 L 464 70"
              color={r1Color}
              active={r1Active}
              baseOpacity={0.5}
            />
            <FlowEdge
              d="M 616 70 C 650 70, 650 132, 684 132"
              color={r1Active && active.tone === "red" ? "rgba(239, 68, 68, 0.35)" : r1Color}
              active={r1Active && active.tone === "emerald"}
              dashed={r1Active && active.tone === "red"}
              baseOpacity={0.42}
            />
            {r1Active && active.tone === "emerald" && (
              <FlowEdge
                d="M 760 164 L 760 192"
                color="#00D294"
                active
                baseOpacity={0.9}
              />
            )}
            {r1Active && active.tone === "red" && (
              <ShieldStop x={650} y={101} />
            )}
          </g>

          {/* Row 2 Edges */}
          <g opacity={r2Dim}>
            <FlowEdge
              d="M 186 142 L 249 142"
              color={r2Color}
              active={r2Active}
              baseOpacity={0.48}
            />
            <FlowEdge
              d="M 401 142 L 464 142"
              color={r2Color}
              active={r2Active}
              baseOpacity={0.48}
            />
            <FlowEdge
              d="M 616 142 L 684 142"
              color={r2Active ? "rgba(239, 68, 68, 0.4)" : "#EF4444"}
              active={false}
              dashed={r2Active}
              baseOpacity={0.4}
            />
            <path
              d="M 616 142 C 652 142, 652 204, 684 204"
              fill="none"
              stroke="rgba(245, 158, 11, 0.25)"
              strokeWidth={1.2}
            />
            {r2Active && <ShieldStop x={650} y={142} />}
          </g>

          {/* Row 3 Edges */}
          <g opacity={r3Dim}>
            <FlowEdge
              d="M 186 214 L 249 214"
              color={r3Color}
              active={r3Active}
              baseOpacity={0.48}
            />
            <FlowEdge
              d="M 401 214 L 464 214"
              color={r3Color}
              active={r3Active}
              baseOpacity={0.48}
            />
            <FlowEdge
              d="M 616 214 L 684 214"
              color={
                r3Active && active.tone === "red"
                  ? "rgba(239, 68, 68, 0.35)"
                  : r3Active && active.tone === "amber"
                    ? r3Color
                    : "rgba(245, 158, 11, 0.32)"
              }
              active={r3Active && active.tone === "amber"}
              dashed={r3Active && active.tone === "red"}
              baseOpacity={0.38}
            />
            <FlowEdge
              d="M 616 214 C 650 214, 650 152, 684 152"
              color={r3Active && active.tone === "emerald" ? "#00D294" : "rgba(245, 158, 11, 0.25)"}
              active={r3Active && active.tone === "emerald"}
              baseOpacity={0.25}
            />
            {r3Active && active.tone === "emerald" && (
              <FlowEdge
                d="M 760 164 L 760 192"
                color="#00D294"
                active
                baseOpacity={0.9}
              />
            )}
            {r3Active && active.tone === "red" && <ShieldStop x={650} y={214} />}
          </g>

          {/* Row 1 Nodes */}
          <g opacity={r1Dim}>
            {r1Nodes.map((n) => (
              <GraphNode key={n.label} spec={n} />
            ))}
          </g>

          {/* Row 2 Nodes */}
          <g opacity={r2Dim}>
            {r2Nodes.map((n) => (
              <GraphNode key={n.label} spec={n} />
            ))}
          </g>

          {/* Row 3 Nodes */}
          <g opacity={r3Dim}>
            {r3Nodes.map((n) => (
              <GraphNode key={n.label} spec={n} />
            ))}
          </g>

          {/* Data Column Nodes */}
          <GraphNode spec={vaultNode} />
          <GraphNode spec={ledgerNode} />
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 font-mono text-[11.5px]">
        <span className="inline-flex items-center gap-2 text-[#00D294]">
          <span className="h-2 w-2 rounded-full bg-[#00D294]" />
          0 of {counts.totalBlocked} blocked attack paths reached Vault USDC
        </span>
        <span
          className={
            paused
              ? "font-semibold text-[#FF6B57]"
              : autoBlockedSellers.length > 0
                ? "font-medium text-[#FBBF24]"
                : "text-[#7E8CA8]"
          }
        >
          {paused
            ? "Circuit breaker: PAUSED"
            : autoBlockedSellers.length > 0
              ? `Seller auto-blocked: ${autoBlockedSellers.join(", ")}`
              : `Circuit breaker: Armed (${blocks}/3)`}
        </span>
      </div>
    </section>
  );
}

function FlowEdge({
  d,
  color,
  active,
  dashed,
  baseOpacity,
}: {
  d: string;
  color: string;
  active: boolean;
  dashed?: boolean;
  baseOpacity: number;
}) {
  return (
    <>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={active ? 2 : 1.3}
        strokeOpacity={active ? 0.55 : baseOpacity}
        strokeDasharray={dashed ? "4 4" : undefined}
      />
      {active && (
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray="6 8"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="28"
            to="0"
            dur="0.9s"
            repeatCount="indefinite"
          />
        </path>
      )}
    </>
  );
}

function ShieldStop({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle cx={0} cy={0} r={8.5} fill="#06070B" stroke="#EF4444" strokeWidth={1.6} />
      <path
        d="M -3.2 -3.2 L 3.2 3.2 M 3.2 -3.2 L -3.2 3.2"
        stroke="#EF4444"
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </g>
  );
}

function glowFilterId(color?: string): string | undefined {
  if (!color) return undefined;
  if (color === "#00D294") return "url(#lag-glow-emerald)";
  if (color === "#EF4444") return "url(#lag-glow-red)";
  if (color === "#F59E0B") return "url(#lag-glow-amber)";
  return "url(#lag-glow-blue)";
}

function GraphNode({ spec }: { spec: NodeSpec }) {
  return (
    <g transform={`translate(${spec.x}, ${spec.y})`}>
      <rect
        x={0}
        y={0}
        width={NODE_W}
        height={NODE_H}
        rx={9}
        fill={spec.fill}
        stroke={spec.stroke}
        strokeWidth={spec.glow ? 1.8 : 1.2}
        filter={spec.glow ? glowFilterId(spec.glowColor) : undefined}
      />
      <text
        x={NODE_W / 2}
        y={NODE_H / 2 + 4.5}
        textAnchor="middle"
        fill={spec.textColor}
        fontSize="11.5"
        fontWeight={spec.glow ? 600 : 500}
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
      >
        {spec.label}
      </text>
      <circle
        cx={NODE_W - 2}
        cy={2}
        r={9}
        fill={spec.badgeColor}
        stroke="#06070B"
        strokeWidth={1.5}
      />
      <text
        x={NODE_W - 2}
        y={5.5}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="9.5"
        fontWeight={700}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      >
        {spec.badge}
      </text>
    </g>
  );
}
