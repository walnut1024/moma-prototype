const logoLimit = { maxWidth: 1024, maxHeight: 1024 };
const artworkLimit = { maxWidth: 4096, maxHeight: 4096 };

export const siteImageSpecs = {
  logo: {
    width: 128,
    height: 128,
    ...logoLimit,
    note: '建议使用透明背景的正方形标识。',
  },
  favicon: {
    width: 64,
    height: 64,
    maxWidth: 512,
    maxHeight: 512,
    note: '建议使用正方形 PNG 或 ICO。',
  },
  loginImage: {
    width: 1000,
    height: 720,
    ...artworkLimit,
    note: '登录页插图按原比例缩放。',
  },
};

export const portalLogoSpec = {
  width: 320,
  height: 96,
  ...logoLimit,
  note: '建议使用透明背景的横版标志。方形图标可用 128 × 128 px。',
};

const portalArtworkSpecs = {
  separate: {
    width: 2480,
    height: 960,
    ...artworkLimit,
    note: '手机端会裁切主图两侧，重要内容请避开边缘。',
  },
  overlay: {
    width: 2480,
    height: 1024,
    ...artworkLimit,
    note: '桌面端左侧叠放标题，建议主体靠右。手机端标题移到图上方，图片仍会裁切。',
  },
  wide: {
    width: 1200,
    height: 500,
    ...artworkLimit,
    note: '图片铺满展示区域，建议主体居中。',
  },
  trial: {
    width: 1200,
    height: 300,
    ...artworkLimit,
    note: '体验区使用 4:1 横图，建议主体居中。',
  },
};

export function portalArtworkSpec(layout, heroMode, hasTrials) {
  if (layout === 'panorama') return portalArtworkSpecs[heroMode === 'overlay' ? 'overlay' : 'separate'];
  if (layout === 'playground' && hasTrials) return portalArtworkSpecs.trial;
  return portalArtworkSpecs.wide;
}

export function assertSiteImageDimensions(width, height, spec, label) {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error(label + '的尺寸无法识别，请更换图片。');
  }
  const { maxWidth, maxHeight } = spec;
  if (width > maxWidth || height > maxHeight) {
    throw new Error(label + `的实际尺寸为 ${width} × ${height} px，上限为 ${maxWidth} × ${maxHeight} px。`);
  }
}
