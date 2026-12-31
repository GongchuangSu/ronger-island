import { useState } from 'react';
import { BRICK_BLUEPRINTS, getBrickCells, getShapeName, getColorName } from '../data/brickBlueprintsData';

export function BrickGuide({ back, retry }: { back: () => void; retry?: () => void }) {
  const [model, select] = useState(BRICK_BLUEPRINTS[0]);
  const [index, go] = useState(0);
  const step = model.steps[index];
  const layers = [...new Set(step.bricks.map(b => b.y))].sort((a, b) => a - b);
  const parts = new Map<string, number>();
  for (const b of step.bricks) {
    const label = getColorName(b.color) + ' ' + getShapeName(b.shape);
    parts.set(label, (parts.get(label) ?? 0) + 1);
  }
  return (
    <section className="mx-auto max-w-3xl px-5 pt-6 pb-28 space-y-4">
      <h1 className="text-2xl font-black">积木岛 · 平面图纸</h1>
      <p>{retry ? '暂时打不开 3D 场景。' : '已开启轻量平面模式。'}选个模型，照着图纸用身边的积木搭一搭吧！</p>
      <div className="flex flex-wrap gap-2">
        {BRICK_BLUEPRINTS.map(b => <button key={b.id} aria-pressed={b === model}
          className="rounded-full border border-stone-200 px-4 py-2 bg-white aria-pressed:bg-emerald-700 aria-pressed:text-white"
          onClick={() => { select(b); go(0); }}>{b.emoji} {b.name}</button>)}
      </div>
      <article className="rounded-3xl border border-stone-200 bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">第 {index + 1} / {model.steps.length} 步 · {step.title.split(' · ').pop()}</h2>
        <p>{step.tip}</p>
        <div className="flex flex-wrap justify-center gap-4">
          {layers.map(y => <figure key={y}>
            <figcaption className="mb-2 text-center text-sm text-slate-600">第 {y + 1} 层 · 从上往下看</figcaption>
            <svg viewBox="-6 -6 14 14" className="w-60 max-w-full bg-sky-50 rounded-xl">
              {Array.from({ length: 144 }, (_, i) => <circle key={i} cx={i%12-4.5} cy={Math.floor(i/12)-4.5} r=".09" fill="#94a3b8" />)}
              {model.steps.slice(0, index + 1).map((s, i) => s.bricks.filter(b => b.y === y).map((b, j) =>
                <g key={i + '-' + j} opacity={i === index ? 1 : 0.35}>
                  {getBrickCells(b.shape,b.x,b.z,b.rot).map(([x,z]) =>
                    <rect key={x+','+z} x={x} y={z} width="1" height="1" rx=".12" fill={b.color} stroke="#475569" strokeWidth=".04"/>)}
                </g>))}
            </svg>
          </figure>)}
        </div>
        <ul className="text-sm text-slate-700">
          {[...parts].map(([label, amount]) => <li key={label} className="flex justify-between py-1">
            <span>{label}</span><strong>{amount} 块</strong>
          </li>)}
        </ul>
        <div className="flex justify-between font-bold">
          <button className="p-3 disabled:opacity-40" disabled={!index} onClick={() => go(index-1)}>上一步</button>
          <button className="rounded-full bg-emerald-700 px-6 text-white disabled:opacity-40" disabled={index === model.steps.length-1} onClick={() => go(index+1)}>下一步</button>
        </div>
      </article>
      <button className="p-3 font-bold" onClick={back}>返回奇幻岛</button>
      {retry && <button className="p-3 font-bold text-blue-800" onClick={retry}>重试 3D</button>}
    </section>
  );
}
