import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { ScienceExperiment } from "@/data/scienceLabExperiments";

type Props = { experiment: ScienceExperiment };

function material(color: string, roughness = 0.42) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.18 });
}
function addBall(group: THREE.Group, x: number, y: number, z: number, radius: number, color: string) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), material(color));
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
function addRod(group: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 12), material(color));
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true; group.add(mesh); return mesh;
}
function addCurve(group: THREE.Group, points: THREE.Vector3[], color: string, radius = 0.035) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 100, radius, 8, false), material(color));
  group.add(mesh); return mesh;
}
function makePhysics(group: THREE.Group, id: string) {
  const blue = "#38bdf8", orange = "#fb923c", green = "#34d399";
  if (id.includes("pendulum") || id.includes("spring")) {
    addRod(group, new THREE.Vector3(-2,2,0), new THREE.Vector3(2,2,0), .07, "#94a3b8");
    addBall(group, 0, 1.95, 0, .12, blue);
    if (id.includes("spring")) {
      const pts=[] as THREE.Vector3[]; for(let i=0;i<=80;i++){const t=i/80;pts.push(new THREE.Vector3(.34*Math.sin(t*42),1.7-t*2.5,0));}
      addCurve(group,pts,orange,.035); addBall(group,0,-.95,0,.34,orange);
    } else {
      addRod(group,new THREE.Vector3(0,1.9,0),new THREE.Vector3(1.05,-.55,0),.035,"#e2e8f0");
      addBall(group,1.05,-.55,0,.3,orange);
      addCurve(group,Array.from({length:30},(_,i)=>{const a=-1.1+i/29*2.2;return new THREE.Vector3(2*Math.sin(a),2-2*Math.cos(a),-.04)}),green,.018);
    }
  } else if (id.includes("orbit") || id.includes("gravitational")) {
    addBall(group,0,0,0,.58,"#fbbf24");
    [1.35,2.05,2.8].forEach((r,i)=>{const pts=Array.from({length:100},(_,n)=>new THREE.Vector3(Math.cos(n/99*Math.PI*2)*r,0,Math.sin(n/99*Math.PI*2)*r));addCurve(group,pts,[blue,green,orange][i],.018);addBall(group,r,0,0,.14-i*.025,[blue,green,orange][i]);});
  } else if (id.includes("wave") || id.includes("doppler") || id.includes("double-slit")) {
    for(let j=0;j<5;j++){const pts=Array.from({length:100},(_,i)=>{const x=-2.8+i/99*5.6;return new THREE.Vector3(x,Math.sin(x*2.4+j*.7)*(.28+j*.07),j*.24-.5)});addCurve(group,pts,[blue,green,orange,"#a78bfa","#f472b6"][j],.035);}
    addBall(group,-2.6,0,0,.18,orange);addBall(group,2.6,0,0,.18,green);
  } else if (id.includes("ohm") || id.includes("electromagnetic")) {
    const pts=[[-2,0,0],[-1,0,0],[-.7,.65,0],[.7,.65,0],[1,0,0],[2,0,0]].map(v=>new THREE.Vector3(v[0],v[1],v[2]));
    addCurve(group,pts,orange,.055); addBall(group,-2,0,0,.22,blue);addBall(group,2,0,0,.22,green);
    for(let i=0;i<9;i++)addBall(group,-1.6+i*.4,-.35,0,.045,"#facc15");
  } else if (id.includes("refraction")) {
    const prism=new THREE.Mesh(new THREE.ConeGeometry(1.15,2,3),material("#a78bfa",.2));prism.rotation.z=Math.PI/2;prism.position.y=.1;group.add(prism);
    addCurve(group,[new THREE.Vector3(-2.8,.7,0),new THREE.Vector3(-.3,.7,0),new THREE.Vector3(.8,-.4,0),new THREE.Vector3(2.8,-.4,0)],"#facc15",.035);
  } else {
    const pts=Array.from({length:100},(_,i)=>{const t=i/99;return new THREE.Vector3(-2.6+5.2*t,Math.sin(t*8*Math.PI)*.65,Math.cos(t*8*Math.PI)*.65)});addCurve(group,pts,blue,.04);
    addBall(group,0,0,0,.2,orange);
  }
}
function makeChemistry(group: THREE.Group, id: string) {
  const colors=["#60a5fa","#f87171","#facc15","#34d399","#c084fc","#fb923c"];
  if(id.includes("atomic")||id.includes("periodic")){
    addBall(group,0,0,0,.38,"#f97316");
    for(let ring=0;ring<3;ring++){const r=.85+ring*.43;const pts=Array.from({length:90},(_,i)=>new THREE.Vector3(Math.cos(i/89*Math.PI*2)*r,Math.sin(i/89*Math.PI*2)*r,ring*.13-.13));addCurve(group,pts,"#64748b",.018);addBall(group,Math.cos(ring*2)*r,Math.sin(ring*2)*r,ring*.13,.13,colors[ring]);}
  } else if(id.includes("crystal")){
    for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-1;z<=1;z++)addBall(group,x*.72,y*.72,z*.72,.2,(x+y+z)%2===0?"#38bdf8":"#f472b6");
  } else if(id.includes("gas")||id.includes("diffusion")){
    for(let i=0;i<30;i++){const a=i*2.399;addBall(group,Math.cos(a)*(0.5+(i%5)*.3),Math.sin(a)*(0.5+(i%5)*.3),((i%7)-3)*.24,.09,colors[i%colors.length]);}
    const box=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.2,3,2.6)),new THREE.LineBasicMaterial({color:"#94a3b8"}));group.add(box);
  } else if(id.includes("titration")||id.includes("acid")||id.includes("electrolysis")){
    const beaker=new THREE.Mesh(new THREE.CylinderGeometry(.85, .68, 1.7, 48,1,true),new THREE.MeshStandardMaterial({color:"#93c5fd",transparent:true,opacity:.3,side:THREE.DoubleSide}));beaker.position.y=-.1;group.add(beaker);
    const liquid=new THREE.Mesh(new THREE.CylinderGeometry(.78,.64,.75,48),material(id.includes("acid")?"#f472b6":"#38bdf8",.15));liquid.position.y=-.55;group.add(liquid);
    for(let i=0;i<12;i++)addBall(group,Math.sin(i*4)*.45,-.45+(i%4)*.22,Math.cos(i*4)*.45,.055,"#f8fafc");
  } else {
    for(let i=0;i<8;i++){const a=i*Math.PI/4;const p=new THREE.Vector3(Math.cos(a)*1.25,Math.sin(a)*.7,Math.sin(a*2)*.5);addBall(group,p.x,p.y,p.z,.3,colors[i%colors.length]);if(i>0)addRod(group,new THREE.Vector3(Math.cos((i-1)*Math.PI/4)*1.25,Math.sin((i-1)*Math.PI/4)*.7,Math.sin((i-1)*Math.PI/2)*.5),p,.045,"#cbd5e1");}
    addBall(group,0,0,0,.36,"#f8fafc");
  }
}
function makeBiology(group: THREE.Group, id: string) {
  if(id.includes("dna")||id.includes("protein")){
    for(let i=0;i<90;i++){const t=i/89*Math.PI*5;const y=-2.2+i/89*4.4;const a=new THREE.Vector3(Math.cos(t)*.72,y,Math.sin(t)*.72);const b=new THREE.Vector3(Math.cos(t+Math.PI)*.72,y,Math.sin(t+Math.PI)*.72);addBall(group,a.x,a.y,a.z,.07,"#38bdf8");addBall(group,b.x,b.y,b.z,.07,"#fb7185");if(i%5===0)addRod(group,a,b,.025,"#facc15");}
  } else if(id.includes("neuron")||id.includes("nervous")){
    addBall(group,0,0,0,.45,"#f59e0b");for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const end=new THREE.Vector3(Math.cos(a)*2,Math.sin(a)*1.7,Math.sin(a*3)*.3);addCurve(group,[new THREE.Vector3(0,0,0),new THREE.Vector3(Math.cos(a)*.8,Math.sin(a)*.7,0),end],"#38bdf8",.035);addBall(group,end.x,end.y,end.z,.09,"#a78bfa");}
  } else {
    const cell=new THREE.Mesh(new THREE.SphereGeometry(1.7,40,30),new THREE.MeshStandardMaterial({color:"#34d399",transparent:true,opacity:.22,roughness:.25}));cell.scale.set(1.3,1,.8);group.add(cell);
    addBall(group,0,0,0,.48,"#c084fc");
    for(let i=0;i<12;i++){const a=i*2.4,r=.7+(i%3)*.24;const organelle=addBall(group,Math.cos(a)*r,Math.sin(a)*r*.7,Math.sin(a*1.7)*.5,.16+(i%2)*.07,i%2?"#fb923c":"#60a5fa");organelle.scale.set(1.5,.65,.7);}
  }
}
function makeMath(group: THREE.Group, id: string) {
  if(id.includes("fibonacci")){
    const pts=[] as THREE.Vector3[];for(let i=0;i<300;i++){const t=i/299*Math.PI*8,r=.08+i/299*2.1;pts.push(new THREE.Vector3(Math.cos(t)*r,Math.sin(t)*r,0));}addCurve(group,pts,"#fbbf24",.045);
  } else if(id.includes("topology")){
    const mesh=new THREE.Mesh(new THREE.TorusKnotGeometry(1.2,.38,180,24,2,3),material("#a78bfa",.25));group.add(mesh);
  } else if(id.includes("geometry")){
    const geometries=[new THREE.TetrahedronGeometry(.8),new THREE.BoxGeometry(1.3,1.3,1.3),new THREE.OctahedronGeometry(.9),new THREE.IcosahedronGeometry(.9)];
    geometries.forEach((g,i)=>{const m=new THREE.Mesh(g,material(["#38bdf8","#f59e0b","#34d399","#f472b6"][i]));m.position.x=(i-1.5)*1.45;group.add(m);});
  } else if(id.includes("mandelbrot")||id.includes("fourier")||id.includes("calculus")){
    for(let j=0;j<4;j++){const pts=Array.from({length:160},(_,i)=>{const x=-2.5+i/159*5;const y=id.includes("calculus")?Math.sin(x+j*.35)*.5+j*.45:id.includes("fourier")?Math.sin(x*(j+1))*.45:Math.sin(x*2+j)*Math.cos(x*.7)*.7;return new THREE.Vector3(x,y,j*.18)});addCurve(group,pts,["#38bdf8","#f59e0b","#34d399","#f472b6"][j],.035);}
  } else {
    const axes=[new THREE.Vector3(-2.5,0,0),new THREE.Vector3(2.5,0,0)];addRod(group,axes[0],axes[1],.018,"#94a3b8");addRod(group,new THREE.Vector3(0,-2,0),new THREE.Vector3(0,2,0),.018,"#94a3b8");addRod(group,new THREE.Vector3(0,0,-1.5),new THREE.Vector3(0,0,1.5),.018,"#94a3b8");
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;addBall(group,Math.cos(a)*1.5,Math.sin(a)*1.5,0,.09,"#38bdf8");}
  }
}
function buildExperimentScene(scene: THREE.Scene, experiment: ScienceExperiment) {
  scene.background = new THREE.Color("#07111f");
  scene.fog = new THREE.Fog("#07111f", 12, 28);
  scene.add(new THREE.HemisphereLight("#dbeafe","#172554",2));
  const key=new THREE.DirectionalLight("#ffffff",3);key.position.set(5,8,6);key.castShadow=true;scene.add(key);
  const fill=new THREE.PointLight("#38bdf8",35,20);fill.position.set(-4,2,3);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(6,64),new THREE.MeshStandardMaterial({color:"#0f1f33",roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-2.55;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(12,24,"#28415b","#14283d");grid.position.y=-2.53;scene.add(grid);
  const group=new THREE.Group();scene.add(group);
  if(experiment.category==="physics")makePhysics(group,experiment.id);
  else if(experiment.category==="chemistry")makeChemistry(group,experiment.id);
  else if(experiment.category==="biology")makeBiology(group,experiment.id);
  else makeMath(group,experiment.id);
  return group;
}

export default function ScienceLab3DViewer({experiment}:Props) {
  const mountRef=useRef<HTMLDivElement|null>(null);
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState(1);
  const playingRef=useRef(playing); playingRef.current=playing;
  const speedRef=useRef(speed); speedRef.current=speed;
  const [hint,setHint]=useState("Drag to rotate • Scroll to zoom");
  useEffect(()=>{
    const mount=mountRef.current;if(!mount)return;
    let renderer:THREE.WebGLRenderer;
    try { renderer=new THREE.WebGLRenderer({antialias:true,alpha:false}); }
    catch { setHint("This device/browser does not support WebGL.");return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
    renderer.setSize(mount.clientWidth,mount.clientHeight);
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    const scene=new THREE.Scene();const group=buildExperimentScene(scene,experiment);
    const camera=new THREE.PerspectiveCamera(42,mount.clientWidth/mount.clientHeight,.1,100);
    camera.position.set(5,3.5,8);camera.lookAt(0,0,0);
    let frame=0,dragging=false,lastX=0,lastY=0,rotX=.08,rotY=.25;
    const resize=()=>{if(!mount)return;camera.aspect=mount.clientWidth/Math.max(1,mount.clientHeight);camera.updateProjectionMatrix();renderer.setSize(mount.clientWidth,mount.clientHeight);};
    const down=(e:PointerEvent)=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture?.(e.pointerId);};
    const move=(e:PointerEvent)=>{if(!dragging)return;rotY+=(e.clientX-lastX)*.008;rotX=Math.max(-1.1,Math.min(1.1,rotX+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY;};
    const up=()=>{dragging=false;};
    const wheel=(e:WheelEvent)=>{e.preventDefault();camera.position.multiplyScalar(e.deltaY>0?1.08:.92);camera.position.clampLength(4,18);};
    renderer.domElement.addEventListener("pointerdown",down);window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);renderer.domElement.addEventListener("wheel",wheel,{passive:false});window.addEventListener("resize",resize);
    const animate=()=>{frame=requestAnimationFrame(animate);if(playingRef.current){group.rotation.y+=.003*speedRef.current;group.rotation.x+=(rotX-group.rotation.x)*.025;group.rotation.y+=(rotY-group.rotation.y)*.025;}renderer.render(scene,camera);};
    animate();
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",resize);window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);renderer.domElement.removeEventListener("pointerdown",down);renderer.domElement.removeEventListener("wheel",wheel);scene.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)m.geometry.dispose();if(m.material){const mats=Array.isArray(m.material)?m.material:[m.material];mats.forEach(v=>v.dispose());}});renderer.dispose();renderer.domElement.remove();};
  },[experiment]);
  return <div className="flex h-full min-h-[420px] w-full flex-col bg-[#07111f] text-white">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-900/80 px-4 py-2">
      <div><div className="text-sm font-bold">{experiment.title}</div><div className="text-[11px] text-slate-400">{experiment.category.toUpperCase()} • Interactive 3D Model</div></div>
      <div className="flex items-center gap-2"><button onClick={()=>setPlaying(v=>!v)} className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950">{playing?"Pause":"Play"}</button><button onClick={()=>{setPlaying(false);setSpeed(1);setPlaying(true);}} className="rounded-lg border border-white/20 px-3 py-1.5 text-xs">Reset</button></div>
    </div>
    <div className="relative min-h-0 flex-1">
      <div ref={mountRef} className="absolute inset-0 touch-none" />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-[11px] text-slate-300">{hint}</div>
      <div className="absolute right-3 top-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 p-2 text-xs"><span>Speed</span><input aria-label="Simulation speed" type="range" min=".2" max="3" step=".1" value={speed} onChange={e=>setSpeed(Number(e.target.value))}/><span>{speed.toFixed(1)}×</span></div>
    </div>
    <div className="border-t border-white/10 bg-slate-900/80 px-4 py-2"><p className="text-xs leading-relaxed text-slate-300">{experiment.description}</p><div className="mt-1 flex flex-wrap gap-1">{experiment.topics.map(t=><span key={t} className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-cyan-200">{t}</span>)}</div></div>
  </div>;
}
