import { useMemo } from "react";
import type { Era } from "../../core/types";
import { formatYear } from "../../core/utils";

// 为每个朝代定义独特的颜色和图标
// 图标选择原则：符合该朝代最具代表性的文化、政治、技术特征
const eraThemes: Record<string, { color: string; icon: string; bgPattern: string }> = {
  // ☀ 太阳：文明曙光，华夏始祖
  myth: { color: "#fbbf24", icon: "☀", bgPattern: "radial-gradient(circle at 30% 30%, rgba(251,191,36,0.3), transparent 60%)" },
  // 🏺 陶器：二里头文化，早期文明
  xia: { color: "#a78bfa", icon: "🏺", bgPattern: "radial-gradient(circle at 70% 40%, rgba(167,139,250,0.3), transparent 60%)" },
  // 🐢 龟甲：甲骨文，殷商占卜文化
  shang: { color: "#f97316", icon: "🐢", bgPattern: "radial-gradient(circle at 50% 50%, rgba(249,115,22,0.3), transparent 60%)" },
  // 🔔 编钟：青铜礼乐文明，宗法制度
  "zhou-west": { color: "#22d3ee", icon: "🔔", bgPattern: "radial-gradient(circle at 40% 60%, rgba(34,211,238,0.3), transparent 60%)" },
  // 📖 典籍：百家争鸣，孔子著书立说
  spring: { color: "#34d399", icon: "📖", bgPattern: "radial-gradient(circle at 60% 30%, rgba(52,211,153,0.3), transparent 60%)" },
  // ⚔ 兵器：七雄争霸，战争频仍
  warring: { color: "#f43f5e", icon: "⚔", bgPattern: "radial-gradient(circle at 30% 70%, rgba(244,63,94,0.3), transparent 60%)" },
  // 🏛 宫殿：大一统帝国，秦始皇统一制度
  qin: { color: "#6366f1", icon: "🏛", bgPattern: "radial-gradient(circle at 50% 40%, rgba(99,102,241,0.3), transparent 60%)" },
  // 👑 皇冠：大汉帝国，汉武盛世
  "han-west": { color: "#ec4899", icon: "👑", bgPattern: "radial-gradient(circle at 40% 50%, rgba(236,72,153,0.3), transparent 60%)" },
  // 📜 诏书：王莽改制，托古改制
  xin: { color: "#78716c", icon: "📜", bgPattern: "radial-gradient(circle at 60% 60%, rgba(120,113,108,0.3), transparent 60%)" },
  // 📃 纸张：蔡伦改进造纸术，四大发明
  "han-east": { color: "#14b8a6", icon: "📃", bgPattern: "radial-gradient(circle at 50% 30%, rgba(20,184,166,0.3), transparent 60%)" },
  // ⚔ 交锋：魏蜀吴三国鼎立，群雄逐鹿
  three: { color: "#ef4444", icon: "⚔", bgPattern: "radial-gradient(circle at 30% 50%, rgba(239,68,68,0.3), transparent 60%)" },
  // ✍ 书法：王羲之书圣，魏晋风度
  jin: { color: "#a3e635", icon: "✍", bgPattern: "radial-gradient(circle at 70% 70%, rgba(163,230,53,0.3), transparent 60%)" },
  // 🪷 莲花：佛教兴盛，石窟艺术
  nanbei: { color: "#8b5cf6", icon: "🪷", bgPattern: "radial-gradient(circle at 40% 40%, rgba(139,92,246,0.3), transparent 60%)" },
  // 🌊 河流：大运河贯通南北
  sui: { color: "#06b6d4", icon: "🌊", bgPattern: "radial-gradient(circle at 60% 50%, rgba(6,182,212,0.3), transparent 60%)" },
  // 🏮 灯笼：盛唐繁华，万国来朝
  tang: { color: "#f59e0b", icon: "🏮", bgPattern: "radial-gradient(circle at 50% 60%, rgba(245,158,11,0.4), transparent 60%)" },
  // 🗺 版图：五代更迭，十国并存
  five: { color: "#64748b", icon: "🗺", bgPattern: "radial-gradient(circle at 30% 40%, rgba(100,116,139,0.3), transparent 60%)" },
  // 🎨 艺术：文治繁荣，书画鼎盛
  song: { color: "#10b981", icon: "🎨", bgPattern: "radial-gradient(circle at 70% 30%, rgba(16,185,129,0.3), transparent 60%)" },
  // 🐎 骏马：蒙古铁骑，横跨欧亚
  yuan: { color: "#3b82f6", icon: "🐎", bgPattern: "radial-gradient(circle at 40% 70%, rgba(59,130,246,0.3), transparent 60%)" },
  // ⛵ 宝船：郑和下西洋，航海壮举
  ming: { color: "#dc2626", icon: "⛵", bgPattern: "radial-gradient(circle at 50% 50%, rgba(220,38,38,0.3), transparent 60%)" },
  // 🐉 龙纹：皇权至上，龙袍龙椅
  qing: { color: "#eab308", icon: "🐉", bgPattern: "radial-gradient(circle at 60% 40%, rgba(234,179,8,0.3), transparent 60%)" },
  // 🔥 烈火：列强入侵，革命烽火
  modern: { color: "#f472b6", icon: "🔥", bgPattern: "radial-gradient(circle at 30% 60%, rgba(244,114,182,0.3), transparent 60%)" },
  // 🌅 曙光：共和建立，民族复兴
  roc: { color: "#22c55e", icon: "🌅", bgPattern: "radial-gradient(circle at 70% 50%, rgba(34,197,94,0.3), transparent 60%)" },
};

const defaultTheme = { color: "#7c5cff", icon: "🏛", bgPattern: "radial-gradient(circle at 50% 50%, rgba(124,92,255,0.3), transparent 60%)" };

export function EraImagePanel(props: {
  eras: Era[];
  activeYear: number | null;
}) {
  const activeEra = useMemo(() => {
    if (props.activeYear == null) return null;
    const y = props.activeYear;
    return props.eras.find((e) => y >= e.startYear && y <= e.endYear) ?? null;
  }, [props.eras, props.activeYear]);

  if (!activeEra) {
    return (
      <div className="eraImagePanel eraImagePanelEmpty">
        <div className="eraImagePlaceholder">
          <div className="eraImagePlaceholderIcon">📜</div>
          <div className="muted">拖拽时间轴或点击下方朝代查看</div>
        </div>
      </div>
    );
  }

  const theme = eraThemes[activeEra.id] || defaultTheme;

  return (
    <div className="eraImagePanel" style={{ background: theme.bgPattern }}>
      <div className="eraImageContent" key={activeEra.id}>
        <div 
          className="eraIconBox"
          style={{ 
            borderColor: theme.color,
            boxShadow: `0 0 30px ${theme.color}40, inset 0 0 20px ${theme.color}20`
          }}
        >
          <span className="eraIconEmoji">{theme.icon}</span>
          <div className="eraIconLabel" style={{ color: theme.color }}>
            {activeEra.imageCaption || activeEra.name}
          </div>
        </div>
        <div className="eraImageInfo">
          <div className="eraImageTitle" style={{ color: theme.color }}>
            {activeEra.name}
          </div>
          <div className="eraImageYears">
            {formatYear(activeEra.startYear)} — {formatYear(activeEra.endYear)}
          </div>
          <div className="eraImageSummary">{activeEra.summary}</div>
        </div>
      </div>
    </div>
  );
}

