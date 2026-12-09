import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  Search,
  Atom,
  FlaskConical,
  Dna,
  Binary,
  Layers,
  Sparkles,
  ExternalLink,
  Info,
  Maximize2,
  X,
} from "lucide-react";

export const Route = createFileRoute("/student/sciencelab")({
  component: ScienceLabPage,
  head: () => ({
    meta: [
      { title: "3D Science Lab — Vertex Junior Academy" },
      { name: "description", content: "Interactive 3D Virtual Science Laboratory for Students" },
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
  // Physics
  {
    id: "pendulum",
    title: "Simple Pendulum",
    category: "physics",
    difficulty: "Beginner",
    description: "Explore simple harmonic motion by controlling pendulum length, mass, and initial angle.",
    icon: "🔄",
    color: "#3b82f6",
    topics: ["Motion", "Gravity", "Period", "Oscillation"],
  },
  {
    id: "projectile-motion",
    title: "Projectile Motion",
    category: "physics",
    difficulty: "Beginner",
    description: "Launch projectiles at different angles and velocities. Visualize parabolic trajectories in 3D.",
    icon: "🎯",
    color: "#3b82f6",
    topics: ["Trajectory", "Range", "Velocity", "Gravity"],
  },
  {
    id: "ohms-law",
    title: "Ohm's Law & Circuit",
    category: "physics",
    difficulty: "Beginner",
    description: "Connect virtual resistors, adjust voltage, and observe real-time current flow in electric circuits.",
    icon: "⚡",
    color: "#3b82f6",
    topics: ["Voltage", "Current", "Resistance", "Circuits"],
  },
  {
    id: "wave-interference",
    title: "Wave Interference",
    category: "physics",
    difficulty: "Intermediate",
    description: "Create two wave sources and watch constructive and destructive interference patterns form in 3D.",
    icon: "〰️",
    color: "#3b82f6",
    topics: ["Waves", "Frequency", "Interference", "Superposition"],
  },
  {
    id: "gravitational-orbits",
    title: "Solar System & Orbits",
    category: "physics",
    difficulty: "Intermediate",
    description: "Simulate planetary motion, orbital velocity, and gravitational attraction between celestial bodies.",
    icon: "🪐",
    color: "#3b82f6",
    topics: ["Gravity", "Orbits", "Planets", "Kepler's Laws"],
  },

  // Chemistry
  {
    id: "acid-base-reactions",
    title: "Acid-Base Reactions & pH",
    category: "chemistry",
    difficulty: "Beginner",
    description: "Mix acids and bases, test with pH indicators, and watch neutralization and salt formation.",
    icon: "🧪",
    color: "#10b981",
    topics: ["Acids", "Bases", "pH Scale", "Neutralization"],
  },
  {
    id: "atomic-structure",
    title: "3D Atomic Structure",
    category: "chemistry",
    difficulty: "Beginner",
    description: "Build atoms by adding protons, neutrons, and electrons into energy shells (Bohr model).",
    icon: "⚛️",
    color: "#10b981",
    topics: ["Electrons", "Protons", "Neutrons", "Shells"],
  },
  {
    id: "chemical-bonding",
    title: "Chemical Bonding",
    category: "chemistry",
    difficulty: "Intermediate",
    description: "Explore ionic, covalent, and metallic bonds forming molecules in real-time 3D space.",
    icon: "🔬",
    color: "#10b981",
    topics: ["Covalent", "Ionic Bonds", "Valency", "Molecules"],
  },
  {
    id: "periodic-trends",
    title: "Interactive Periodic Table",
    category: "chemistry",
    difficulty: "Intermediate",
    description: "Discover elements, atomic radius, electronegativity, and valence electrons interactively.",
    icon: "📊",
    color: "#10b981",
    topics: ["Elements", "Atomic Number", "Groups", "Metals"],
  },

  // Biology
  {
    id: "photosynthesis",
    title: "Plant Photosynthesis",
    category: "biology",
    difficulty: "Beginner",
    description: "Enter a chloroplast 3D cell and observe light absorption, water splitting, and glucose production.",
    icon: "🍃",
    color: "#22c55e",
    topics: ["Chlorophyll", "Sunlight", "CO2", "Oxygen"],
  },
  {
    id: "cell-structure",
    title: "Animal & Plant Cell 3D",
    category: "biology",
    difficulty: "Beginner",
    description: "Zoom inside a living cell to inspect the nucleus, mitochondria, vacuoles, and cell membrane.",
    icon: "🦠",
    color: "#22c55e",
    topics: ["Nucleus", "Mitochondria", "Cytoplasm", "Organelles"],
  },
  {
    id: "dna-replication",
    title: "DNA Double Helix",
    category: "biology",
    difficulty: "Intermediate",
    description: "Unwind the 3D double helix, pair adenine-thymine & cytosine-guanine bases in DNA synthesis.",
    icon: "🧬",
    color: "#22c55e",
    topics: ["DNA", "Chromosomes", "Base Pairs", "Genetics"],
  },
  {
    id: "ecosystem",
    title: "Food Chain & Ecosystem",
    category: "biology",
    difficulty: "Beginner",
    description: "Balance herbivores, carnivores, and plants to see how energy transfers across trophic levels.",
    icon: "🦁",
    color: "#22c55e",
    topics: ["Food Web", "Producers", "Consumers", "Ecology"],
  },

  // Math
  {
    id: "3d-geometry",
    title: "3D Shapes & Solid Geometry",
    category: "math",
    difficulty: "Beginner",
    description: "Rotate cubes, cones, spheres, cylinders, and pyramids. Calculate surface area and volume.",
    icon: "📐",
    color: "#f59e0b",
    topics: ["Solids", "Volume", "Surface Area", "Vertices"],
  },
  {
    id: "trigonometry",
    title: "Unit Circle & Trigonometry",
    category: "math",
    difficulty: "Intermediate",
    description: "Rotate angle vectors to see real-time sin, cos, and tan wave projections onto Cartesian planes.",
    icon: "📉",
    color: "#f59e0b",
    topics: ["Sine", "Cosine", "Tangent", "Unit Circle"],
  },
  {
    id: "fibonacci-spiral",
    title: "Fibonacci Spiral & Golden Ratio",
    category: "math",
    difficulty: "Beginner",
    description: "Watch the golden ratio spiral grow and see how sunflowers, shells, and galaxies follow math.",
    icon: "🌀",
    color: "#f59e0b",
    topics: ["Fibonacci", "Golden Ratio", "Sequences", "Nature"],
  },
];

export function ScienceLabPage() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<"all" | "physics" | "chemistry" | "biology" | "math">("all");
  const [search, setSearch] = useState("");
  const [activeExp, setActiveExp] = useState<Experiment | null>(null);

  // Check student session
  useEffect(() => {
    const raw = sessionStorage.getItem("student_session_v2") || localStorage.getItem("student_session_v2");
    if (!raw) {
      navigate({ to: "/student" });
    }
  }, [navigate]);

  const filtered = useMemo(() => {
    return EXPERIMENTS.filter((exp) => {
      const matchCat = selectedCategory === "all" || exp.category === selectedCategory;
      const matchSearch =
        exp.title.toLowerCase().includes(search.toLowerCase()) ||
        exp.description.toLowerCase().includes(search.toLowerCase()) ||
        exp.topics.some((t) => t.toLowerCase().includes(search.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [selectedCategory, search]);

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link
            to="/student"
            className="flex items-center gap-2 text-sm font-bold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span>Student Dashboard</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-500/20 px-3 py-1 text-xs font-extrabold text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
              🔬 3D Science Lab
            </span>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-600 via-blue-600 to-indigo-700 p-6 text-white shadow-xl sm:p-8">
          <div className="relative z-10 max-w-xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="size-3.5" />
              <span>Interactive Virtual Laboratory</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Vertex 3D Science Lab 🧪
            </h1>
            <p className="text-xs text-white/80 sm:text-sm">
              किताबों से बाहर निकलें! Physics, Chemistry, Biology और Math के प्रयोगों को 3D में खुद चलाकर समझें।
            </p>
          </div>
          <div className="absolute -right-6 -bottom-6 opacity-20 text-9xl select-none">🔬</div>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search experiment or topic (e.g. Pendulum, DNA, Acid)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: "all", label: "All Labs", icon: Layers },
              { id: "physics", label: "Physics", icon: Atom },
              { id: "chemistry", label: "Chemistry", icon: FlaskConical },
              { id: "biology", label: "Biology", icon: Dna },
              { id: "math", label: "Math", icon: Binary },
            ].map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id as any)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-primary text-primary-foreground shadow-md"
                      : "bg-card border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Experiment Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    exp.difficulty === "Beginner"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : exp.difficulty === "Intermediate"
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                  }`}
                >
                  {exp.difficulty}
                </span>
              </div>

              <h3 className="mt-3 text-base font-extrabold tracking-tight group-hover:text-primary transition-colors">
                {exp.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                {exp.description}
              </p>

              {/* Topics tags */}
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
                <span>Open 3D Simulator</span>
                <span className="text-base transition-transform group-hover:translate-x-1">➔</span>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-sm font-semibold text-muted-foreground">कोई प्रयोग नहीं मिला।</p>
          </div>
        )}
      </div>

      {/* Simulator Modal */}
      {activeExp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6 animate-in fade-in">
          <div className="relative flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5 bg-muted/30">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{activeExp.icon}</span>
                <div>
                  <h2 className="text-base font-extrabold">{activeExp.title}</h2>
                  <p className="text-[11px] text-muted-foreground capitalize">
                    {activeExp.category} • {activeExp.difficulty} Level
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
            <div className="relative flex-1 bg-gradient-to-b from-slate-950 to-slate-900 text-white flex flex-col items-center justify-center p-6 text-center">
              <div className="max-w-md space-y-4">
                <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-cyan-500/20 text-4xl shadow-lg border border-cyan-500/30">
                  {activeExp.icon}
                </div>
                <h3 className="text-xl font-black text-cyan-400">{activeExp.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{activeExp.description}</p>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
                  <p className="text-xs font-bold text-cyan-300 mb-1">Key Learning Topics:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeExp.topics.map((top) => (
                      <span key={top} className="rounded-md bg-white/10 px-2 py-0.5 text-[11px]">
                        ✓ {top}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <p className="text-[11px] text-slate-400">
                    💡 Tip: 3D मॉडल को घुमाने के लिए स्क्रीन पर ड्रैग करें, ज़ूम के लिए पिंच करें।
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-border bg-card px-5 py-3">
              <span className="text-xs font-bold text-muted-foreground">Vertex Junior Academy • Science 3D</span>
              <button
                onClick={() => setActiveExp(null)}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow hover:bg-primary/90"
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
