import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import type { SelectedItem, Topic, Ruler } from "../core/types";
import { historyDataset } from "../data/history";
import { filterEvents, type Filters } from "../core/filtering";
import { uniq, normalizeText } from "../core/utils";
import { DetailPanel } from "./components/DetailPanel";
import { EraImagePanel } from "./components/EraImagePanel";
import { EraNav } from "./components/EraNav";
import { EventImageLayer } from "./components/EventImageLayer";
import { TimelineCanvas } from "./components/TimelineCanvas";
import { TopicPills } from "./components/TopicPills";

// 搜索皇帝
function filterRulers(rulers: Ruler[], query: string): Ruler[] {
  const q = normalizeText(query);
  if (!q) return [];
  return rulers.filter((r) => {
    const hay = normalizeText(
      [r.name, r.title || "", r.eraName || "", r.note || ""].join(" ")
    );
    return hay.includes(q);
  });
}

export function App() {
  const dataset = historyDataset;

  const allTopics = useMemo(() => {
    const t = dataset.events.flatMap((e) => e.topics);
    return uniq(t);
  }, [dataset.events]);

  const [query, setQuery] = useState("");
  const [jumpYearText, setJumpYearText] = useState("1840");
  const [selectedTopics, setSelectedTopics] = useState<Set<Topic>>(new Set());
  const [selected, setSelected] = useState<SelectedItem>({ kind: "none" });
  const [viewCenterYear, setViewCenterYear] = useState<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [viewState, setViewState] = useState<{
    viewYear0: number;
    pxPerYear: number;
    width: number;
    height: number;
  } | null>(null);

  const handleViewStateChange = useCallback(
    (state: { viewYear0: number; pxPerYear: number; width: number; height: number }) => {
      setViewState(state);
    },
    []
  );

  const filters: Filters = useMemo(
    () => ({ query, topics: selectedTopics }),
    [query, selectedTopics]
  );

  const filteredEvents = useMemo(() => {
    return filterEvents(dataset.events, filters);
  }, [dataset.events, filters]);

  // 搜索匹配的皇帝
  const matchedRulers = useMemo(() => {
    return filterRulers(dataset.rulers, query);
  }, [dataset.rulers, query]);

  const jumpYear = useMemo(() => {
    const raw = jumpYearText.trim();
    if (!raw) return null;
    const n = Number(raw);
    if (Number.isNaN(n) || !Number.isFinite(n)) return null;
    return Math.round(n);
  }, [jumpYearText]);

  // 用于防止重复跳转
  const lastSearchJumpRef = useRef<string>("");

  // 搜索结果自动跳转
  useEffect(() => {
    const q = query.trim();
    if (!q || q === lastSearchJumpRef.current) return;

    // 优先跳转到匹配的皇帝
    if (matchedRulers.length > 0) {
      const ruler = matchedRulers[0];
      const targetYear = Math.round((ruler.startYear + ruler.endYear) / 2);
      setJumpYearText(String(targetYear));
      setSelected({ kind: "ruler", rulerId: ruler.id });
      lastSearchJumpRef.current = q;
      return;
    }

    // 其次跳转到匹配的事件
    if (filteredEvents.length > 0 && filteredEvents.length < dataset.events.length) {
      const ev = filteredEvents[0];
      const targetYear = ev.startYear;
      setJumpYearText(String(targetYear));
      setSelected({ kind: "event", eventId: ev.id });
      lastSearchJumpRef.current = q;
      return;
    }
  }, [query, matchedRulers, filteredEvents, dataset.events.length]);

  // 清空搜索时重置跳转记录
  useEffect(() => {
    if (!query.trim()) {
      lastSearchJumpRef.current = "";
    }
  }, [query]);

  return (
    <div className="app">
      <div className="topbar">
        <div className="topbarInner">
          <div className="brand">
            <div className="brandTitle">中国历史导图</div>
            <div className="brandSub">横向拖拽 · 缩放 · 搜索 · 事件详情</div>
          </div>

          <div className="toolbar">
            <div className="field">
              <span className="muted">搜索</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="事件 / 人物 / 地点 / 关键词"
              />
            </div>
            <div className="field fieldSmall">
              <span className="muted">跳转</span>
              <input
                value={jumpYearText}
                onChange={(e) => setJumpYearText(e.target.value)}
                placeholder="年份(如 755)"
                inputMode="numeric"
              />
            </div>
            <button
              className="btn btnPrimary"
              onClick={() => {
                setQuery("");
                setSelectedTopics(new Set());
                setSelected({ kind: "none" });
              }}
            >
              重置
            </button>
          </div>
        </div>
      </div>

      <div className={`layout ${sidebarCollapsed ? "sidebarCollapsed" : ""}`}>
        <div className="panel timelineWrap">
          <div className="hintRow">
            <div>
              <span className="muted">
                拖拽移动 · 滚轮缩放（以指针为锚点）· 点击时期/事件看详情
              </span>
            </div>
            <div className="muted mono">过滤后事件数：{filteredEvents.length}</div>
          </div>
          <div className="canvasHost">
            <TimelineCanvas
              dataset={dataset}
              events={filteredEvents}
              jumpYear={jumpYear}
              selected={selected}
              onSelect={setSelected}
              onViewCenterYearChange={setViewCenterYear}
              onViewStateChange={handleViewStateChange}
            />
            {viewState && (
              <EventImageLayer
                events={filteredEvents}
                viewYear0={viewState.viewYear0}
                pxPerYear={viewState.pxPerYear}
                containerWidth={viewState.width}
                containerHeight={viewState.height}
                selected={selected}
                onSelectEvent={(id) => setSelected({ kind: "event", eventId: id })}
              />
            )}
          </div>
          <EraImagePanel eras={dataset.eras} activeYear={viewCenterYear} />
          <div className="eraNavHost">
            <EraNav
              eras={dataset.eras}
              activeYear={viewCenterYear}
              onJumpToYear={(year) => setJumpYearText(String(year))}
            />
          </div>
        </div>

        <button
          className="sidebarToggle"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "展开侧边栏" : "收缩侧边栏"}
        >
          {sidebarCollapsed ? "◀" : "▶"}
        </button>

        <div className={`sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
          {!sidebarCollapsed && (
            <>
              <div className="panel">
                <div className="panelHeader">
                  <div className="panelTitle">筛选</div>
                  <div className="muted mono">
                    主题：{selectedTopics.size}/{allTopics.length}
                  </div>
                </div>
                <div className="panelBody">
                  <TopicPills
                    all={allTopics}
                    selected={selectedTopics}
                    onToggle={(t) => {
                      setSelectedTopics((prev) => {
                        const next = new Set(prev);
                        if (next.has(t)) next.delete(t);
                        else next.add(t);
                        return next;
                      });
                    }}
                    onClear={() => setSelectedTopics(new Set())}
                  />
                  <div className="divider" />
                  <div className="muted" style={{ fontSize: 12, lineHeight: 1.6 }}>
                    说明：当前是"结构 + 样例事件"。你可以按时期持续补充更多事件与详细文本，
                    时间轴会自动支持更多数据。
                  </div>
                </div>
              </div>

              <DetailPanel
                dataset={dataset}
                selected={selected}
                filteredCount={filteredEvents.length}
                onSelectNone={() => setSelected({ kind: "none" })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}


