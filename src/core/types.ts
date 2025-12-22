export type Id = string;

export type Topic =
  | "政治"
  | "战争"
  | "经济"
  | "文化"
  | "思想"
  | "科技"
  | "外交"
  | "社会"
  | "制度"
  | "民族"
  | "考古";

export type Polity = {
  id: Id;
  name: string;
  note?: string;
};

export type EraAnalysis = {
  politics?: string; // 政治制度分析
  economy?: string; // 经济制度分析
  culture?: string; // 文化思想分析
  military?: string; // 军事/兵役制度
  examination?: string; // 选举/考试制度
  evaluation?: string; // 得失评价
};

export type Era = {
  id: Id;
  name: string;
  startYear: number; // BCE 用负数（-221 = 公元前221）
  endYear: number; // inclusive
  summary: string;
  polities?: Id[]; // Polity ids
  imageUrl?: string; // 代表性图片URL
  imageCaption?: string; // 图片说明（如人物/事件名）
  analysis?: EraAnalysis; // 深度分析（基于钱穆《中国历代政治得失》等）
};

// 皇帝/统治者
export type Ruler = {
  id: Id;
  name: string; // 皇帝名字（如：刘邦、李世民）
  title?: string; // 谥号/庙号（如：汉高祖、唐太宗）
  eraName?: string; // 年号（如：建元、贞观）
  startYear: number;
  endYear: number;
  eraId: Id; // 所属朝代
  note?: string; // 备注
};

export type Event = {
  id: Id;
  title: string;
  startYear: number;
  endYear?: number; // 若为区间事件
  eraId: Id;
  topics: Topic[];
  polities?: Id[];
  persons?: string[];
  places?: string[];
  summary: string;
  detail?: string; // 可更长的说明
  sources?: { title: string; note?: string }[];
  imageUrl?: string; // 事件相关图片URL（Wikimedia Commons等）
  imageCaption?: string; // 图片说明
};

export type HistoryDataset = {
  startYear: number;
  endYear: number;
  polities: Polity[];
  eras: Era[];
  events: Event[];
  rulers: Ruler[]; // 历代皇帝/统治者
};

export type SelectedItem =
  | { kind: "none" }
  | { kind: "era"; eraId: Id }
  | { kind: "event"; eventId: Id }
  | { kind: "ruler"; rulerId: Id };


