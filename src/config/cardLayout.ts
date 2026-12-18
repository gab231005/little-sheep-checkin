export interface CardLayoutConfig {
  /** 毕业生版底图路径（有毕业帽，标题：【主的小羊】毕业生身份证） */
  graduateTemplatePath: string;
  /** 普通人版底图路径（无毕业帽、右下角小羊点缀，标题：【主的小羊】身份证） */
  regularTemplatePath: string;
  /** 姓名 */
  name: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 毕业年份 */
  graduationYear: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 小组号码 */
  cellGroup: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 右侧照片区域 */
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  /** 左下角二维码区域（较前版放大 10%，左边 x=0.040 与下边 y+h=0.970 保持不变） */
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
 * 所有坐标均为相对底图宽高（naturalWidth 1296 × naturalHeight 816）的比例值（0 ~ 1）。
 * - 五行信息（姓名/毕业年份/小组/签发人/有效期）整体左移并上移，采用统一等距行距（+0.076）
 * - 《咩有散场，爱不打烊》下移至“羊群会分散，主爱不间断”正上方
 * - 左下角二维码区域放大约 10%（w: 0.149, h: 0.231），左边缘 0.040 与底边缘 0.970 保持不变
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-graduate.png?v=2',
  regularTemplatePath: '/id-card-regular.png?v=2',
  name: {
    x: 0.248,
    y: 0.289,
    maxWidth: 0.44,
    fontSize: 0.037,
    color: '#3D2B1F',
  },
  graduationYear: {
    x: 0.383,
    y: 0.365,
    maxWidth: 0.3,
    fontSize: 0.037,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.298,
    y: 0.441,
    maxWidth: 0.38,
    fontSize: 0.037,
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
    y: 0.739,
    w: 0.149,
    h: 0.231,
    padding: 0.004,
    borderRadius: 0.014,
  },
};
