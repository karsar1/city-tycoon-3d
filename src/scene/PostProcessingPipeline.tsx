import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { GraphicsQuality } from '../storage/settingsStore';

interface PostProcessingPipelineProps {
  quality: GraphicsQuality;
}

/**
 * Единый пайплайн постобработки, масштабируемый по пресетам графики:
 * - low: отключён (максимальный FPS на мобильных/слабых GPU).
 * - medium: SMAA + деликатный Bloom + лёгкая Vignette + ACES Filmic.
 * - high: WebGL2 MSAA (4x) + full-res N8AO + сдержанный Bloom + Vignette + ACES Filmic.
 * - ultra: WebGL2 MSAA (4x) + full-res N8AO (high) + сдержанный Bloom + Vignette + ACES Filmic.
 *
 * ToneMapping выполняется ровно ОДИН раз в конце пайплайна (на WebGLRenderer
 * при активном EffectComposer выставлен THREE.NoToneMapping).
 */
export function PostProcessingPipeline({ quality }: PostProcessingPipelineProps) {
  if (quality === 'low') return null;

  if (quality === 'medium') {
    return (
      <EffectComposer multisampling={0} frameBufferType={undefined}>
        <Bloom mipmapBlur luminanceThreshold={1.55} intensity={0.06} />
        <Vignette eskil={false} offset={0.42} darkness={0.14} />
        <SMAA />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  const isUltra = quality === 'ultra';
  return (
    <EffectComposer multisampling={4} frameBufferType={undefined}>
      <N8AO
        aoRadius={isUltra ? 0.72 : 0.62}
        distanceFalloff={0.65}
        intensity={isUltra ? 1.55 : 1.38}
        halfRes={false}
        quality={isUltra ? 'high' : 'medium'}
      />
      <Bloom mipmapBlur luminanceThreshold={1.55} intensity={isUltra ? 0.09 : 0.07} />
      <Vignette eskil={false} offset={0.42} darkness={0.14} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
