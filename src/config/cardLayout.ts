export interface CardLayoutConfig {
  /** 毕业生版底图路径（标题为“毕业生身份证”，照片框上方有毕业帽） */
  graduateTemplatePath: string;
  /** 普通参与者版底图路径（标题为“身份证”，消除照片框上方毕业帽） */
  participantTemplatePath: string;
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
 * 两种版本底图尺寸与表单坐标完全一致：
 * - 毕业年份为 "2027 SEM 1"（兼容 "2027 SEM1"）时自动选用 graduateTemplatePath（毕业生版本）
 * - 其他毕业年份（如 "2027 SEM 2"、"2028 SEM 1" 等）自动选用 participantTemplatePath（普通参与者版本）
 */
export const DEFAULT_CARD_LAYOUT: CardLayoutConfig = {
  graduateTemplatePath: '/id-card-template.png?v=4',
  participantTemplatePath: '/id-card-template-participant.png?v=1',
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
    maxWidth: 0.26,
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
