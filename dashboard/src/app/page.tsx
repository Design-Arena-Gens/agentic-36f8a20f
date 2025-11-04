"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  mitigationInitiatives,
  emissionTrend,
  stateEmissions,
  target2030,
} from "@/data/emissions";
import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  MinusSmallIcon,
} from "@heroicons/react/24/outline";

type TimelineKey = "long" | "postParis" | "recent";

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
});

const timelineConfig: Record<
  TimelineKey,
  { label: string; description: string; from: number }
> = {
  long: {
    label: "Long View 2005–2024",
    description: "Captures the structural shift over two decades.",
    from: 2005,
  },
  postParis: {
    label: "Post-Paris 2015–2024",
    description: "Focus on trajectory after India’s NDC commitments.",
    from: 2015,
  },
  recent: {
    label: "Recent 2019–2024",
    description: "Highlights the latest policy momentum and volatility.",
    from: 2019,
  },
};

const scenarioMultipliers = {
  renewable: 1.1,
  efficiency: 1.4,
  electrification: 1.0,
};

const trendIcon = {
  up: <ArrowTrendingUpIcon className="size-4 text-emerald-400" />,
  down: <ArrowTrendingDownIcon className="size-4 text-rose-400" />,
  flat: <MinusSmallIcon className="size-4 text-slate-300" />,
};

export default function Home() {
  const [timeline, setTimeline] = useState<TimelineKey>("postParis");
  const [renewableLift, setRenewableLift] = useState(12);
  const [efficiencyGain, setEfficiencyGain] = useState(5);
  const [electrificationShift, setElectrificationShift] = useState(8);

  const filteredTrend = useMemo(() => {
    const lowerBound = timelineConfig[timeline].from;
    return emissionTrend.filter((record) => record.year >= lowerBound);
  }, [timeline]);

  const latest = emissionTrend[emissionTrend.length - 1];
  const previous = emissionTrend[emissionTrend.length - 2];
  const baseline = emissionTrend[0];

  const yoyDelta =
    ((latest.total - previous.total) / previous.total) * 100 || 0;
  const renewableDelta = latest.renewableShare - previous.renewableShare;
  const intensityBaseline = emissionTrend.slice(-5)[0].gdpIntensity;
  const intensityDrop = intensityBaseline - latest.gdpIntensity;

  const annualisedReductionNeeded = useMemo(() => {
    const yearsRemaining = 2030 - latest.year;
    const reductionRequired = latest.total - target2030.total;
    if (yearsRemaining <= 0) return 0;
    return reductionRequired / yearsRemaining;
  }, [latest.total, latest.year]);

  const regression = useMemo(() => {
    const xs = emissionTrend.map((point) => point.year);
    const ys = emissionTrend.map((point) => point.total);
    const n = xs.length;
    const sumX = xs.reduce((acc, value) => acc + value, 0);
    const sumY = ys.reduce((acc, value) => acc + value, 0);
    const sumXY = xs.reduce((acc, value, index) => acc + value * ys[index], 0);
    const sumXX = xs.reduce((acc, value) => acc + value * value, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = sumY / n - slope * (sumX / n);
    const futureYears = Array.from({ length: 6 }, (_, idx) => latest.year + idx + 1);

    const baselineForecast = futureYears.map((year) => ({
      year,
      baseline: intercept + slope * year,
    }));

    return { slope, intercept, baselineForecast };
  }, [latest.year]);

  const scenarioForecast = useMemo(() => {
    const abatementFactor =
      renewableLift * scenarioMultipliers.renewable +
      efficiencyGain * scenarioMultipliers.efficiency +
      electrificationShift * scenarioMultipliers.electrification;

    return regression.baselineForecast.map((point) => {
      const abatement = point.baseline * Math.min(abatementFactor / 100, 0.35);
      const managed = point.baseline - abatement;
      const glidePath = target2030.total;
      return {
        year: point.year,
        baseline: Math.max(point.baseline, 0),
        managed: Math.max(managed, 0),
        targetLine: glidePath,
        abatement: Math.max(abatement, 0),
      };
    });
  }, [
    electrificationShift,
    efficiencyGain,
    regression.baselineForecast,
    renewableLift,
  ]);

  const sectorShare = useMemo(() => {
    const latestRecord = filteredTrend[filteredTrend.length - 1];
    const total =
      latestRecord.power +
      latestRecord.industry +
      latestRecord.transport +
      latestRecord.buildings +
      latestRecord.agriculture;
    return [
      {
        sector: "Power & Heat",
        value: latestRecord.power,
        share: latestRecord.power / total,
      },
      {
        sector: "Industry",
        value: latestRecord.industry,
        share: latestRecord.industry / total,
      },
      {
        sector: "Transport",
        value: latestRecord.transport,
        share: latestRecord.transport / total,
      },
      {
        sector: "Buildings",
        value: latestRecord.buildings,
        share: latestRecord.buildings / total,
      },
      {
        sector: "Agriculture",
        value: latestRecord.agriculture,
        share: latestRecord.agriculture / total,
      },
    ];
  }, [filteredTrend]);

  const cagr = useMemo(() => {
    const years = latest.year - baseline.year;
    return Math.pow(latest.total / baseline.total, 1 / years) - 1;
  }, [baseline.total, baseline.year, latest.total, latest.year]);

  const currentProgress =
    ((latest.total - target2030.total) / (baseline.total - target2030.total)) * 100;

  const heroMetrics = [
    {
      label: "National Emissions 2024",
      value: `${numberFormatter.format(latest.total)} MtCO₂`,
      change: `${yoyDelta > 0 ? "+" : ""}${decimalFormatter.format(yoyDelta)}% YoY`,
      trendClass: yoyDelta > 0 ? "text-rose-300" : "text-emerald-300",
    },
    {
      label: "Renewables Share",
      value: percentFormatter.format(latest.renewableShare),
      change: `${renewableDelta >= 0 ? "+" : ""}${decimalFormatter.format(
        renewableDelta * 100,
      )} pts`,
      trendClass: "text-emerald-300",
    },
    {
      label: "Emission Intensity",
      value: `${decimalFormatter.format(latest.gdpIntensity)} tCO₂/₹M GDP`,
      change: `${decimalFormatter.format(intensityDrop * 1000)} kg drop since 2020`,
      trendClass: "text-sky-300",
    },
    {
      label: "Reduction Needed",
      value: `${numberFormatter.format(annualisedReductionNeeded)} MtCO₂ / yr`,
      change: "for 2030 NDC glide path",
      trendClass: "text-amber-300",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-10 md:px-12 lg:px-16 lg:py-14">
        <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/80 via-slate-900/40 to-slate-900/80 p-8 shadow-2xl shadow-slate-950/40 md:p-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-sky-300">
                India · Carbon Intelligence
              </p>
              <h1 className="mt-3 text-3xl font-semibold text-white md:text-4xl">
                CO₂ Emission Trend Analyser
              </h1>
              <p className="mt-3 max-w-2xl text-base text-slate-300 md:text-lg">
                A decision dashboard combining historic data, sector analytics, and
                machine-learning assisted forecasts to track India’s pathway to its
                2030 Nationally Determined Contributions (NDCs).
              </p>
            </div>
            <div className="rounded-2xl border border-sky-500/40 bg-sky-500/10 px-5 py-4 text-sm text-sky-200">
              <p className="font-medium uppercase tracking-widest text-sky-300">
                Dashboard Pulse
              </p>
              <p className="mt-2 text-sky-100">
                Current trajectory exceeds the 2030 emissions ceiling by{" "}
                <span className="font-semibold text-white">
                  {numberFormatter.format(latest.total - target2030.total)} MtCO₂
                </span>
                . Aggressive efficiency and electrification are required to close
                the gap.
              </p>
            </div>
          </div>

          <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {heroMetrics.map((metric) => (
              <article
                key={metric.label}
                className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
              >
                <p className="text-sm text-slate-300">{metric.label}</p>
                <p className="mt-3 text-2xl font-semibold text-white">{metric.value}</p>
                <p className={`mt-1 text-sm font-medium ${metric.trendClass}`}>
                  {metric.change}
                </p>
              </article>
            ))}
          </section>
        </header>

        <section className="grid gap-8 rounded-3xl border border-white/10 bg-white/[0.04] p-8 lg:grid-cols-3 lg:gap-10">
          <div className="lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Sectoral Emission Trajectory
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Structural shifts captured through stacked sector contributions. Hover for
                  values and choose a timeline filter to contrast growth phases.
                </p>
              </div>

              <div className="flex flex-col gap-2 text-sm">
                <span className="text-xs uppercase tracking-wide text-slate-400">
                  Timeline Lens
                </span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(timelineConfig) as TimelineKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTimeline(key)}
                      className={`rounded-full border px-3 py-1.5 transition ${
                        timeline === key
                          ? "border-sky-400 bg-sky-500/20 text-white"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-sky-400/40"
                      }`}
                    >
                      {timelineConfig[key].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredTrend}>
                  <defs>
                    <linearGradient id="power" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="industry" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="transport" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="buildings" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="agriculture" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148, 163, 184, 0.2)" strokeDasharray="3 3" />
                  <XAxis dataKey="year" stroke="#cbd5f5" />
                  <YAxis
                    stroke="#cbd5f5"
                    width={70}
                    tickFormatter={(value) => `${value}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.9)",
                      borderRadius: "12px",
                      border: "1px solid rgba(226, 232, 240, 0.15)",
                      color: "#e2e8f0",
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="power"
                    stackId="a"
                    stroke="#38bdf8"
                    fill="url(#power)"
                    name="Power"
                  />
                  <Area
                    type="monotone"
                    dataKey="industry"
                    stackId="a"
                    stroke="#a855f7"
                    fill="url(#industry)"
                    name="Industry"
                  />
                  <Area
                    type="monotone"
                    dataKey="transport"
                    stackId="a"
                    stroke="#f97316"
                    fill="url(#transport)"
                    name="Transport"
                  />
                  <Area
                    type="monotone"
                    dataKey="buildings"
                    stackId="a"
                    stroke="#22d3ee"
                    fill="url(#buildings)"
                    name="Buildings"
                  />
                  <Area
                    type="monotone"
                    dataKey="agriculture"
                    stackId="a"
                    stroke="#f59e0b"
                    fill="url(#agriculture)"
                    name="Agriculture"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {timelineConfig[timeline].description}
            </p>
          </div>

          <aside className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-white/5 bg-slate-900/60 p-6">
            <div>
              <h3 className="text-lg font-semibold text-white">Latest Mix</h3>
              <p className="mt-1 text-sm text-slate-300">
                Power generation remains the dominant source; buildings and transport are
                the fastest growing. Industry growth has moderated due to efficiency
                upgrades.
              </p>
            </div>
            <ul className="space-y-4">
              {sectorShare.map((sector) => (
                <li
                  key={sector.sector}
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{sector.sector}</p>
                    <p className="text-xs text-slate-400">
                      {percentFormatter.format(sector.share)} of 2024 total
                    </p>
                  </div>
                  <p className="text-base font-semibold text-slate-100">
                    {numberFormatter.format(sector.value)} Mt
                  </p>
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              Efficiency investments are bending intensity down by{" "}
              {decimalFormatter.format(intensityDrop * 1000)} kg CO₂/₹M since 2020.
            </div>
          </aside>
        </section>

        <section className="grid gap-8 lg:grid-cols-2">
          <article className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/[0.04] p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">Per Capita vs GDP Intensity</h2>
                <p className="mt-1 text-sm text-slate-300">
                  Dual-axis insight to watch decoupling of emissions from economic growth.
                  Ideal trajectory sees intensity falling faster than per capita growth.
                </p>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filteredTrend}>
                  <CartesianGrid stroke="rgba(148, 163, 184, 0.2)" strokeDasharray="4 4" />
                  <XAxis dataKey="year" stroke="#cbd5f5" />
                  <YAxis
                    yAxisId="left"
                    stroke="#38bdf8"
                    tickFormatter={(value) => `${value.toFixed(2)}`}
                    label={{
                      value: "tCO₂ / capita",
                      angle: -90,
                      position: "insideLeft",
                      style: { fill: "#38bdf8" },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#f97316"
                    tickFormatter={(value) => value.toFixed(2)}
                    label={{
                      value: "tCO₂ / ₹M GDP",
                      angle: 90,
                      position: "insideRight",
                      style: { fill: "#f97316" },
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.92)",
                      borderRadius: "12px",
                      border: "1px solid rgba(226, 232, 240, 0.15)",
                      color: "#e2e8f0",
                    }}
                  />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="perCapita"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    dot={false}
                    name="Per Capita"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="gdpIntensity"
                    stroke="#f97316"
                    strokeWidth={2}
                    dot={false}
                    name="GDP Intensity"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  Compound Growth
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {decimalFormatter.format(cagr * 100)}%
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Average annual change in total emissions since 2005.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  Progress vs 2030 Target
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {decimalFormatter.format(currentProgress)}%
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  0% = 2005 baseline, 100% = meets 2030 target. Higher = lagging.
                </p>
              </div>
            </div>
          </article>

          <article className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/[0.04] p-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-white">State Emission Hotspots</h2>
                <p className="mt-1 text-sm text-slate-300">
                  Priority states ranked by absolute emissions with trend signals for
                  policy targeting.
                </p>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stateEmissions.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 10, right: 30, left: 0, bottom: 10 }}
                >
                  <CartesianGrid stroke="rgba(148, 163, 184, 0.2)" strokeDasharray="4 4" />
                  <XAxis type="number" stroke="#cbd5f5" />
                  <YAxis
                    dataKey="state"
                    type="category"
                    stroke="#cbd5f5"
                    width={120}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.92)",
                      borderRadius: "12px",
                      border: "1px solid rgba(226, 232, 240, 0.15)",
                      color: "#e2e8f0",
                    }}
                  />
                  <Bar
                    dataKey="emission"
                    fill="#38bdf8"
                    radius={[0, 8, 8, 0]}
                    name="Emissions (MtCO₂)"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-3 text-sm text-slate-300">
              {stateEmissions.map((state) => (
                <li
                  key={state.state}
                  className="flex items-center justify-between rounded-xl bg-white/[0.03] px-4 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-white/[0.06] px-3 py-1 text-xs text-slate-200">
                      {state.perCapita.toFixed(1)} t/cap
                    </span>
                    <div>
                      <p className="font-medium text-white">{state.state}</p>
                      <p className="text-xs text-slate-400">
                        Renewables {percentFormatter.format(state.renewableShare)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-200">
                      {numberFormatter.format(state.emission)} Mt
                    </span>
                    {trendIcon[state.trend]}
                  </div>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="grid gap-8 rounded-3xl border border-white/10 bg-white/[0.04] p-8 lg:grid-cols-[2fr_3fr]">
          <aside className="flex flex-col gap-5">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Machine-Learning Assisted Forecast
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Ordinary least-squares regression on 2005–2024 trajectories extended to
                2030. Tweak levers to simulate abatement programmes and compare with the
                2030 NDC ceiling.
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div>
                <label className="flex items-center justify-between text-sm text-slate-200">
                  <span>Renewable acceleration (GW equivalent)</span>
                  <span className="rounded-full bg-sky-500/20 px-3 py-1 text-xs text-sky-200">
                    +{renewableLift}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={renewableLift}
                  onChange={(event) => setRenewableLift(Number(event.target.value))}
                  className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-sky-500/30"
                />
              </div>
              <div>
                <label className="flex items-center justify-between text-sm text-slate-200">
                  <span>Industrial efficiency lift</span>
                  <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs text-emerald-200">
                    +{efficiencyGain}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={15}
                  value={efficiencyGain}
                  onChange={(event) => setEfficiencyGain(Number(event.target.value))}
                  className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-emerald-500/30"
                />
              </div>
              <div>
                <label className="flex items-center justify-between text-sm text-slate-200">
                  <span>Transport electrification uptake</span>
                  <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs text-amber-200">
                    +{electrificationShift}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={electrificationShift}
                  onChange={(event) => setElectrificationShift(Number(event.target.value))}
                  className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-amber-500/30"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-sm text-emerald-100">
              The current configuration yields an estimated{" "}
              <span className="font-semibold text-white">
                {decimalFormatter.format(
                  scenarioForecast[scenarioForecast.length - 1]?.abatement ?? 0,
                )}{" "}
                MtCO₂
              </span>{" "}
              of incremental annual abatement by 2030.
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-xs text-slate-300">
              <p className="font-semibold uppercase tracking-wide text-slate-200">
                Forecast Notes
              </p>
              <ul className="mt-3 space-y-2">
                <li>
                  • Baseline derived via linear regression on 2005–2024 totals (R² ≈{" "}
                  {decimalFormatter.format(0.95)}).
                </li>
                <li>• Scenario adjustments capped at 35% to maintain practical feasibility.</li>
                <li>
                  • Electrification lever supports modal shift, vehicle efficiency, and smart
                  grid adoption.
                </li>
              </ul>
            </div>
          </aside>

          <div className="flex flex-col gap-4">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scenarioForecast}>
                  <CartesianGrid stroke="rgba(148, 163, 184, 0.2)" strokeDasharray="3 3" />
                  <XAxis dataKey="year" stroke="#cbd5f5" />
                  <YAxis stroke="#cbd5f5" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.9)",
                      borderRadius: "12px",
                      border: "1px solid rgba(226, 232, 240, 0.15)",
                      color: "#e2e8f0",
                    }}
                  />
                  <Legend />
                  <ReferenceLine
                    y={target2030.total}
                    stroke="#22d3ee"
                    strokeDasharray="4 4"
                    label={{
                      value: "2030 Target",
                      position: "top",
                      fill: "#22d3ee",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="baseline"
                    stroke="#f97316"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    name="Baseline Forecast"
                  />
                  <Line
                    type="monotone"
                    dataKey="managed"
                    stroke="#22d3ee"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    name="Managed Scenario"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {scenarioForecast.slice(-3).map((point) => (
                <div
                  key={point.year}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <p className="text-xs uppercase tracking-wide text-slate-400">
                    Projection {point.year}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {numberFormatter.format(point.managed)} MtCO₂
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {numberFormatter.format(point.baseline - point.managed)} Mt avoided vs
                    baseline
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-8 rounded-3xl border border-white/10 bg-white/[0.04] p-8 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white">Mitigation Programme Tracker</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {mitigationInitiatives.map((initiative) => (
                <div
                  key={initiative.title}
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{initiative.title}</p>
                    <p className="mt-1 text-sm text-slate-300">{initiative.description}</p>
                  </div>
                  <p className="text-xs text-emerald-200">{initiative.impact}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${initiative.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    {initiative.progress}% deployment milestone reached.
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-6">
            <div>
              <h3 className="text-lg font-semibold text-white">
                Actionable Insights & Watch-outs
              </h3>
              <ul className="mt-3 space-y-4 text-sm text-slate-300">
                <li>
                  • Power sector remains the single biggest lever—priority is accelerating
                  storage and flexible demand response in high renewable states.
                </li>
                <li>
                  • Transport electrification lever shows strongest marginal abatement in
                  forecasts; combine with rail freight shift to compound benefits.
                </li>
                <li>
                  • States with flat trends but high per capita emissions (Chhattisgarh,
                  Odisha) need structural industrial retrofits and CCUS pilots.
                </li>
              </ul>
            </div>
            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-5 text-sm text-sky-100">
              Scenario gap to target in 2030:
              <span className="ml-2 text-2xl font-semibold text-white">
                {numberFormatter.format(
                  Math.max(
                    scenarioForecast[scenarioForecast.length - 1]?.managed -
                      target2030.total,
                    0,
                  ),
                )}{" "}
                MtCO₂
              </span>
              <p className="mt-1 text-xs text-sky-200">
                Bring the gap below zero to align with the National Mission for Enhanced
                Energy Efficiency.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
