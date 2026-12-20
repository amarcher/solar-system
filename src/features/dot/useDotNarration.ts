import { useCallback, useEffect } from 'react';
import { useLocalVoice } from '../../journey/useReading';
import { useSpokenCue } from '../../journey/useJourneyNarration';
import type { BlueDot } from './model';

const noop = () => {};

export function useDotNarration(
  model: BlueDot | undefined,
  interrupted: boolean,
  session?: XRSession | null,
) {
  const voice = useLocalVoice(!!model?.data && model.photoReady && !model.failed && !interrupted);
  const enabled = !!model && model.guide !== 'silent';
  const index = model?.chapter;
  const finish = useCallback(() => {
    if (index !== undefined) model?.finishReading(index);
  }, [model, index]);
  useSpokenCue(
    enabled,
    voice,
    model?.guide === 'reading' ? model.narration : undefined,
    model?.stopGuide ?? noop,
    session,
    finish,
  );
  useEffect(() => {
    if (!voice) model?.stopGuide();
    return model?.stopGuide;
  }, [model, voice, session]);
  if (!voice || !model) return;
  return {
    enabled,
    label: enabled ? 'Stop journey narration' : 'Narrate journey',
    toggle: () => (enabled ? model.stopGuide() : model.narrate()),
  };
}
