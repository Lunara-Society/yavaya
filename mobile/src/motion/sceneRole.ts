import { createContext, useContext } from 'react';

/**
 * Which part a scene plays in the scene host: the place on screen, the place
 * fading out behind a new one, or the place peeking under a back swipe. The
 * outgoing and peeking copies are fresh mounts drawn for a moment, so heavy
 * work (the 3D room) belongs only to the current one (AX-D058).
 */
export type SceneRole = 'current' | 'outgoing' | 'under';

export const SceneRoleContext = createContext<SceneRole>('current');

export const useSceneRole = (): SceneRole => useContext(SceneRoleContext);
