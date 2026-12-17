import { useAstronomy } from '../../astronomy/useAstronomy';
import { loadedEngine } from '../../astronomy/AstronomyService';
import { rimElevation, tychoSky } from './tychoSky';
import { surfacePitch } from './model';

export function TychoTargets({ onLook }: { onLook: (yaw: number, pitch: number) => void }) {
  const { displayTime } = useAstronomy();
  const sky = tychoSky(loadedEngine(), displayTime.getTime());
  return (
    <div className="tycho-targets">
      {(['sun', 'earth'] as const).map((id) => {
        const { altitude, azimuth } = sky[id];
        const name = id === 'sun' ? 'Sun' : 'Earth';
        const hidden =
          altitude < 0
            ? 'Below horizon'
            : id === 'sun' &&
                altitude < 18 &&
                altitude + (sky.sun.radius * 180) / Math.PI < rimElevation(azimuth)
              ? 'Behind terrain'
              : '';
        return (
          <button
            key={id}
            onClick={() =>
              onLook(
                (-azimuth * Math.PI) / 180,
                (Math.max(0, altitude) * Math.PI) / 180 - surfacePitch(true, 0, 'moon'),
              )
            }
            aria-label={'Look toward ' + name}
          >
            <strong>{name} ↗</strong>
            <span>
              Az {azimuth.toFixed(1)}° · Alt {altitude.toFixed(1)}°
            </span>
            {hidden && <small>{hidden}</small>}
          </button>
        );
      })}
    </div>
  );
}
