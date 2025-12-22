import { useState } from "react";
import type { EraAnalysis, HistoryDataset, SelectedItem } from "../../core/types";
import { formatYear } from "../../core/utils";

// 分析内容的标签配置
const analysisTabs: { key: keyof EraAnalysis; label: string; icon: string }[] = [
  { key: "politics", label: "政治", icon: "🏛" },
  { key: "examination", label: "选举", icon: "📜" },
  { key: "economy", label: "经济", icon: "💰" },
  { key: "military", label: "军事", icon: "⚔" },
  { key: "culture", label: "文化", icon: "🎨" },
  { key: "evaluation", label: "得失", icon: "⚖" },
];

export function DetailPanel(props: {
  dataset: HistoryDataset;
  selected: SelectedItem;
  filteredCount: number;
  onSelectNone: () => void;
}) {
  const { dataset, selected } = props;
  const [activeTab, setActiveTab] = useState<keyof EraAnalysis>("politics");

  if (selected.kind === "none") {
    return (
      <div className="panel">
        <div className="panelHeader">
          <div className="panelTitle">详情</div>
          <div className="muted mono">事件数：{props.filteredCount}</div>
        </div>
        <div className="panelBody">
          <div className="kvs">
            <div className="kv">
              <div className="kvLabel">怎么用</div>
              <div className="kvValue">
                - 在时间轴上<strong>横向拖拽</strong>浏览不同时期
                <br />- 用滚轮/触控板<strong>缩放</strong>（以鼠标位置为锚点）
                <br />- 点击时期条或事件点，右侧会显示详情
              </div>
            </div>
            <div className="divider" />
            <div className="kv">
              <div className="kvLabel">提示</div>
              <div className="kvValue muted">
                点击时间轴上的朝代条可查看详细的政治、经济、文化分析（基于钱穆《中国历代政治得失》）。
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (selected.kind === "era") {
    const era = dataset.eras.find((e) => e.id === selected.eraId);
    if (!era) return null;

    const hasAnalysis = era.analysis && Object.keys(era.analysis).length > 0;
    const availableTabs = analysisTabs.filter(
      (t) => era.analysis && era.analysis[t.key]
    );

    return (
      <div className="panel detailPanelEra">
        <div className="panelHeader">
          <div className="panelTitle">{era.name}</div>
          <button className="btn" onClick={props.onSelectNone}>
            关闭
          </button>
        </div>
        <div className="panelBody">
          <div className="kvs">
            <div className="kv">
              <div className="kvLabel">时间范围</div>
              <div className="kvValue mono">
                {formatYear(era.startYear)} — {formatYear(era.endYear)}
              </div>
            </div>
            <div className="kv">
              <div className="kvLabel">概览</div>
              <div className="kvValue">{era.summary}</div>
            </div>
          </div>

          {hasAnalysis && availableTabs.length > 0 && (
            <>
              <div className="divider" />
              <div className="analysisTabs">
                {availableTabs.map((tab) => (
                  <button
                    key={tab.key}
                    className={`analysisTab ${activeTab === tab.key ? "analysisTabActive" : ""}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    <span className="analysisTabIcon">{tab.icon}</span>
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="analysisContent">
                {era.analysis && era.analysis[activeTab] ? (
                  <div className="analysisText">
                    {era.analysis[activeTab]!.split("\n\n").map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                ) : (
                  <div className="muted">暂无该类别的详细分析</div>
                )}
              </div>
              <div className="analysisSource">
                <span className="muted">参考：钱穆《中国历代政治得失》</span>
              </div>
            </>
          )}

          {!hasAnalysis && (
            <>
              <div className="divider" />
              <div className="muted" style={{ fontSize: 12 }}>
                该时期的详细分析待补充
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (selected.kind === "ruler") {
    const ruler = dataset.rulers.find((r) => r.id === selected.rulerId);
    if (!ruler) return null;
    const era = dataset.eras.find((e) => e.id === ruler.eraId);

    return (
      <div className="panel detailPanelRuler">
        <div className="panelHeader">
          <div className="panelTitle">
            <span className="rulerIcon">👑</span>
            {ruler.title ? `${ruler.title} ${ruler.name}` : ruler.name}
          </div>
          <button className="btn" onClick={props.onSelectNone}>
            关闭
          </button>
        </div>
        <div className="panelBody">
          <div className="kvs">
            <div className="kv">
              <div className="kvLabel">在位时间</div>
              <div className="kvValue mono">
                {formatYear(ruler.startYear)} — {formatYear(ruler.endYear)}
                <span className="muted" style={{ marginLeft: 8 }}>
                  （{ruler.endYear - ruler.startYear + 1}年）
                </span>
              </div>
            </div>
            <div className="kv">
              <div className="kvLabel">所属朝代</div>
              <div className="kvValue">{era ? era.name : ruler.eraId}</div>
            </div>
            {ruler.title && (
              <div className="kv">
                <div className="kvLabel">谥号/庙号</div>
                <div className="kvValue">{ruler.title}</div>
              </div>
            )}
            {ruler.eraName && (
              <div className="kv">
                <div className="kvLabel">年号</div>
                <div className="kvValue eraNameList">
                  {ruler.eraName.split("/").map((name, idx) => (
                    <span key={idx} className="eraNameTag">{name}</span>
                  ))}
                </div>
              </div>
            )}
            {ruler.note && (
              <div className="kv">
                <div className="kvLabel">备注</div>
                <div className="kvValue">{ruler.note}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const ev = dataset.events.find((e) => e.id === selected.eventId);
  if (!ev) return null;
  const era = dataset.eras.find((e) => e.id === ev.eraId);

  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="panelTitle">{ev.title}</div>
        <button className="btn" onClick={props.onSelectNone}>
          关闭
        </button>
      </div>
      <div className="panelBody">
        <div className="kvs">
          <div className="kv">
            <div className="kvLabel">时间</div>
            <div className="kvValue mono">
              {formatYear(ev.startYear)}
              {typeof ev.endYear === "number" ? ` — ${formatYear(ev.endYear)}` : ""}
            </div>
          </div>
          <div className="kv">
            <div className="kvLabel">所属时期</div>
            <div className="kvValue">{era ? era.name : ev.eraId}</div>
          </div>
          <div className="kv">
            <div className="kvLabel">主题</div>
            <div className="kvValue">{ev.topics.join(" / ")}</div>
          </div>
          {ev.persons && ev.persons.length > 0 ? (
            <div className="kv">
              <div className="kvLabel">人物</div>
              <div className="kvValue">{ev.persons.join("、")}</div>
            </div>
          ) : null}
          {ev.places && ev.places.length > 0 ? (
            <div className="kv">
              <div className="kvLabel">地点</div>
              <div className="kvValue">{ev.places.join("、")}</div>
            </div>
          ) : null}
          <div className="kv">
            <div className="kvLabel">摘要</div>
            <div className="kvValue">{ev.summary}</div>
          </div>
          {ev.detail ? (
            <div className="kv">
              <div className="kvLabel">详细</div>
              <div className="kvValue">{ev.detail}</div>
            </div>
          ) : null}
          {ev.sources && ev.sources.length > 0 ? (
            <div className="kv">
              <div className="kvLabel">参考</div>
              <div className="kvValue">
                {ev.sources.map((s, idx) => (
                  <div key={`${s.title}-${idx}`}>
                    - {s.title}
                    {s.note ? <span className="muted">（{s.note}）</span> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="kv">
              <div className="kvLabel">参考</div>
              <div className="kvValue muted">（待补充）</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


