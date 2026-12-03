import {
  COLOR_FILTER_PRESETS_BUNDLE,
  cameraColorPreset,
  colorFilterPixiMatrix,
} from '../../shared/story/ColorFilter.js';

export const STUDIO_WIDTH=1280,STUDIO_HEIGHT=720;
export { COLOR_FILTER_PRESETS_BUNDLE, cameraColorPreset };

export function studioExportSize(width=STUDIO_WIDTH,height=STUDIO_HEIGHT) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid export size');
  const scale=Math.min(1,Math.sqrt(2*1024*1024/(width*height)),1920/width,1080/height);
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}
export function verifiedStudioPreset(media,kind,id,modelId) {
  const preset=media?.entries?.[`${kind}:${id}`]?.preset;
  if(!preset || preset.status!=='script-bound-runtime-pending' || preset.modelId!==modelId || !media.models?.[modelId] || media.models[modelId].status!=='verified-local-files')throw Error('摄影预设尚未完成来源绑定');
  return preset;
}
export function studioAnimationPlan(pose,face,names) {
  const chosenFace=face.face || pose.face;
  if(!pose.motion || !chosenFace)throw Error('姿势或表情配置缺失');
  for(const animation of [pose.motion,chosenFace,pose.neck].filter(Boolean))if(!names.includes(animation))throw Error(`模型缺少配置动作：${animation}`);
  return {motion:pose.motion,face:chosenFace,neck:pose.neck || null};
}

const STUDIO_FILTER_ORDER = ['sepia', 'sepia_light', 'gray', 'mono'];

export function studioFilterMatrix(resourceId) {
  const preset = cameraColorPreset(resourceId);
  return preset ? colorFilterPixiMatrix(preset) : null;
}

export function studioFilterEntries(prefix = 'gs-photo-filter') {
  return STUDIO_FILTER_ORDER.map((resourceId) => {
    const preset = cameraColorPreset(resourceId);
    const matrix = colorFilterPixiMatrix(preset);
    return {
      resourceId,
      filterId: `${prefix}-${resourceId}`,
      preset,
      matrix,
      svgValues: matrix.map((value) => Number(value.toFixed(6))).join(' '),
    };
  });
}

export function studioFilterCss(resourceId, prefix = 'gs-photo-filter') {
  return cameraColorPreset(resourceId) ? `url(#${prefix}-${resourceId})` : 'none';
}
