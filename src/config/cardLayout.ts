export interface CardLayoutConfig {
  /** 毕业生版底图路径（标题为“毕业生身份证”，照片框上方有毕业帽） */
  graduateTemplatePath: string;
  /** 普通参与者版底图路径（标题为“身份证”，消除照片框上方毕业帽） */
  participantTemplatePath: string;
  /** 左侧信息区奶油色覆盖块（遮盖底图原行距文字后，按紧凑行距统一重绘 5 行信息） */
  textCover: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
    bgColor: string;
  };
  /** 左侧 5 行信息的紧凑排版配置 */
  infoBlock: {
    x: number;
    startY: number;
    lineGap: number;
    sectionGap: number;
    maxWidth: number;
    fontSize: number;
    staticFontSize: number;
    color: string;
  };
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  /** 放大后的左下角正方形二维码（占卡片总宽 18.4%，印成 8.56cm 实体卡约 1.58cm） */
  qrCode: {
    x: number;
    y: number;
    size: number;
    padding: number;
    borderRadius: number;
  };
}

/**
 * 所有坐标均为相对底图宽高（naturalWidth 1296 × naturalHeight 816）的比例值（0 ~ 1）。
 * - 左侧 5 行文字（姓名、毕业年份、小组、签发人、有效期）通过奶油色圆角矩形覆盖后按紧凑行距上移重绘，
 *   为左下角放大后的 QR Code 留出充裕的垂直空间。
 * - 左下角 QR Code 尺寸放大至卡片总宽 18.4%（约 238px），使用纯白圆角背景 + margin: 2 静区。
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-template.png?v=4',
  participantTemplatePath: '/id-card-template-participant.png?v=2',
  textCover: {
    x: 0.098,
    y: 0.34,
    w: 0.608,
    h: 0.412,
    borderRadius: 0.006,
    bgColor: '#FAF3E7',
  },
  infoBlock: {
    x: 0.106,
    startY: 0.378,
    lineGap: 0.056,
    sectionGap: 0.016,
    maxWidth: 0.59,
    fontSize: 0.036,
    staticFontSize: 0.034,
    color: '#3D2B1F',
  },
  photo: {
    x: 0.718,
    y: 0.325,
    w: 0.198,
    h: 0.294,
    borderRadius: 0.008,
  },
  qrCode: {
    x: 0.014,
    y: 0.688,
    size: 0.184,
    padding: 0.004,
    borderRadius: 0.014,
  },
};
