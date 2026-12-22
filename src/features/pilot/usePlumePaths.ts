import { useState } from 'react';
import { hidePlumeLabel, plumeAnswer, plumeLabel, plumeRequest } from './ioEruption';

export function usePlumePaths(onIo: boolean, hover: () => void) {
  const [visible, setVisible] = useState(false);
  if (!onIo && visible) setVisible(false);
  function change(show: boolean) {
    if (show && !visible) hover();
    setVisible(show);
    return show ? plumeAnswer() : 'Plume comparison hidden. The illustrated vent stays active.';
  }
  return {
    visible: visible && onIo,
    label: visible ? hidePlumeLabel : plumeLabel,
    toggle: () => change(!visible),
    answer(message: string) {
      if (!onIo) return;
      const action = plumeRequest(message, visible);
      if (action === 'explain') return plumeAnswer();
      if (action) return change(action === 'show');
    },
  };
}
