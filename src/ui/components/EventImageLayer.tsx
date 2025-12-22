import { useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import type { Event, SelectedItem } from "../../core/types";

type Props = {
  events: Event[];
  viewYear0: number;
  pxPerYear: number;
  containerWidth: number;
  containerHeight: number;
  selected: SelectedItem;
  onSelectEvent: (eventId: string) => void;
};

type VisibleImage = {
  event: Event;
  x: number;
  y: number;
};

const IMAGE_SIZE = 32; // 小图片尺寸
const IMAGE_GAP = 12; // 图片间最小间距
const AXIS_Y_RATIO = 0.65; // 时间轴位置（相对于容器高度）
const VERTICAL_OFFSET_RANGE = 60; // 垂直偏移范围（上下各30px）
const MIN_VERTICAL_GAP = 8; // 垂直方向最小间距
const SAME_YEAR_X_SPREAD = IMAGE_SIZE + 10; // 同一年份图片的横向展开间距（避免完全重叠）

// 基于事件ID生成稳定的随机偏移量（-1 到 1 之间）
function getStableOffset(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash = hash & hash; // 转换为32位整数
  }
  return (hash % 200) / 100; // 返回 -1 到 1 之间的值
}

export function EventImageLayer(props: Props) {
  const { events, viewYear0, pxPerYear, containerWidth, containerHeight, selected, onSelectEvent } = props;
  const [loadedImages, setLoadedImages] = useState<Set<string>>(new Set());
  const [hoveredImage, setHoveredImage] = useState<VisibleImage | null>(null);
  const [previewPosition, setPreviewPosition] = useState<{ left: number; top: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 只显示有图片的事件
  const eventsWithImages = useMemo(() => {
    return events.filter((e) => e.imageUrl);
  }, [events]);

  // 计算可见范围内的事件及其位置
  const visibleImages = useMemo(() => {
    if (containerWidth <= 0 || pxPerYear <= 0) return [];

    const viewEndYear = viewYear0 + containerWidth / pxPerYear;
    const axisY = containerHeight * AXIS_Y_RATIO;
    // 图片显示在时间轴下方的区域（皇帝条和时间轴之间的红色框区域）
    const baseY = axisY + 50; // 基础Y位置
    const minY = baseY - VERTICAL_OFFSET_RANGE / 2; // 最小Y位置
    const maxY = baseY + VERTICAL_OFFSET_RANGE / 2; // 最大Y位置

    const result: VisibleImage[] = [];
    // 记录已占用的区域（包含x和y坐标）
    const occupiedRanges: { x1: number; x2: number; y1: number; y2: number }[] = [];

    // 同一年份图片计数，用于横向展开（解决“同一点堆叠导致丢失/点不到”的问题）
    const sameYearCounts = new Map<number, number>();
    for (const ev of eventsWithImages) {
      if (ev.startYear < viewYear0 - 100 || ev.startYear > viewEndYear + 100) continue;
      sameYearCounts.set(ev.startYear, (sameYearCounts.get(ev.startYear) ?? 0) + 1);
    }
    const sameYearSeen = new Map<number, number>();

    for (const event of eventsWithImages) {
      // 事件在可见范围外
      if (event.startYear < viewYear0 - 100 || event.startYear > viewEndYear + 100) {
        continue;
      }

      const xBase = (event.startYear - viewYear0) * pxPerYear;
      const nSame = sameYearCounts.get(event.startYear) ?? 1;
      const idxSame = sameYearSeen.get(event.startYear) ?? 0;
      sameYearSeen.set(event.startYear, idxSame + 1);
      const x =
        nSame > 1 ? xBase + (idxSame - (nSame - 1) / 2) * SAME_YEAR_X_SPREAD : xBase;
      const x1 = x - IMAGE_SIZE / 2;
      const x2 = x + IMAGE_SIZE / 2;

      // 生成稳定的垂直偏移
      const offset = getStableOffset(event.id);
      let y = baseY + offset * (VERTICAL_OFFSET_RANGE / 2);
      
      // 确保Y在允许范围内
      y = Math.max(minY, Math.min(maxY, y));
      
      const y1 = y;
      const y2 = y + IMAGE_SIZE;

      // 检查是否与已有图片在水平或垂直方向重叠
      const overlaps = occupiedRanges.some((range) => {
        // 水平方向重叠检查
        const horizontalOverlap = !(x2 + IMAGE_GAP < range.x1 || x1 - IMAGE_GAP > range.x2);
        // 垂直方向重叠检查
        const verticalOverlap = !(y2 + MIN_VERTICAL_GAP < range.y1 || y1 - MIN_VERTICAL_GAP > range.y2);
        return horizontalOverlap && verticalOverlap;
      });

      // 如果重叠，尝试调整垂直位置
      if (overlaps) {
        // 尝试向上或向下偏移，寻找不重叠的位置
        let foundPosition = false;
        const offsets = [0, -20, 20, -40, 40, -60, 60]; // 尝试的偏移量
        
        for (const tryOffset of offsets) {
          const tryY = baseY + offset * (VERTICAL_OFFSET_RANGE / 2) + tryOffset;
          const constrainedY = Math.max(minY, Math.min(maxY, tryY));
          const tryY1 = constrainedY;
          const tryY2 = constrainedY + IMAGE_SIZE;
          
          const stillOverlaps = occupiedRanges.some((range) => {
            const horizontalOverlap = !(x2 + IMAGE_GAP < range.x1 || x1 - IMAGE_GAP > range.x2);
            const verticalOverlap = !(tryY2 + MIN_VERTICAL_GAP < range.y1 || tryY1 - MIN_VERTICAL_GAP > range.y2);
            return horizontalOverlap && verticalOverlap;
          });
          
          if (!stillOverlaps) {
            y = constrainedY;
            foundPosition = true;
            break;
          }
        }
        
        // 如果所有尝试都失败，跳过这个图片
        if (!foundPosition) {
          continue;
        }
      }

      // 只有在缩放足够时显示
      if (pxPerYear > 1.5) {
        result.push({ event, x, y });
        occupiedRanges.push({ x1, x2, y1: y, y2: y + IMAGE_SIZE });
      }
    }

    return result;
  }, [eventsWithImages, viewYear0, pxPerYear, containerWidth, containerHeight]);

  // 预加载图片
  useEffect(() => {
    for (const { event } of visibleImages) {
      if (!event.imageUrl || loadedImages.has(event.id)) continue;
      // 这里不要设置 crossOrigin，否则大量图片源（如部分 CDN）不返回 CORS 头会导致预加载失败，
      // 进而因为“未加载就不渲染”导致图片永远不显示。
      const img = new Image();
      img.onload = () => setLoadedImages((prev) => new Set(prev).add(event.id));
      img.onerror = () => {
        // 加载失败时也标记，避免重复尝试；缩略图仍会渲染，由 <img> 自行决定是否显示 broken image
        setLoadedImages((prev) => new Set(prev).add(event.id));
      };
      img.src = event.imageUrl;
    }
  }, [visibleImages, loadedImages]);

  // 计算预览框的固定位置
  useEffect(() => {
    if (!hoveredImage || !containerRef.current) {
      setPreviewPosition(null);
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const previewWidth = 280;
    const previewHeight = 350; // 估算高度
    
    // 计算相对于容器的位置
    const relativeX = Math.max(10, Math.min(hoveredImage.x - previewWidth / 2, containerWidth - previewWidth - 10));
    const relativeY = hoveredImage.y - previewHeight - 10; // 显示在图片上方
    
    // 转换为视口坐标
    const left = containerRect.left + relativeX;
    let top = containerRect.top + relativeY;
    
    // 如果上方空间不足，显示在下方
    if (top < 10) {
      top = containerRect.top + hoveredImage.y + IMAGE_SIZE + 10;
    }
    
    // 确保不超出视口
    const maxTop = window.innerHeight - previewHeight - 10;
    top = Math.min(top, maxTop);
    top = Math.max(10, top);
    
    setPreviewPosition({ left, top });
  }, [hoveredImage, containerWidth, containerHeight]);

  if (visibleImages.length === 0) return null;

  return (
    <>
      <div className="eventImageLayer" ref={containerRef}>
        {visibleImages.map(({ event, x, y }) => {
          const isLoaded = loadedImages.has(event.id);
          const isSelected = selected.kind === "event" && selected.eventId === event.id;
          const isHovered = hoveredImage?.event.id === event.id;

          return (
            <div
              key={event.id}
              className={`eventImageThumb ${isSelected ? "selected" : ""} ${isHovered ? "hovered" : ""}`}
              style={{
                left: x - IMAGE_SIZE / 2,
                top: y,
                width: IMAGE_SIZE,
                height: IMAGE_SIZE,
                opacity: isLoaded ? 1 : 0.7,
              }}
              onClick={() => onSelectEvent(event.id)}
              onMouseEnter={() => setHoveredImage({ event, x, y })}
              onMouseLeave={() => setHoveredImage(null)}
              title={event.title}
            >
              <img
                src={event.imageUrl}
                alt={event.title}
                loading="lazy"
                onLoad={() => setLoadedImages((prev) => new Set(prev).add(event.id))}
              />
            </div>
          );
        })}
      </div>

      {/* 悬停放大预览 - 使用 Portal 渲染到 body，确保显示在最前 */}
      {hoveredImage && previewPosition && createPortal(
        <div
          className="eventImagePreview"
          style={{
            left: `${previewPosition.left}px`,
            top: `${previewPosition.top}px`,
          }}
          onMouseEnter={() => {}}
          onMouseLeave={() => setHoveredImage(null)}
        >
          <div className="eventImagePreviewInner">
            <img
              src={hoveredImage.event.imageUrl}
              alt={hoveredImage.event.title}
            />
            <div className="eventImagePreviewCaption">
              <div className="eventImagePreviewTitle">{hoveredImage.event.title}</div>
              {hoveredImage.event.imageCaption && (
                <div className="eventImagePreviewDesc">{hoveredImage.event.imageCaption}</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

