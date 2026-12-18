export interface CardLayoutConfig {
  /** 毕业生版底图路径（2544×1600，有毕业帽，标题：【主的小羊】毕业生身份证） */
  graduateTemplatePath: string;
  /** 普通人版底图路径（2544×1600，基于最新高清底图 id-card-template.png） */
  regularTemplatePath: string;
  /** 右下角小羊前景遮罩（绘制在个人照片最上层，确保照片绝不遮挡趴在相框角上的小羊） */
  sheepOverlayPath: string;
  /** 毕业生版学士帽前景遮罩（绘制在个人照片最上层，确保照片绝不遮挡帽尖与流苏） */
  capOverlayPath: string;
  /** 姓名（对齐底图“姓名 (Name) :”横线） */
  name: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 毕业年份（对齐底图“毕业年份 (Graduate Year) :”横线） */
  graduationYear: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 小组（对齐底图“小组 (Cell Group) :”横线） */
  cellGroup: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    color: string;
  };
  /** 右侧贴照片处（严格贴合内层虚线框，前景小羊图层置顶叠加在其上方） */
  photo: {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
  };
  /** 左下角二维码区域（覆盖原占位条形码，保留 margin: 2 白色静区） */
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
 * 所有坐标均为相对底图宽高（naturalWidth 2544 × naturalHeight 1600）的比例值（0 ~ 1）。
 * 图层绘制顺序：底图 -> 个人照片（圆角 cover）-> 右下角前景小羊（& 毕业生学士帽）-> 文字 -> 左下角低密度短码 QR。
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-graduate.png?v=8',
  regularTemplatePath: '/id-card-regular.png?v=8',
  sheepOverlayPath: '/id-card-sheep-overlay.png?v=3',
  capOverlayPath: '/id-card-cap-overlay.png?v=2',
  name: {
    x: 0.265,
    y: 0.336,
    maxWidth: 0.335,
    fontSize: 0.036,
    color: '#3D2B1F',
  },
  graduationYear: {
    x: 0.398,
    y: 0.411,
    maxWidth: 0.21,
    fontSize: 0.036,
    color: '#3D2B1F',
  },
  cellGroup: {
    x: 0.312,
    y: 0.487,
    maxWidth: 0.29,
    fontSize: 0.036,
    color: '#3D2B1F',
  },
  photo: {
    x: 0.696,
    y: 0.321,
    w: 0.223,
    h: 0.324,
    borderRadius: 0.01,
  },
  qrCode: {
    x: 0.085,
    y: 0.7094,
    w: 0.1325,
    h: 0.2106,
    padding: 0.004,
    borderRadius: 0.012,
  },
};
