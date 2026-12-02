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
  graduationYear: {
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
 * 适配最新版【主的小羊】毕业生身份证底图（无下划线）：
 * - 姓名 (Name) : 后起始 x=0.275, y=0.388
 * - 毕业年份 (Graduate Year) : 后起始 x=0.412, y=0.463
 * - 小组 (Cell Group) : 后起始 x=0.324, y=0.535（直接填 001/003/005，无前缀）
 * - 右侧小羊美照内层虚线框内域：x=0.718, y=0.325, w=0.198, h=0.294
 * - 左下角白底虚线框内域：x=0.052, y=0.788, w=0.114, h=0.156
 *
 * 访问 `/card/[id]?debug=true`（或 `/card/demo?debug=true`）可通过滑块微调并一键复制 JSON。
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  templatePath: '/id-card-template.png?v=3',
  photo: {
    x: 0.718,
    y: 0.325,
    w: 0.198,
    h: 0.294,
    borderRadius: 0.008,
  },
  name: {
    x: 0.275,
    y: 0.388,
    maxWidth: 0.39,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  graduationYear: {
    x: 0.412,
    y: 0.463,
    maxWidth: 0.24,
    fontSize: 0.038,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.324,
    y: 0.535,
    maxWidth: 0.32,
    fontSize: 0.038,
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
