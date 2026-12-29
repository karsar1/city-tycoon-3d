import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { GraphicsQuality } from '../../storage/settingsStore';

interface PostFXV2Props {
  quality: GraphicsQuality;
}

/**
 * Refined Golden-Hour Post-Processing Pipeline (SceneV2):
 *  - low: disabled for max mobile FPS (renderer ACES Filmic active)
 *  - medium: SMAA + delicate golden Bloom + soft Vignette + ACES Filmic
 *  - high / ultra: 4x MSAA + full-res N8AO + restrained Bloom + Vignette + ACES Filmic
 */
export function PostFXV2({ quality }: PostFXV2Props) {
  if (quality === 'low') return null;

  if (quality === 'medium') {
    return (
      <EffectComposer multisampling={0} frameBufferType={undefined}>
        <Bloom mipmapBlur luminanceThreshold={1.25} intensity={0.12} />
        <Vignette eskil={false} offset={0.44} darkness={0.18} />
        <SMAA />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  const isUltra = quality === 'ultra';
  return (
    <EffectComposer multisampling={4} frameBufferType={undefined}>
      <N8AO
        aoRadius={isUltra ? 0.56 : 0.48}
        distanceFalloff={0.68}
        intensity={isUltra ? 1.5 : 1.32}
        halfRes={false}
        quality={isUltra ? 'high' : 'medium'}
      />
      <Bloom mipmapBlur luminanceThreshold={1.12} intensity={isUltra ? 0.18 : 0.14} />
      <Vignette eskil={false} offset={0.44} darkness={0.18} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
