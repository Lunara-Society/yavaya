import { createContext, useContext } from 'react';

/**
 * Which part a scene plays in the scene host: the place on screen, the place
 * fading out behind a new one, the place peeking under a back swipe, or (the
 * home only) resting hidden under the other places. The outgoing and peeking
 * copies of other places are fresh mounts drawn for a moment. The home is never
 * copied: one home stays mounted at the bottom for the whole run, so its 3D
 * room is created once and only paused while it is hidden ('kept', AX-D071).
 */
export type SceneRole = 'current' | 'outgoing' | 'under' | 'kept';

export const SceneRoleContext = createContext<SceneRole>('current');

export const useSceneRole = (): SceneRole => useContext(SceneRoleContext);
