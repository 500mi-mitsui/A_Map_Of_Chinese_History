import type { Topic } from "../../core/types";

export function TopicPills(props: {
  all: Topic[];
  selected: Set<Topic>;
  onToggle: (t: Topic) => void;
  onClear: () => void;
}) {
  return (
    <div className="kvs">
      <div className="kv">
        <div className="kvLabel">主题筛选</div>
        <div className="pillRow">
          {props.all.map((t) => {
            const active = props.selected.has(t);
            return (
              <button
                key={t}
                className={`pill ${active ? "pillSelected" : ""}`}
                onClick={() => props.onToggle(t)}
                title={active ? "点击取消" : "点击筛选"}
              >
                {t}
              </button>
            );
          })}
          {props.selected.size > 0 ? (
            <button className="pill" onClick={props.onClear} title="清空筛选">
              清空
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}


