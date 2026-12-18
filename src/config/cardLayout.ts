export interface CardLayoutConfig {
  /** 毕业生版底图路径（有毕业帽，标题：【主的小羊】毕业生身份证） */
  graduateTemplatePath: string;
  /** 普通人版底图路径（无毕业帽、右下角小羊点缀，标题：【主的小羊】身份证） */
  regularTemplatePath: string;
  /** 右下角小羊前景遮罩（绘制在个人照片上方，确保照片绝不遮挡小羊） */
  sheepOverlayPath: string;
  /** 毕业生版学士帽前景遮罩（绘制在个人照片上方，确保照片绝不遮挡帽尖与流苏） */
  capOverlayPath: string;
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
  /** 放大后的右侧照片区域 */
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  /** 左下角二维码区域（再放大 5%，左边 x=0.040 与下边 y+h=0.970 保持不变） */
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
 * - 五行信息微右移至 x=130px，等距排布（+0.076）
 * - 下方双行主题（《咩有散场，爱不打烊》与“羊群会分散，主爱不间断”）严格水平居中
 * - 照片框放大至 w: 0.232, h: 0.336，并通过前景透明遮罩把右下角小羊与毕业帽叠加在照片上方
 * - 左下角二维码再放大 5%（w: 0.156, h: 0.243），左边缘 0.040 与底边缘 0.970 保持不变
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-graduate.png?v=3',
  regularTemplatePath: '/id-card-regular.png?v=3',
  sheepOverlayPath: '/id-card-sheep-overlay.png?v=1',
  capOverlayPath: '/id-card-cap-overlay.png?v=1',
  name: {
    x: 0.26,
    y: 0.289,
    maxWidth: 0.41,
    fontSize: 0.037,
    color: '#3D2B1F',
  },
  graduationYear: {
    x: 0.395,
    y: 0.365,
    maxWidth: 0.28,
    fontSize: 0.037,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.31,
    y: 0.441,
    maxWidth: 0.35,
    fontSize: 0.037,
    color: '#3D2B1F',
  },
  photo: {
    x: 0.692,
    y: 0.314,
    w: 0.232,
    h: 0.336,
    borderRadius: 0.009,
  },
  qrCode: {
    x: 0.04,
    y: 0.727,
    w: 0.156,
    h: 0.243,
    padding: 0.004,
    borderRadius: 0.014,
  },
};
