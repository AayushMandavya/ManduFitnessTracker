'use client';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Dumbbell, Salad, Settings, Play, Pause, Plus, Minus, Trash2, Timer } from 'lucide-react';

/** Types */
type ExerciseTemplate = { name:string; prescription:string; note?:string; gif?:string };
type DayTemplate = { title:string; exercises:ExerciseTemplate[] };
type SetEntry = { weight:number; reps:number; rir:number };
type ExerciseLog = { name:string; sets:SetEntry[]; completed?:boolean };
type WorkoutLog = { date:string; dayTitle:string; exercises:ExerciseLog[]; minutes?:number; calories?:number };
type Meal = { id:string; time:string; name:string; calories?:number; protein?:number };
type DayNutrition = { date:string; meals:Meal[]; waterMl:number };
type SettingsShape = { kcalTarget:number; proteinTarget:number; fatTarget:number; waterTargetMl:number; darkMode:boolean; accentColor:string };
type AppData = {
  program: Record<string, DayTemplate>;
  workouts: WorkoutLog[];
  nutritionByDate: Record<string, DayNutrition>;
  settings: SettingsShape;
};

type Tab = 'home'|'workout'|'nutrition'|'settings';

const TODAY = () => new Date().toISOString().slice(0,10);
const pad = (n:number)=> String(n).padStart(2,'0');
const timeHM = (d=new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const num = (v:string, fb=0)=> { const n = Number(v); return Number.isFinite(n) ? n : fb; };

/** Defaults */
const DEFAULT_PROGRAM: Record<string, DayTemplate> = {
  "Day 1 – Upper A": { title: "Day 1 – Upper A", exercises: [
    { name:"Incline DB Press", prescription:"4×8–12", note:"3s down, 1s pause", gif:"https://media.tenor.com/1C_7r5uZ0u4AAAAC/dumbbell-bench-press.gif" },
    { name:"1-Arm DB Row (bench)", prescription:"4×10–15/side", gif:"https://media.tenor.com/07r1aW6wGqQAAAAC/dumbbell-row.gif" },
    { name:"Standing 1-Arm DB Overhead Press", prescription:"3×8–12/side" },
    { name:"DB Lateral Raise", prescription:"3×12–20", gif:"https://media.tenor.com/nCy3Qx4oJSEAAAAC/lateral-raise.gif" },
    { name:"Hammer Curl", prescription:"3×10–15" },
    { name:"Overhead DB Triceps Extension", prescription:"3×10–15" },
  ]},
  "Day 2 – Lower A": { title: "Day 2 – Lower A", exercises: [
    { name:"Bulgarian Split Squat", prescription:"4×8–12/side" },
    { name:"Barbell RDL (20 kg)", prescription:"4×10–15" },
    { name:"Goblet Squat", prescription:"3×12–20" },
    { name:"Hip Thrust (bar)", prescription:"3×10–15" },
    { name:"Standing Calf Raise", prescription:"3×12–20" },
  ]},
  "Day 3 – Upper B": { title:"Day 3 – Upper B", exercises: [
    { name:"Flat DB Press (pause)", prescription:"4×8–12" },
    { name:"Chest-Supported DB Row", prescription:"4×10–15" },
    { name:"Arnold Press", prescription:"3×8–12" },
    { name:"Rear-Delt Fly", prescription:"3×12–20" },
    { name:"Alt DB Curl", prescription:"2–3×10–15" },
    { name:"Bench Dip", prescription:"2×AMRAP" },
  ]},
  "Day 4 – Lower B": { title:"Day 4 – Lower B", exercises: [
    { name:"Sumo Deadlift (bar 20 kg)", prescription:"4×10–15" },
    { name:"Step-Ups (bench/step)", prescription:"3×10–15/side" },
    { name:"Front-Foot-Elevated Split Squat", prescription:"3×10–12/side" },
    { name:"Single-Leg RDL (DB)", prescription:"3×8–12/side" },
    { name:"Suitcase Carry", prescription:"3×30–45s/side" },
  ]},
};

const defaultData = ():AppData => ({
  program: DEFAULT_PROGRAM,
  workouts: [],
  nutritionByDate: {},
  settings: { kcalTarget:2700, proteinTarget:120, fatTarget:65, waterTargetMl:3000, darkMode:true, accentColor:"#0ea5e9" }
});

const STORAGE_KEY = "fittrack_pro_data_v3";
function useLocalData(){
  const [data, setData] = useState<AppData>(()=>{
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) as AppData : defaultData(); }
    catch { return defaultData(); }
  });
  useEffect(()=>{ localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  return [data, setData] as const;
}

function registerSW(){ if(typeof window==="undefined" || !("serviceWorker" in navigator)) return; navigator.serviceWorker.register("/sw.js").catch(()=>{}); }

/** UI helpers */
function cls(...x:(string|false|undefined)[]){ return x.filter(Boolean).join(" "); }

/** Diet Planner + Meals */
type DietPlan = { id:string; title:string; note?:string; meals:{ name:string; protein?:number; calories?:number; }[] };
const DIET_PLANS: DietPlan[] = [
  { id:"lean_bulk_you", title:"Lean Bulk (59 kg — Yours)", note:"~2700 kcal / 120–140 g protein",
    meals:[
      { name:"Breakfast: 4 eggs + 2 roti + fruit", protein:35, calories:550 },
      { name:"Lunch: Dal bhat + chicken thigh 200g + veg", protein:50, calories:900 },
      { name:"Snack: Curd + banana + peanuts", protein:20, calories:500 },
      { name:"Dinner: Dal bhat (smaller) + paneer 150g / or chicken", protein:40, calories:700 },
    ]
  },
  { id:"recomp_clean", title:"Recomp Clean", note:"~2300 kcal / 130 g protein",
    meals:[
      { name:"Oats + whey + milk", protein:35, calories:450 },
      { name:"Lunch: rice + lentils + 150g chicken + veg", protein:45, calories:700 },
      { name:"Yogurt + apple + almonds", protein:15, calories:350 },
      { name:"Dinner: roti + paneer 150g + salad", protein:35, calories:700 },
    ]
  },
  { id:"mini_cut", title:"Mini Cut", note:"~2000 kcal / 140 g protein",
    meals:[
      { name:"Omelette 3 eggs + fruit", protein:25, calories:350 },
      { name:"Lunch: rice (smaller) + dal + 200g chicken + veg", protein:55, calories:700 },
      { name:"Snack: whey + banana", protein:30, calories:250 },
      { name:"Dinner: roti + tofu/paneer 150g + salad", protein:30, calories:650 },
    ]
  }
];

/** Components */
export default function Page(){
  const [data, setData] = useLocalData();
  const [tab, setTab] = useState<Tab>("home");
  useEffect(()=>{ registerSW(); }, []);
  useEffect(()=>{ document.documentElement.style.setProperty("--accent", data.settings.accentColor); document.documentElement.classList.toggle("dark", data.settings.darkMode); }, [data.settings]);

  return (
    <div className="mx-auto max-w-md min-h-screen flex flex-col px-3 pb-28">
      <header className="py-3 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[var(--accent)] flex items-center justify-center">
          <img src="/logo.png" alt="logo" className="w-7 h-7 object-contain" onError={(e)=>{(e.currentTarget as HTMLImageElement).style.display='none';}} />
        </div>
        <div className="flex-1 leading-tight">
          <div className="text-sm text-neutral-400">FitTrack Pro</div>
          <div className="font-semibold">DB + Bar</div>
        </div>
        <button onClick={()=>setTab("workout")} className="px-3 py-1 rounded-full btn-primary">Start</button>
      </header>

      <main className="flex-1 space-y-4">
        <AnimatePresence mode="wait">
          {tab==="home" && <motion.div key="home" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><HomeScreen data={data} /></motion.div>}
          {tab==="workout" && <motion.div key="workout" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><WorkoutScreen data={data} setData={setData} /></motion.div>}
          {tab==="nutrition" && <motion.div key="nutrition" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><NutritionScreen data={data} setData={setData} /></motion.div>}
          {tab==="settings" && <motion.div key="settings" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><SettingsScreen data={data} setData={setData} /></motion.div>}
        </AnimatePresence>
      </main>

      <BottomNav tab={tab} setTab={setTab} />
    </div>
  );
}

/** BottomNav with layoutId pill */
function BottomNav({ tab, setTab }:{ tab:Tab; setTab:(t:Tab)=>void }){
  const items:{ key:Tab; label:string; icon:React.ElementType }[] = [
    { key:"home", label:"Home", icon:Home },
    { key:"workout", label:"Workout", icon:Dumbbell },
    { key:"nutrition", label:"Nutrition", icon:Salad },
    { key:"settings", label:"Settings", icon:Settings },
  ];
  return (
    <nav className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[min(600px,94vw)] glass-nav rounded-[26px] border border-neutral-800/60 shadow-xl pb-[env(safe-area-inset-bottom)]">
      <div className="grid relative" style={{ gridTemplateColumns:`repeat(${items.length}, minmax(0,1fr))` }}>
        {items.map((it)=>{
          const Icon = it.icon; const active = tab===it.key;
          return (
            <button key={it.key} onClick={()=>setTab(it.key)} className="relative flex flex-col items-center gap-1 px-3 py-3 text-[13px]">
     {active && (
  <motion.div
    layoutId="navActivePill"
    style={{
      position: "absolute",
      inset: 4,
      borderRadius: 16,
      background:
        "linear-gradient(180deg, rgba(255,255,255,.18), rgba(255,255,255,.08))",
      backdropFilter: "blur(8px)",
      WebkitBackdropFilter: "blur(8px)",
      boxShadow:
        "0 10px 28px rgba(0,0,0,.42), inset 0 0 0 1px rgba(255,255,255,.14)",
      pointerEvents: "none",
    }}
    transition={{ type: "spring", stiffness: 500, damping: 40 }}
  />
)}
              <Icon className={active? "w-6 h-6 text-white":"w-6 h-6 text-neutral-300"} />
              <span className={active? "text-white":"text-neutral-300"}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Home */
function HomeScreen({ data }:{ data:AppData }){
  const today = TODAY(); const day = data.nutritionByDate[today] || { date:today, meals:[], waterMl:0 };
  const protein = day.meals.reduce((a,m)=>a+(m.protein||0),0);
  const cals = day.meals.reduce((a,m)=>a+(m.calories||0),0);
  const tips = [
    "Add 250–500 ml water with each meal to hit 3 L easily.",
    "Tempo 3-0-1 on main lifts: control builds strength safely.",
    "Aim for +0.25–0.5 kg/week gain. Adjust calories by +/– 200 as needed."
  ];
  const tip = tips[new Date().getDate() % tips.length];
  return (
    <div className="space-y-4">
      <div className="card">
        <div className="title mb-2">Today</div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-xl border border-neutral-800 p-3"><div className="text-neutral-400 text-xs">Protein</div><div className="font-medium">{protein}/{data.settings.proteinTarget} g</div></div>
          <div className="rounded-xl border border-neutral-800 p-3"><div className="text-neutral-400 text-xs">Calories</div><div className="font-medium">{cals}/{data.settings.kcalTarget}</div></div>
          <div className="rounded-xl border border-neutral-800 p-3"><div className="text-neutral-400 text-xs">Water</div><div className="font-medium">{Math.round((day.waterMl||0)/250)}×250ml</div></div>
        </div>
      </div>

      <div className="card">
        <div className="title mb-2">Daily Tip</div>
        <div className="text-sm">{tip}</div>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-neutral-400">Hydration</span>
          <button className="btn" onClick={()=>{ /* simple hydration quick log increments in Nutrition tab */ alert('Use Nutrition → Water to log precisely.'); }}>+250 ml</button>
        </div>
      </div>

      <div className="card">
        <div className="title mb-2">Activity Heatmap (12 weeks)</div>
        <div className="text-xs text-neutral-400">Shades: sessions/minutes stored locally.</div>
        <div className="mt-2 grid grid-cols-12 gap-1">
          {Array.from({length:12}).map((_,c)=>(
            <div key={c} className="space-y-1">
              {Array.from({length:7}).map((_,r)=>(<div key={r} className="w-4 h-4 rounded bg-neutral-800" />))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Workout with per-exercise timers */
function WorkoutScreen({ data, setData }:{ data:AppData; setData:React.Dispatch<React.SetStateAction<AppData>> }){
  const [selectedKey,setSelectedKey] = useState<string>(Object.keys(data.program)[0]||"");
  const [mins,setMins] = useState<string>("0");
  const [kcal,setKcal] = useState<string>("0");
  const [intensity,setIntensity] = useState<"easy"|"moderate"|"hard">("moderate");

  const [timers, setTimers] = useState<number[]>([]);
  useEffect(()=>{
    const exCount = (data.program[selectedKey]?.exercises.length)||0;
    setTimers(t => Array.from({length: exCount}, (_,i)=> t[i]||0));
  }, [selectedKey, data.program]);
  useEffect(()=>{
    const id = window.setInterval(()=> setTimers(arr => arr.map(v => v>0 ? v-1 : 0)), 1000);
    return ()=> window.clearInterval(id);
  }, []);

  const tpl = data.program[selectedKey];
  useEffect(()=>{ if(!selectedKey && Object.keys(data.program)[0]) setSelectedKey(Object.keys(data.program)[0]); },[data.program,selectedKey]);

  const today = TODAY();
  const logIndex = (data.workouts||[]).findIndex(w => w.date===today && w.dayTitle===(tpl?.title||""));
  const todayLog = data.workouts[logIndex];
  useEffect(()=>{
    if(!tpl) return;
    if(logIndex<0){
      const fresh: WorkoutLog = { date: today, dayTitle: tpl.title, minutes:0, calories:0, exercises: tpl.exercises.map(e => ({ name:e.name, sets:[], completed:false })) };
      setData(d => ({ ...d, workouts: [...d.workouts, fresh] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpl?.title]);

  function estimateFromMinutes(){
    const BW = 59; const MET = intensity==="easy"?4: intensity==="hard"?8:6;
    const m = parseFloat(mins)||0;
    const kcalEst = Math.round((MET*3.5*BW/200)*m);
    setKcal(String(kcalEst));
  }
  function saveSession(){
    if(!tpl || logIndex<0) return;
    const m = parseFloat(mins)||0; const k = parseFloat(kcal)||0;
    const copy = [...data.workouts]; copy[logIndex] = { ...copy[logIndex], minutes:m, calories:k };
    setData(d=>({ ...d, workouts: copy }));
  }
  function startRest(i:number, dur=90){ setTimers(t => t.map((v,idx)=> idx===i ? dur : v)); }
  function addSet(i:number){
    if(!tpl || logIndex<0) return;
    const copy = JSON.parse(JSON.stringify(data.workouts)) as WorkoutLog[];
    const ex = copy[logIndex].exercises[i];
    const last = ex.sets[ex.sets.length-1];
    ex.sets.push({ weight:last?.weight ?? 0, reps:last?.reps ?? 0, rir:last?.rir ?? 2 });
    setData(d=>({ ...d, workouts: copy }));
    startRest(i);
  }
  function updateSet(i:number, j:number, field:keyof SetEntry, value:number){
    if(!tpl || logIndex<0) return;
    const copy = JSON.parse(JSON.stringify(data.workouts)) as WorkoutLog[];
    const ex = copy[logIndex].exercises[i]; if(!ex.sets[j]) return;
    (ex.sets[j] as any)[field] = value; setData(d=>({ ...d, workouts: copy }));
  }
  function toggleComplete(i:number){
    if(!tpl || logIndex<0) return;
    const copy = JSON.parse(JSON.stringify(data.workouts)) as WorkoutLog[];
    copy[logIndex].exercises[i].completed = !copy[logIndex].exercises[i].completed;
    setData(d=>({ ...d, workouts: copy }));
  }

  if(!tpl) return <div className="card">Program not found.</div>;
  const log = (data.workouts||[]).find(w => w.date===today && w.dayTitle===tpl.title);

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex items-center gap-2">
          <select className="select" value={selectedKey} onChange={e=>setSelectedKey(e.target.value)}>
            {Object.keys(data.program).map(k=>(<option key={k} value={k}>{data.program[k].title}</option>))}
          </select>
          <div className="ml-auto flex items-center gap-2">
            <button className="btn" onClick={()=>setMins(String(Math.max(0,(parseInt(mins)||0)-15)))}>-15s</button>
            <div className="btn tabular">{mins}s</div>
            <button className="btn" onClick={()=>setMins(String((parseInt(mins)||0)+15))}>+15s</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="title mb-2">Session Stats</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end">
          <label className="text-sm w-full">Minutes
            <input className="input" value={mins} onChange={e=>setMins(e.target.value)} inputMode="numeric" />
          </label>
          <label className="text-sm w-full">Calories
            <input className="input" value={kcal} onChange={e=>setKcal(e.target.value)} inputMode="numeric" />
          </label>
          <label className="text-sm w-full">Intensity
            <select className="select" value={intensity} onChange={e=>setIntensity(e.target.value as any)}>
              <option value="easy">Easy</option>
              <option value="moderate">Moderate</option>
              <option value="hard">Hard</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button className="btn" onClick={estimateFromMinutes}>Estimate</button>
          <button className="btn" onClick={estimateFromMinutes}>Recalc kcal</button>
          <button className="btn btn-primary" onClick={saveSession}>Save</button>
        </div>
        <div className="text-xs text-neutral-400 mt-2">Kcal = MET × 3.5 × kg / 200 × minutes</div>
      </div>

      <div className="card">
        <div className="title mb-2">Exercises</div>
        <div className="space-y-3">
          {tpl.exercises.map((ex, i)=>(
            <div key={i} className={"rounded-2xl border border-neutral-800 p-3 " + (log?.exercises[i]?.completed ? "opacity-60" : "")}>
              <div className="hstack justify-between">
                <div>
                  <div className="font-medium">{ex.name}</div>
                  <div className="text-xs text-neutral-400">{ex.prescription}{ex.note?` • ${ex.note}`:""}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="btn" onClick={()=>startRest(i)}>⏱ 90s</button>
                  <button className="btn" onClick={()=>addSet(i)}>Add set</button>
                  <button className="btn btn-primary" onClick={()=>toggleComplete(i)}>{log?.exercises[i]?.completed?"Completed":"Complete"}</button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="tabular text-sm w-14 text-center">{timers[i]||0}s</div>
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background:"rgba(255,255,255,.08)" }}>
                  <div className="h-full" style={{ width:`${Math.min(100, ((timers[i]||0)/90)*100)}%`, background:"var(--accent)" }} />
                </div>
                {ex.gif && <a className="text-xs underline" href={ex.gif} target="_blank">GIF</a>}
              </div>
              {(log?.exercises[i]?.sets||[]).length>0 && (
                <div className="mt-3 space-y-2">
                  {log?.exercises[i]?.sets.map((s,si)=>(
                    <div key={si} className="grid grid-cols-3 gap-2">
                      <input className="input" placeholder="kg" inputMode="decimal" value={String(s.weight)} onChange={e=>updateSet(i,si,"weight", Number(e.target.value)||0)} />
                      <input className="input" placeholder="reps" inputMode="numeric" value={String(s.reps)} onChange={e=>updateSet(i,si,"reps", Number(e.target.value)||0)} />
                      <input className="input" placeholder="RIR" inputMode="numeric" value={String(s.rir)} onChange={e=>updateSet(i,si,"rir", Number(e.target.value)||0)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Nutrition */
function NutritionScreen({ data, setData }:{ data:AppData; setData:React.Dispatch<React.SetStateAction<AppData>> }){
  const today = TODAY(); const day = data.nutritionByDate[today] || { date:today, meals:[], waterMl:0 };
  const [selPlan, setSelPlan] = useState<string>(DIET_PLANS[0].id);
  const [mealName, setMealName] = useState(""); const [cal, setCal] = useState(""); const [pro, setPro] = useState("");

  function saveDay(dd:DayNutrition){ setData(d=>({ ...d, nutritionByDate:{ ...d.nutritionByDate, [today]: dd } })); }
  function addMeal(){ if(!mealName.trim()) return; const m:Meal = { id:Math.random().toString(36).slice(2), time:timeHM(), name:mealName.trim(), calories: cal?num(cal):undefined, protein: pro?num(pro):undefined }; saveDay({ ...day, meals:[...day.meals, m] }); setMealName(""); setCal(""); setPro(""); }
  function removeMeal(id:string){ saveDay({ ...day, meals: day.meals.filter(m=>m.id!==id) }); }
  function addPlanToToday(){
    const plan = DIET_PLANS.find(p=>p.id===selPlan)!;
    const now = timeHM();
    const meals = plan.meals.map(m => ({ id:Math.random().toString(36).slice(2), time:now, name:m.name, calories:m.calories, protein:m.protein }));
    saveDay({ ...day, meals:[...day.meals, ...meals] });
  }

  const totals = day.meals.reduce((a,m)=>{ a.cal+=(m.calories||0); a.pro+=(m.protein||0); return a; }, {cal:0, pro:0});

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="title mb-2">Diet Planner</div>
        <div className="grid gap-2">
          <select className="select" value={selPlan} onChange={e=>setSelPlan(e.target.value)}>
            {DIET_PLANS.map(p=>(<option key={p.id} value={p.id}>{p.title}</option>))}
          </select>
          <div className="text-xs text-neutral-400">{DIET_PLANS.find(p=>p.id===selPlan)?.note}</div>
          <button className="btn btn-primary" onClick={addPlanToToday}>Add plan meals to Today</button>
        </div>
      </div>

      <div className="card">
        <div className="title mb-2">Today’s Meals</div>
        <div className="grid grid-cols-3 gap-2">
          <input className="input col-span-2" placeholder="Meal" value={mealName} onChange={e=>setMealName(e.target.value)} />
          <button className="btn btn-primary" onClick={addMeal}>Save</button>
          <input className="input" placeholder="Calories" value={cal} onChange={e=>setCal(e.target.value)} />
          <input className="input" placeholder="Protein (g)" value={pro} onChange={e=>setPro(e.target.value)} />
        </div>
        <div className="mt-3 space-y-2">
          {day.meals.map(m=>(
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-neutral-800 px-3 py-2 text-sm">
              <div>
                <div className="font-medium">{m.name}</div>
                <div className="text-xs text-neutral-400">{m.time} • {(m.calories||0)} kcal • {(m.protein||0)} g protein</div>
              </div>
              <button className="text-neutral-400" onClick={()=>removeMeal(m.id)}><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div>Total</div><div>{totals.cal} kcal</div><div>{totals.pro} g protein</div>
        </div>
      </div>

      <div className="card">
        <div className="title mb-2">Water</div>
        <div className="flex items-center gap-3">
          <button className="btn" onClick={()=> saveDay({ ...day, waterMl: Math.max(0,(day.waterMl||0)-250) }) }>-250</button>
          <div className="tabular">{Math.round((day.waterMl||0)/250)} × 250 ml</div>
          <button className="btn btn-primary" onClick={()=> saveDay({ ...day, waterMl: (day.waterMl||0)+250 }) }>+250</button>
        </div>
        <div className="text-xs text-neutral-400 mt-2">Target {Math.round(data.settings.waterTargetMl/1000)} L/day</div>
      </div>
    </div>
  );
}

/** Settings */
function SettingsScreen({ data, setData }:{ data:AppData; setData:React.Dispatch<React.SetStateAction<AppData>> }){
  const [kcal, setKcal] = useState(String(data.settings.kcalTarget));
  const [prot, setProt] = useState(String(data.settings.proteinTarget));
  const [fat, setFat] = useState(String(data.settings.fatTarget));
  const [water, setWater] = useState(String(data.settings.waterTargetMl));
  const [dark, setDark] = useState<boolean>(data.settings.darkMode);
  const [acc, setAcc] = useState<string>(data.settings.accentColor);

  function save(){
    setData(d=>({ ...d, settings: { kcalTarget:num(kcal,2700), proteinTarget:num(prot,120), fatTarget:num(fat,65), waterTargetMl:num(water,3000), darkMode:dark, accentColor:acc } }));
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="title mb-2">Targets & Body</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Kcal<input className="input" value={kcal} onChange={e=>setKcal(e.target.value)} /></label>
          <label className="text-sm">Protein (g)<input className="input" value={prot} onChange={e=>setProt(e.target.value)} /></label>
          <label className="text-sm">Fat (g)<input className="input" value={fat} onChange={e=>setFat(e.target.value)} /></label>
          <label className="text-sm">Water (ml)<input className="input" value={water} onChange={e=>setWater(e.target.value)} /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 mt-3">
          <label className="text-sm">Dark Mode
            <select className="select" value={dark?'1':'0'} onChange={e=>setDark(e.target.value==='1')}>
              <option value="1">Dark</option><option value="0">Light</option>
            </select>
          </label>
          <label className="text-sm">Accent
            <input type="color" className="h-10 w-16 rounded" value={acc} onChange={e=>setAcc(e.target.value)} />
          </label>
        </div>
        <div className="mt-3"><button className="btn btn-primary" onClick={save}>Save</button></div>
        <div className="text-xs text-neutral-400 mt-2">Calories are estimated using MET (easy 4 / moderate 6 / hard 8) × 3.5 × kg / 200 × minutes</div>
      </div>
    </div>
  );
}
