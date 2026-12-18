export interface CardLayoutConfig {
  /** 毕业生版底图路径（有毕业帽，标题：【主的小羊】毕业生身份证） */
  graduateTemplatePath: string;
  /** 普通人版底图路径（无毕业帽，标题：【主的小羊】身份证） */
  regularTemplatePath: string;
  /** 姓名（x: 0.270, y: 0.355） */
  name: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 毕业年份（y: 0.435） */
  graduationYear: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 小组号码（y: 0.515） */
  cellGroup: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 右侧照片区域（x: 0.710, y: 0.315, w: 0.215, h: 0.320） */
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  /** 左下角二维码区域（x: 0.040, y: 0.760, w: 0.135, h: 0.210） */
  qrCode: {
    x: number;
    y: number;
    w: number;
    h: number;
    padding: number;
    borderRadius: number;
  };
}

/**
 * 所有坐标均为相对底图宽高（naturalWidth × naturalHeight）的比例值（0 ~ 1）。
 * - 毕业生版底图：`/id-card-graduate.png`
 * - 普通人版底图：`/id-card-regular.png`
 * - 签发人与有效期保持底图原有印刷位置不变
 * - 访问 `/card/[id]?debug=true`（或 `/card/demo?debug=true`）可实时滑块微调两套模板并复制 JSON
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-graduate.png',
  regularTemplatePath: '/id-card-regular.png',
  name: {
    x: 0.27,
    y: 0.355,
    maxWidth: 0.41,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  graduationYear: {
    x: 0.412,
    y: 0.435,
    maxWidth: 0.27,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.324,
    y: 0.515,
    maxWidth: 0.35,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  photo: {
    x: 0.71,
    y: 0.315,
    w: 0.215,
    h: 0.32,
    borderRadius: 0.01,
  },
  qrCode: {
    x: 0.04,
    y: 0.76,
    w: 0.135,
    h: 0.21,
    padding: 0.004,
    borderRadius: 0.014,
  },
};
