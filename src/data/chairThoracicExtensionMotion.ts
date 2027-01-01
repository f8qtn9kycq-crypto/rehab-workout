import type { CustomMotion } from './exerciseMotion';
export const chairThoracicExtensionMotion: CustomMotion = {
  source: '/exercise-visuals/detail/shoulder-neck-thoracic-extension-chair/breathing-style-v2.webp',
  sourceSha256: 'f6a53e95e38b655cea40555917a1458ddaf7ff5546210949f89deb9b5dd69fb3',
  sourceSize:[1654,951],canvasSize:[414,475],playback:'cycle',frameCount:40,frameInterval:70,background:'#fbf7ee',
  createRenderer:async(canvas,image,signal)=>{const {createChairThoracicExtensionRenderer}=await import('../utils/chairThoracicExtensionRenderer');return createChairThoracicExtensionRenderer(canvas,image,signal);},
};
