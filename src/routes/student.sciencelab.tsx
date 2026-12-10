import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Search,
  Atom,
  FlaskConical,
  Dna,
  Binary,
  Layers,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Zap,
  Sliders,
  X,
  Gauge,
  Info,
} from "lucide-react";

export const Route = createFileRoute("/student/sciencelab")({
  component: ScienceLabPage,
  head: () => ({
    meta: [
      { title: "3D Science Lab — Vertex Junior Academy" },
      { name: "description", content: "Interactive Virtual Science Laboratory for Students" },
    ],
  }),
});

interface Experiment {
  id: string;
  title: string;
  category: "physics" | "chemistry" | "biology" | "math";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  icon: string;
  color: string;
  topics: string[];
}

const EXPERIMENTS: Experiment[] = [
  {
    id: "pendulum",
    title: "Simple Pendulum (सरल लोलक)",
    category: "physics",
    difficulty: "Beginner",
    description: "लंबाई, द्रव्यमान और गुरुत्वाकर्षण बदलकर पेंडुलम के दोलन, गतिज ऊर्जा और स्थितिज ऊर्जा का लाइव अध्ययन करें।",
    icon: "🔄",
    color: "#3b82f6",
    topics: ["Oscillation", "Period", "Gravity", "Kinetic Energy"],
  },
  {
    id: "projectile-motion",
    title: "Projectile Motion (प्रक्षेप्य गति)",
    category: "physics",
    difficulty: "Beginner",
    description: "विभिन्न कोणों और गति पर तोप का गोला दागकर परवलयाकार प्रक्षेप्य पथ का अध्ययन करें।",
    icon: "🎯",
    color: "#3b82f6",
    topics: ["Trajectory", "Range", "Velocity", "Gravity"],
  },
  {
    id: "ohms-law",
    title: "Ohm's Law & Circuit (ओम का नियम)",
    category: "physics",
    difficulty: "Beginner",
    description: "वोल्टेज और प्रतिरोध बदलकर परिपथ में बहने वाली विद्युत धारा (I = V/R) का प्रत्यक्ष परीक्षण करें।",
    icon: "⚡",
    color: "#3b82f6",
    topics: ["Voltage", "Current", "Resistance", "V=IR"],
  },
  {
    id: "wave-interference",
    title: "Wave Interference (तरंग व्यतिकरण)",
    category: "physics",
    difficulty: "Intermediate",
    description: "दो तरंग स्रोतों से बनने वाले संपोषी और विनाशी व्यतिकरण तरंग पैटर्न को देखें।",
    icon: "〰️",
    color: "#3b82f6",
    topics: ["Frequency", "Wavelength", "Constructive", "Destructive"],
  },
  {
    id: "acid-base-reactions",
    title: "Acid-Base Titration (अम्ल-क्षार टाइट्रेशन)",
    category: "chemistry",
    difficulty: "Intermediate",
    description: "HCl और NaOH को मिलाकर pH स्तर और इंडिकेटर रंग परिवर्तन का लाइव निरीक्षण करें।",
    icon: "🧪",
    color: "#ec4899",
    topics: ["pH Scale", "Neutralization", "Titration", "Indicators"],
  },
  {
    id: "dna-replication",
    title: "DNA Double Helix (डीएनए प्रतिकृति)",
    category: "biology",
    difficulty: "Intermediate",
    description: "डीएनए की दोहरी कुंडलित संरचना और Adenine-Thymine, Cytosine-Guanine बेस पेयरिंग को समझें।",
    icon: "🧬",
    color: "#10b981",
    topics: ["Nucleotides", "Base Pairs", "Helix", "Genetics"],
  },
];

const GRAVITY_PRESETS = [
  { label: "Earth 🌍", value: 9.81 },
  { label: "Moon 🌙", value: 1.62 },
  { label: "Mars 🔴", value: 3.72 },
  { label: "Jupiter 🟠", value: 24.79 },
];

/**
 * Interactive Pendulum Canvas Simulator Component
 */
function PendulumSimulator() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Physics states
  const [length, setLength] = useState<number>(2.0); // meters (visual scale)
  const [gravity, setGravity] = useState<number>(9.81);
  const [mass, setMass] = useState<number>(1.5); // kg
  const [damping, setDamping] = useState<number>(0.002);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Live telemetry
  const [telemetry, setTelemetry] = useState({
    angleDeg: 35,
    period: 2.84,
    kineticEnergy: 0,
    potentialEnergy: 0,
    totalEnergy: 0,
    velocity: 0,
  });

  // Internal mutable simulation state
  const simState = useRef({
    angle: (35 * Math.PI) / 180,
    angularVelocity: 0,
    isDragging: false,
  });

  // Calculate theoretical period T = 2 * pi * sqrt(L / g)
  const periodTheoretical = useMemo(() => {
    return +(2 * Math.PI * Math.sqrt(Math.max(0.1, length) / Math.max(0.1, gravity))).toFixed(2);
  }, [length, gravity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let lastTime = performance.now();

    const render = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      // Update canvas dimensions dynamically
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const state = simState.current;

      // Physics integration (Euler-Cromer) when playing and not dragging
      if (isPlaying && !state.isDragging) {
        // alpha = -(g / L) * sin(theta) - damping * omega
        const angularAcceleration = -(gravity / length) * Math.sin(state.angle) - damping * state.angularVelocity;
        state.angularVelocity += angularAcceleration * dt;
        state.angle += state.angularVelocity * dt;
      }

      // Calculations
      const angle = state.angle;
      const omega = state.angularVelocity;
      const v = omega * length;
      const h = length * (1 - Math.cos(angle));
      const ke = 0.5 * mass * v * v;
      const pe = mass * gravity * h;
      const te = ke + pe;

      // Update telemetry periodically
      setTelemetry({
        angleDeg: Math.round((angle * 180) / Math.PI),
        period: periodTheoretical,
        kineticEnergy: +ke.toFixed(2),
        potentialEnergy: +pe.toFixed(2),
        totalEnergy: +te.toFixed(2),
        velocity: +v.toFixed(2),
      });

      // Clear Canvas
      ctx.clearRect(0, 0, width, height);

      // Background grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Pivot position
      const pivotX = width / 2;
      const pivotY = 50;

      // Visual length scale: 1 meter = 100px
      const visualL = Math.min(height - 120, Math.max(100, length * 90));
      const bobX = pivotX + visualL * Math.sin(angle);
      const bobY = pivotY + visualL * Math.cos(angle);
      const bobRadius = 14 + mass * 4;

      // Draw Support Stand
      ctx.fillStyle = "#475569";
      ctx.fillRect(pivotX - 60, pivotY - 14, 120, 14);
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();

      // Protractor Arc
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 70, Math.PI * 0.3, Math.PI * 0.7);
      ctx.stroke();
      ctx.setLineDash([]);

      // Vertical reference centerline
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + visualL + 30);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pendulum Rod / String
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Bob Shadow / Glow
      const glow = ctx.createRadialGradient(bobX, bobY, 2, bobX, bobY, bobRadius * 1.8);
      glow.addColorStop(0, "rgba(56, 189, 248, 0.5)");
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bobX, bobY, bobRadius * 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Metallic Bob
      const gradient = ctx.createRadialGradient(
        bobX - bobRadius * 0.3,
        bobY - bobRadius * 0.3,
        bobRadius * 0.1,
        bobX,
        bobY,
        bobRadius
      );
      gradient.addColorStop(0, "#38bdf8");
      gradient.addColorStop(0.7, "#0284c7");
      gradient.addColorStop(1, "#0c4a6e");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Drag Hint Text
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("👆 बॉब को खींचकर छोड़ें", bobX, bobY + bobRadius + 22);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [length, gravity, mass, damping, isPlaying, periodTheoretical]);

  // Touch & Mouse Drag handlers to move the pendulum bob
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const pivotX = canvas.clientWidth / 2;
    const pivotY = 50;

    const dx = x - pivotX;
    const dy = y - pivotY;

    if (dy > 20) {
      simState.current.isDragging = true;
      simState.current.angularVelocity = 0;
      simState.current.angle = Math.atan2(dx, dy);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simState.current.isDragging) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - rect.left - canvas.clientWidth / 2;
    const dy = e.clientY - rect.top - 50;
    if (dy > 10) {
      // Clamp angle between -80 and +80 degrees
      const rawAngle = Math.atan2(dx, dy);
      const clamped = Math.max(-1.4, Math.min(1.4, rawAngle));
      simState.current.angle = clamped;
    }
  };

  const handlePointerUp = () => {
    simState.current.isDragging = false;
  };

  const resetPendulum = () => {
    simState.current.angle = (35 * Math.PI) / 180;
    simState.current.angularVelocity = 0;
    setIsPlaying(true);
  };

  return (
    <div className="flex h-full w-full flex-col lg:flex-row overflow-hidden bg-slate-950 text-white">
      {/* 3D Canvas Viewport */}
      <div className="relative flex-1 min-h-[300px] flex flex-col items-center justify-center p-2">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="h-full w-full touch-none cursor-grab active:cursor-grabbing rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 shadow-inner"
        />

        {/* Live HUD Floating Stats */}
        <div className="absolute top-4 left-4 flex flex-wrap gap-2 text-xs">
          <div className="rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-md">
            <span className="text-slate-400">Angle: </span>
            <span className="font-extrabold text-cyan-400">{telemetry.angleDeg}°</span>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-md">
            <span className="text-slate-400">Period (T): </span>
            <span className="font-extrabold text-emerald-400">{telemetry.period}s</span>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-md">
            <span className="text-slate-400">Velocity: </span>
            <span className="font-extrabold text-amber-400">{telemetry.velocity} m/s</span>
          </div>
        </div>

        {/* Floating Play/Pause/Reset Controls */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-2xl border border-white/15 bg-black/75 px-4 py-2 backdrop-blur-md shadow-2xl">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-black text-black hover:bg-cyan-400 active:scale-95 transition-all"
          >
            {isPlaying ? <Pause className="size-3.5 fill-black" /> : <Play className="size-3.5 fill-black" />}
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            onClick={resetPendulum}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 active:scale-95 transition-all"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Physics Controls & Energy Graphs Sidebar */}
      <div className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-slate-900/90 p-4 overflow-y-auto space-y-4">
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
            <Sliders className="size-3.5" />
            Physics Parameters
          </h3>
          <p className="text-[11px] text-slate-400">कंट्रोल बदलकर वास्तविक भौतिकी का असर देखें:</p>
        </div>

        {/* Gravity Presets */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-300">Gravity (गुरुत्वाकर्षण):</label>
          <div className="grid grid-cols-2 gap-1.5">
            {GRAVITY_PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => setGravity(preset.value)}
                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all border ${
                  gravity === preset.value
                    ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow"
                    : "bg-white/5 text-slate-400 border-white/5 hover:bg-white/10"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Length Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="font-semibold text-slate-300">रस्सी की लंबाई (Length):</span>
            <span className="font-mono text-cyan-300">{length} m</span>
          </div>
          <input
            type="range"
            min="0.8"
            max="3.5"
            step="0.1"
            value={length}
            onChange={(e) => setLength(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        {/* Mass Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="font-semibold text-slate-300">बॉब का द्रव्यमान (Mass):</span>
            <span className="font-mono text-cyan-300">{mass} kg</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4"
            step="0.5"
            value={mass}
            onChange={(e) => setMass(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        {/* Damping / Friction Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="font-semibold text-slate-300">हवा का घर्षण (Air Resistance):</span>
            <span className="font-mono text-cyan-300">{damping === 0 ? "Zero" : `${damping * 1000}`}</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.008"
            step="0.001"
            value={damping}
            onChange={(e) => setDamping(parseFloat(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        {/* Energy Distribution Bars */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2">
          <p className="text-[11px] font-extrabold text-cyan-300 flex items-center gap-1">
            <Zap className="size-3" />
            Energy Meter (ऊर्जा संरक्षण)
          </p>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-300">
              <span>Kinetic Energy (गतिज ऊर्जा):</span>
              <span className="font-mono text-amber-400">{telemetry.kineticEnergy} J</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{
                  width: `${Math.min(100, (telemetry.kineticEnergy / Math.max(1, telemetry.totalEnergy)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-300">
              <span>Potential Energy (स्थितिज ऊर्जा):</span>
              <span className="font-mono text-cyan-400">{telemetry.potentialEnergy} J</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-75"
                style={{
                  width: `${Math.min(100, (telemetry.potentialEnergy / Math.max(1, telemetry.totalEnergy)) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Formula Card */}
        <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-3 text-[11px] leading-relaxed text-cyan-200">
          <p className="font-extrabold text-cyan-300 mb-0.5">💡 Key Physics Rule:</p>
          <p>
            दोलन काल सूत्र: <span className="font-mono font-bold">T = 2π√(L/g)</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            नोट: पेंडुलम का दोलन काल द्रव्यमान (Mass) पर निर्भर नहीं करता, केवल लंबाई और गुरुत्वाकर्षण पर करता है!
          </p>
        </div>
      </div>
    </div>
  );
}

function ScienceLabPage() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeExp, setActiveExp] = useState<Experiment | null>(null);

  // Filter experiments
  const filtered = useMemo(() => {
    return EXPERIMENTS.filter((exp) => {
      const matchCat = selectedCategory === "all" || exp.category === selectedCategory;
      const matchSearch =
        searchQuery.trim() === "" ||
        exp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exp.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exp.topics.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Navbar */}
      <div className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              to="/student"
              className="grid size-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-base font-black tracking-tight sm:text-lg">
                <span className="text-xl">🔬</span>
                3D Virtual Science Lab
              </h1>
              <p className="text-[11px] font-semibold text-muted-foreground">
                Vertex Junior Academy • Interactive Simulators
              </p>
            </div>
          </div>
          <span className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-extrabold text-primary">
            {EXPERIMENTS.length} Active Labs
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Search & Category Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="प्रयोग या विषय खोजें (उदा: Pendulum, Ohm, DNA)..."
              className="w-full rounded-2xl border border-border bg-card pl-10 pr-4 py-2.5 text-xs font-semibold focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "सभी", icon: Sparkles },
              { id: "physics", label: "भौतिकी (Physics)", icon: Atom },
              { id: "chemistry", label: "रसायन (Chemistry)", icon: FlaskConical },
              { id: "biology", label: "जीव विज्ञान (Biology)", icon: Dna },
            ].map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground shadow"
                      : "border border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Experiment Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((exp) => (
            <div
              key={exp.id}
              onClick={() => setActiveExp(exp)}
              className="group relative cursor-pointer overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-muted text-2xl shadow-inner group-hover:scale-110 transition-transform">
                  {exp.icon}
                </div>
                <span className="rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                  {exp.difficulty}
                </span>
              </div>

              <h3 className="mt-3 text-base font-extrabold tracking-tight group-hover:text-primary transition-colors">
                {exp.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                {exp.description}
              </p>

              <div className="mt-4 flex flex-wrap gap-1">
                {exp.topics.map((t) => (
                  <span
                    key={t}
                    className="rounded-lg bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
                  >
                    #{t}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-xs font-bold text-primary">
                <span>Start Interactive 3D Lab</span>
                <span className="text-base transition-transform group-hover:translate-x-1">➔</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Simulator Modal */}
      {activeExp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in">
          <div className="relative flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-3 bg-muted/40">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{activeExp.icon}</span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">{activeExp.title}</h2>
                  <p className="text-[11px] text-muted-foreground capitalize">
                    {activeExp.category} • Live Simulator
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveExp(null)}
                className="grid size-8 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Simulation Canvas Area */}
            <div className="relative flex-1 overflow-hidden">
              {activeExp.id === "pendulum" ? (
                <PendulumSimulator />
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-white space-y-4">
                  <div className="text-5xl">{activeExp.icon}</div>
                  <h3 className="text-xl font-bold text-cyan-400">{activeExp.title}</h3>
                  <p className="text-xs text-slate-300 max-w-md">{activeExp.description}</p>
                  <p className="text-[11px] text-emerald-400 font-bold">
                    ✓ Simple Pendulum का लाइव सिम्युलेटर एक्टिव है! इसे टेस्ट करें।
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-border bg-card px-5 py-2.5">
              <span className="text-xs font-bold text-muted-foreground">Vertex Junior Academy • Science Lab</span>
              <button
                onClick={() => setActiveExp(null)}
                className="rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:bg-primary/90"
              >
                Close Lab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
