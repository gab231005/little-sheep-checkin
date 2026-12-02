export interface CardLayoutConfig {
  templatePath: string;
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  name: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  cellGroup: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  graduationYear: {
    overrideGraduationYear: boolean;
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
    bgColor: string;
    color: string;
  };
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
 * 适配新版【主的小羊】毕业生身份证底图：
 * - 姓名横线：x=0.277..0.544, y=0.397
 * - 身份年份（2026）：x=0.456..0.517, y=0.426..0.473
 * - 小组号码横线（直接填 001/003/005，无前缀）：x=0.373..0.590, y=0.540
 * - 右侧小羊美照内层虚线框内域：x=0.718, y=0.325, w=0.198, h=0.294
 * - 左下角白底虚线框内域（白底遮盖原条形码并居中绘制二维码）：x=0.052, y=0.788, w=0.114, h=0.156
 *
 * 访问 `/card/[id]?debug=true`（或 `/card/demo?debug=true`）可通过可视化滑块实时微调并一键复制 JSON。
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  templatePath: '/id-card-template.png',
  photo: {
    x: 0.718,
    y: 0.325,
    w: 0.198,
    h: 0.294,
    borderRadius: 0.008,
  },
  name: {
    x: 0.284,
    y: 0.388,
    maxWidth: 0.254,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.388,
    y: 0.531,
    maxWidth: 0.195,
    fontSize: 0.04,
    color: '#3D2B1F',
  },
  graduationYear: {
    overrideGraduationYear: false,
    x: 0.456,
    y: 0.426,
    w: 0.061,
    h: 0.047,
    fontSize: 0.039,
    bgColor: '#FAF3E5',
    color: '#3D2B1F',
  },
  qrCode: {
    x: 0.052,
    y: 0.788,
    w: 0.114,
    h: 0.156,
    padding: 0.003,
    borderRadius: 0.008,
  },
};
