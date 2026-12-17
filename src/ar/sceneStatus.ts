/** How far the scene has got, written by the scene and read by the loading notice. */
export interface SceneStatus {
  /** The scene's code and pictures have arrived. */
  mounted: boolean;
  /** The headset has found the viewer's head. */
  tracked: boolean;
  /** The solar system has been put in front of the viewer. */
  placed: boolean;
  error: string | null;
}

export const createSceneStatus = (): SceneStatus => ({ mounted: false, tracked: false, placed: false, error: null });
