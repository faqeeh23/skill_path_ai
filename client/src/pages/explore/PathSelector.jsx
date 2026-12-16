import { useState } from "react";
import useReducedMotion from "../../hooks/useReducedMotion";
import { Check, Layers3, Monitor, Server, BrainCircuit, ChartNoAxesCombined, ShieldCheck, Smartphone } from "lucide-react";
import PathCard from "./PathCard";
import "../../styles/PathSelector.css";

function pathSymbol(path) {
  const name = [path.career_goal?.name, path.title].join(" ");
  if (/front|interface/i.test(name)) return Monitor;
  if (/backend|server/i.test(name)) return Server;
  if (/security/i.test(name)) return ShieldCheck;
  if (/mobile|android|flutter/i.test(name)) return Smartphone;
  if (/machine learning|artificial|\bAI\b/i.test(name)) return BrainCircuit;
  if (/data/i.test(name)) return ChartNoAxesCombined;
  return Layers3;
}

export default function PathSelector({ paths, basePath, paused = false }) {
  const [chosen, setChosen] = useState(null);
  const reduced = useReducedMotion();
  const path = paths.find(item => item.slug === chosen) ?? paths[0];
  if (!path) return null;
  return <div className="choices">
    <div className="pathList">
      {paths.map(item => {
        const Mark = pathSymbol(item);
        return <button key={item.slug} type="button" aria-pressed={item === path}
          className="pathItem" onClick={() => setChosen(item.slug)}>
          <Mark size={20} /><span>{item.title}</span>{path === item && <Check size={18} />}
        </button>;
      })}
    </div>
    <PathCard key={path.slug} path={path} basePath={basePath} aria-live="polite"
      data-tilt={!paused && !reduced}
      onPointerMove={(event) => {
        if (paused || reduced || event.pointerType !== "mouse") return;
        const card = event.currentTarget;
        const box = card.getBoundingClientRect();
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        card.style.setProperty("--spot", x + "px " + y + "px");
        card.style.setProperty("--tilt", (x / box.width - 0.5) * 4 + "deg");
      }}
      onPointerLeave={(event) => event.currentTarget.style.removeProperty("--tilt")}
    />
  </div>;
}
