import { useEffect, useMemo, useRef, useState } from "react";
import type { Era, Event, HistoryDataset, Ruler, SelectedItem } from "../../core/types";
import { clamp, formatYear, lowerBoundBy } from "../../core/utils";

type Props = {
  dataset: HistoryDataset;
  events: Event[];
  jumpYear: number | null;
  selected: SelectedItem;
  onSelect: (s: SelectedItem) => void;
  onViewCenterYearChange?: (year: number) => void;
  onViewStateChange?: (state: { viewYear0: number; pxPerYear: number; width: number; height: number }) => void;
};

type Hit =
  | { kind: "none" }
  | { kind: "event"; id: string }
  | { kind: "era"; id: string }
  | { kind: "ruler"; id: string };

const MIN_PX_PER_YEAR = 0.6;
const MAX_PX_PER_YEAR = 40;

export function TimelineCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dprRef = useRef(1);

  // viewYear0: 画布 x=0 对应的年份
  const [viewYear0, setViewYear0] = useState(() => -200);
  const [pxPerYear, setPxPerYear] = useState(() => 6);

  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastT: number;
    totalDx: number;
    v: number; // px/ms
  } | null>(null);

  const inertiaRef = useRef<{
    raf: number | null;
    v: number; // px/ms
    lastT: number;
  } | null>(null);

  const lastCenterYearRef = useRef<number | null>(null);

  const erasSorted = useMemo(() => {
    return [...props.dataset.eras].sort((a, b) => a.startYear - b.startYear);
  }, [props.dataset.eras]);

  const eventsSorted = useMemo(() => {
    return [...props.events].sort((a, b) => a.startYear - b.startYear);
  }, [props.events]);

  const rulersSorted = useMemo(() => {
    return [...(props.dataset.rulers || [])].sort((a, b) => a.startYear - b.startYear);
  }, [props.dataset.rulers]);

  // 用于点击命中的临时缓存（每次绘制更新）
  const hitCacheRef = useRef<{
    width: number;
    height: number;
    viewYear0: number;
    pxPerYear: number;
    eraRects: { id: string; x1: number; x2: number; y1: number; y2: number }[];
    eventDots: { id: string; cx: number; cy: number; r: number }[];
    rulerRects: { id: string; x1: number; x2: number; y1: number; y2: number }[];
  } | null>(null);

  function stopInertia() {
    const st = inertiaRef.current;
    if (st?.raf != null) cancelAnimationFrame(st.raf);
    inertiaRef.current = null;
  }

  function startInertia(v0: number) {
    stopInertia();
    const now = performance.now();
    inertiaRef.current = { raf: null, v: v0, lastT: now };

    const tick = (t: number) => {
      const st = inertiaRef.current;
      if (!st) return;
      const dt = Math.min(32, t - st.lastT);
      st.lastT = t;

      // 阻尼：每秒衰减到约 10%（可调）
      const frictionPerMs = Math.pow(0.1, dt / 1000);
      st.v *= frictionPerMs;

      if (Math.abs(st.v) < 0.01) {
        stopInertia();
        return;
      }

      const dx = st.v * dt;
      setViewYear0((y0) => y0 - dx / pxPerYear);
      st.raf = requestAnimationFrame(tick);
    };

    inertiaRef.current.raf = requestAnimationFrame(tick);
  }

  function resizeCanvasIfNeeded() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    dprRef.current = dpr;
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function yearToX(year: number, y0: number, scale: number) {
    return (year - y0) * scale;
  }

  function xToYear(x: number, y0: number, scale: number) {
    return y0 + x / scale;
  }

  function hitTest(x: number, y: number): Hit {
    const hc = hitCacheRef.current;
    if (!hc) return { kind: "none" };

    // 先命中事件点
    for (let i = hc.eventDots.length - 1; i >= 0; i--) {
      const d = hc.eventDots[i];
      const dx = x - d.cx;
      const dy = y - d.cy;
      if (dx * dx + dy * dy <= d.r * d.r) return { kind: "event", id: d.id };
    }

    // 再命中皇帝条
    for (let i = hc.rulerRects.length - 1; i >= 0; i--) {
      const r = hc.rulerRects[i];
      if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) {
        return { kind: "ruler", id: r.id };
      }
    }

    // 最后命中时期条
    for (let i = hc.eraRects.length - 1; i >= 0; i--) {
      const r = hc.eraRects[i];
      if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) {
        return { kind: "era", id: r.id };
      }
    }

    return { kind: "none" };
  }

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = dprRef.current;
    const w = canvas.width;
    const h = canvas.height;

    const y0 = viewYear0;
    const scale = pxPerYear * dpr;

    const viewStartYear = y0;
    const viewEndYear = xToYear(w, y0, scale);
    const centerYear = Math.round((viewStartYear + viewEndYear) / 2);
    if (props.onViewCenterYearChange) {
      const last = lastCenterYearRef.current;
      if (last == null || Math.abs(centerYear - last) >= 1) {
        lastCenterYearRef.current = centerYear;
        props.onViewCenterYearChange(centerYear);
      }
    }
    
    // 通知视图状态变化（用于图片层）
    if (props.onViewStateChange) {
      props.onViewStateChange({
        viewYear0: y0,
        pxPerYear,
        width: w / dpr,
        height: h / dpr,
      });
    }

    // 背景
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(11, 16, 32, 0)";
    ctx.fillRect(0, 0, w, h);

    const padTop = 10 * dpr;
    const eraY1 = 30 * dpr; // 朝代条上移
    const eraY2 = 70 * dpr; // 朝代条增高，避免文字下半截被裁切
    const axisY = 135 * dpr; // 时间轴下移，增加标签空间
    const rulerY1 = 150 * dpr;
    const rulerY2 = 175 * dpr;

    // 网格与刻度（按缩放动态选择步长）
    const approxPxPerYear = scale;
    let majorStep = 100;
    if (approxPxPerYear > 20) majorStep = 10;
    else if (approxPxPerYear > 8) majorStep = 20;
    else if (approxPxPerYear > 4) majorStep = 50;
    else majorStep = 100;

    let minorStep = majorStep / 5;
    if (majorStep === 10) minorStep = 2;
    if (majorStep === 20) minorStep = 5;

    const firstMinor =
      Math.floor(viewStartYear / minorStep) * minorStep - minorStep * 2;

    for (let y = firstMinor; y <= viewEndYear + minorStep * 2; y += minorStep) {
      const x = yearToX(y, y0, scale);
      const isMajor = y % majorStep === 0;
      ctx.strokeStyle = isMajor
        ? "rgba(255,255,255,0.12)"
        : "rgba(255,255,255,0.06)";
      ctx.lineWidth = isMajor ? 1.5 * dpr : 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, h - 12 * dpr);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = "rgba(255,255,255,0.70)";
        ctx.font = `${12 * dpr}px ui-monospace, Menlo, Monaco, Consolas, monospace`;
        ctx.textBaseline = "top";
        ctx.fillText(formatYear(y), x + 6 * dpr, padTop);
      }
    }

    // 时间轴主线
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(w, axisY);
    ctx.stroke();

    // 可见 eras：虚拟化（按 startYear）
    const eraStartIdx = Math.max(
      0,
      lowerBoundBy(erasSorted, viewStartYear - 400, (e) => e.startYear) - 1
    );
    const eraRects: { id: string; x1: number; x2: number; y1: number; y2: number }[] =
      [];

    for (let i = eraStartIdx; i < erasSorted.length; i++) {
      const era: Era = erasSorted[i];
      if (era.startYear > viewEndYear + 400) break;
      if (era.endYear < viewStartYear - 400) continue;
      const x1 = yearToX(era.startYear, y0, scale);
      const x2 = yearToX(era.endYear, y0, scale);
      const width = Math.max(2 * dpr, x2 - x1);

      const isSelected = props.selected.kind === "era" && props.selected.eraId === era.id;

      ctx.fillStyle = isSelected
        ? "rgba(124, 92, 255, 0.22)"
        : "rgba(255,255,255,0.07)";
      ctx.strokeStyle = isSelected
        ? "rgba(124, 92, 255, 0.65)"
        : "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1 * dpr;

      const y1 = eraY1;
      const y2 = eraY2;
      const r = 12 * dpr;
      roundRect(ctx, x1, y1, width, y2 - y1, r);
      ctx.fill();
      ctx.stroke();

      // 标题（垂直居中 + 自动缩小字号，确保展示完整不被裁切）
      const label = era.name;
      ctx.fillStyle = "rgba(255,255,255,0.86)";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const clipPadX = 6 * dpr;
      const clipPadY = 2 * dpr;
      const maxTextWidth = Math.max(0, width - (clipPadX * 2));

      // 根据可用宽度自动缩小字号（最多缩到 10px）
      let fontPx = 13;
      while (fontPx > 10) {
        ctx.font = `${fontPx * dpr}px ui-sans-serif, system-ui`;
        if (ctx.measureText(label).width <= maxTextWidth) break;
        fontPx -= 1;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(x1 + clipPadX, y1 + clipPadY, width - clipPadX * 2, (y2 - y1) - clipPadY * 2);
      ctx.clip();
      ctx.fillText(label, x1 + width / 2, (y1 + y2) / 2);
      ctx.restore();
      ctx.textAlign = "left";

      eraRects.push({ id: era.id, x1, x2: x1 + width, y1, y2 });
    }

    // 可见 events：虚拟化（按 startYear）
    const evStartIdx = Math.max(
      0,
      lowerBoundBy(eventsSorted, viewStartYear - 100, (e) => e.startYear) - 1
    );

    const eventDots: { id: string; cx: number; cy: number; r: number }[] = [];
    const baseR = 7 * dpr;

    // 同一年份的事件点会完全重叠，导致无法点击到其它事件。
    // 这里先统计可见范围内每个年份出现次数，用于在绘制时做轻微横向展开（保持“同一时间点”语义）。
    const dotYearCounts = new Map<number, number>();
    for (let i = evStartIdx; i < eventsSorted.length; i++) {
      const ev = eventsSorted[i];
      if (ev.startYear > viewEndYear + 100) break;
      if (ev.startYear < viewStartYear - 100) continue;
      dotYearCounts.set(ev.startYear, (dotYearCounts.get(ev.startYear) ?? 0) + 1);
    }
    const dotYearSeen = new Map<number, number>();
    
    // 多行标签布局 - 支持上下错开排列
    const LABEL_ROWS = 4; // 标签行数
    const LABEL_HEIGHT = 14 * dpr; // 每行高度
    const LABEL_BASE_OFFSET = 10 * dpr; // 第一行距离圆点的距离
    
    // 每行的已占用区域
    const labelRowsOccupied: { x1: number; x2: number }[][] = [];
    for (let row = 0; row < LABEL_ROWS; row++) {
      labelRowsOccupied.push([]);
    }
    
    // 收集需要绘制标签的事件信息
    const labelsToDraw: { ev: typeof eventsSorted[0]; x: number; labelX1: number; labelX2: number; labelWidth: number; isSelected: boolean; row: number }[] = [];

    for (let i = evStartIdx; i < eventsSorted.length; i++) {
      const ev = eventsSorted[i];
      if (ev.startYear > viewEndYear + 100) break;
      const x = yearToX(ev.startYear, y0, scale);

      // 同一年份点的横向展开
      const nSameYear = dotYearCounts.get(ev.startYear) ?? 1;
      const idxSameYear = dotYearSeen.get(ev.startYear) ?? 0;
      dotYearSeen.set(ev.startYear, idxSameYear + 1);
      const dotSpreadGap = 14 * dpr; // 点之间的间隔（像素）
      const xDot =
        nSameYear > 1 ? x + (idxSameYear - (nSameYear - 1) / 2) * dotSpreadGap : x;

      const isSelected = props.selected.kind === "event" && props.selected.eventId === ev.id;
      const r = isSelected ? baseR * 1.4 : baseR;
      const cy = axisY;

      // 连接到时期条的细线（可读性增强）
      const era = props.dataset.eras.find((e) => e.id === ev.eraId);
      if (era) {
        const eraMidY = (eraY1 + eraY2) / 2;
        ctx.strokeStyle = "rgba(255,255,255,0.10)";
        ctx.lineWidth = 1 * dpr;
        ctx.beginPath();
        ctx.moveTo(xDot, eraMidY);
        ctx.lineTo(xDot, cy - r - 2 * dpr);
        ctx.stroke();
      }

      ctx.fillStyle = isSelected ? "rgba(124, 92, 255, 0.95)" : "rgba(255,255,255,0.85)";
      ctx.strokeStyle = isSelected ? "rgba(124, 92, 255, 0.90)" : "rgba(0,0,0,0.35)";
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(xDot, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 若缩放足够，计算标签位置（支持多行错开）
      if (approxPxPerYear > 4) {
        ctx.font = `${10 * dpr}px ui-sans-serif, system-ui`;
        const labelWidth = ctx.measureText(ev.title).width;
        const labelX1 = xDot - labelWidth / 2; // 标签居中于圆点（考虑横向展开）
        const minGap = 8 * dpr;
        const labelX2 = labelX1 + labelWidth + minGap;
        
        // 寻找一个没有重叠的行
        let assignedRow = -1;
        for (let row = 0; row < LABEL_ROWS; row++) {
          const rowOccupied = labelRowsOccupied[row];
          const overlaps = rowOccupied.some(
            (occ) => !(labelX2 < occ.x1 || labelX1 > occ.x2)
          );
          if (!overlaps) {
            assignedRow = row;
            break;
          }
        }
        
        // 选中的事件强制显示在第一行
        if (isSelected) {
          assignedRow = 0;
        }
        
        if (assignedRow >= 0) {
          labelRowsOccupied[assignedRow].push({ x1: labelX1, x2: labelX2 });
          labelsToDraw.push({ ev, x: xDot, labelX1, labelX2, labelWidth, isSelected, row: assignedRow });
        }
      }

      eventDots.push({ id: ev.id, cx: xDot, cy, r: Math.max(10 * dpr, r + 6 * dpr) });
    }
    
    // 绘制所有标签和连接线
    for (const label of labelsToDraw) {
      const { ev, x, labelX1, labelWidth, isSelected, row } = label;
      const cy = axisY;
      const labelY = cy - LABEL_BASE_OFFSET - row * LABEL_HEIGHT;
      
      // 绘制连接线（从圆点到标签）
      if (row > 0) {
        ctx.strokeStyle = isSelected ? "rgba(124, 92, 255, 0.4)" : "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1 * dpr;
        ctx.beginPath();
        ctx.moveTo(x, cy - baseR - 2 * dpr);
        ctx.lineTo(x, labelY + 2 * dpr);
        ctx.stroke();
      }
      
      // 绘制标签文字
      ctx.fillStyle = isSelected ? "rgba(124, 92, 255, 0.95)" : "rgba(255,255,255,0.85)";
      ctx.font = `${10 * dpr}px ui-sans-serif, system-ui`;
      ctx.textBaseline = "bottom";
      ctx.textAlign = "center";
      ctx.fillText(ev.title, x, labelY);
    }
    
    // 恢复文本对齐
    ctx.textAlign = "left";

    // ========== 皇帝显示 ==========
    const rulerHeight = rulerY2 - rulerY1;
    const rulerRects: { id: string; x1: number; x2: number; y1: number; y2: number }[] = [];

    // 在皇帝条区域绘制背景线
    ctx.strokeStyle = "rgba(255, 180, 100, 0.15)";
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, rulerY1);
    ctx.lineTo(w, rulerY1);
    ctx.stroke();

    // 在皇帝条左侧添加标签
    ctx.fillStyle = "rgba(255, 180, 100, 0.6)";
    ctx.font = `${10 * dpr}px ui-sans-serif, system-ui`;
    ctx.textBaseline = "middle";
    ctx.fillText("皇帝", 6 * dpr, rulerY1 + rulerHeight / 2);

    // 显示皇帝信息
    const rulerStartIdx = Math.max(
      0,
      lowerBoundBy(rulersSorted, viewStartYear - 100, (r) => r.startYear) - 1
    );

    // 用于避免标签重叠
    const rulerLabelOccupied: { x1: number; x2: number }[] = [];
    // 保留左侧标签区域
    rulerLabelOccupied.push({ x1: 0, x2: 50 * dpr });

    for (let i = rulerStartIdx; i < rulersSorted.length; i++) {
      const ruler: Ruler = rulersSorted[i];
      if (ruler.startYear > viewEndYear + 100) break;
      if (ruler.endYear < viewStartYear - 100) continue;

      const rx1 = yearToX(ruler.startYear, y0, scale);
      const rx2 = yearToX(ruler.endYear, y0, scale);
      const rWidth = Math.max(2 * dpr, rx2 - rx1);

      const isSelected = props.selected.kind === "ruler" && props.selected.rulerId === ruler.id;

      // 绘制皇帝时期条
      ctx.fillStyle = isSelected 
        ? "rgba(255, 180, 100, 0.35)" 
        : "rgba(255, 170, 80, 0.18)";
      ctx.strokeStyle = isSelected 
        ? "rgba(255, 200, 120, 0.8)" 
        : "rgba(255, 170, 80, 0.35)";
      ctx.lineWidth = isSelected ? 2 * dpr : 1 * dpr;
      roundRect(ctx, rx1, rulerY1 + 2 * dpr, rWidth, rulerHeight - 4 * dpr, 3 * dpr);
      ctx.fill();
      ctx.stroke();

      // 记录点击区域
      rulerRects.push({ 
        id: ruler.id, 
        x1: rx1, 
        x2: rx1 + rWidth, 
        y1: rulerY1, 
        y2: rulerY2 
      });

      // 绘制分隔线
      ctx.strokeStyle = "rgba(255, 180, 100, 0.5)";
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(rx1, rulerY1);
      ctx.lineTo(rx1, rulerY2);
      ctx.stroke();

      // 显示皇帝名字（谥号或名字）
      const displayText = ruler.title || ruler.name;

      // 标签显示
      ctx.font = `${10 * dpr}px ui-sans-serif, system-ui`;
      const textWidth = ctx.measureText(displayText).width;
      const textX = rx1 + 3 * dpr;
      const textX2 = textX + textWidth + 6 * dpr;

      // 碰撞检测
      const overlaps = rulerLabelOccupied.some(
        (occ) => !(textX2 < occ.x1 || textX > occ.x2)
      );

      // 只要有空间就显示
      if ((isSelected || !overlaps) && rWidth > 20 * dpr && textWidth < rWidth - 6 * dpr) {
        ctx.fillStyle = isSelected 
          ? "rgba(255, 255, 255, 1)" 
          : "rgba(255, 210, 150, 0.95)";
        ctx.textBaseline = "middle";
        ctx.fillText(displayText, textX, rulerY1 + rulerHeight / 2);
        if (!isSelected) {
          rulerLabelOccupied.push({ x1: textX, x2: textX2 });
        }
      }
    }

    hitCacheRef.current = {
      width: w,
      height: h,
      viewYear0: y0,
      pxPerYear: scale,
      eraRects,
      eventDots,
      rulerRects
    };
  }

  // 监听尺寸变化与动画绘制
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf: number | null = null;

    const loop = () => {
      resizeCanvasIfNeeded();
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => {
      resizeCanvasIfNeeded();
    });
    ro.observe(canvas);

    return () => {
      if (raf != null) cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewYear0, pxPerYear, eventsSorted, erasSorted, props.selected]);

  // 跳转年份：父组件变化时，居中到该年份
  useEffect(() => {
    if (props.jumpYear == null) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width * dpr;
    // 居中：year -> x = w/2
    setViewYear0(props.jumpYear - w / 2 / (pxPerYear * dpr));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.jumpYear]);

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    stopInertia();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    setIsDragging(true);

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastT: performance.now(),
      totalDx: 0,
      v: 0
    };
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const dr = dragRef.current;
    if (!dr || !dr.active || dr.pointerId !== e.pointerId) return;
    const now = performance.now();
    const dx = e.clientX - dr.lastX;
    const dt = Math.max(1, now - dr.lastT);
    dr.lastX = e.clientX;
    dr.lastT = now;
    dr.totalDx += Math.abs(dx);
    dr.v = dx / dt;

    setViewYear0((y0) => y0 - dx / pxPerYear);
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const dr = dragRef.current;
    if (!dr || dr.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);

    // 点击：位移很小
    const isClick = dr.totalDx < 6;
    if (isClick) {
      const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const x = (e.clientX - rect.left) * dpr;
      const y = (e.clientY - rect.top) * dpr;
      const h = hitTest(x, y);
      if (h.kind === "event") props.onSelect({ kind: "event", eventId: h.id });
      else if (h.kind === "ruler") props.onSelect({ kind: "ruler", rulerId: h.id });
      else if (h.kind === "era") props.onSelect({ kind: "era", eraId: h.id });
      else props.onSelect({ kind: "none" });
      return;
    }

    // 惯性：速度足够才启动
    const v = dr.v;
    if (Math.abs(v) > 0.1) startInertia(v);
  }

  function onWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    e.preventDefault();
    stopInertia();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const x = (e.clientX - rect.left) * dpr;

    // 以指针为锚点的缩放
    const scale0 = pxPerYear * dpr;
    const anchorYear = xToYear(x, viewYear0, scale0);

    // trackpad 的 deltaY 会很小；用指数映射手感更好
    const zoomFactor = Math.exp(-e.deltaY * 0.002);
    const nextPxPerYear = clamp(pxPerYear * zoomFactor, MIN_PX_PER_YEAR, MAX_PX_PER_YEAR);
    const scale1 = nextPxPerYear * dpr;
    const nextViewYear0 = anchorYear - x / scale1;

    setPxPerYear(nextPxPerYear);
    setViewYear0(nextViewYear0);
  }

  return (
    <canvas
      ref={canvasRef}
      className={isDragging ? "dragging" : ""}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    />
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}


