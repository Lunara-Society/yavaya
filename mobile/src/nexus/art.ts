/**
 * The Nexus home's art, bundled (tools/nexus/build-assets.py makes every file
 * from the owner's masters). Kept apart from the pure modules so the tests
 * and the off-phone renderer never load images.
 */
export const ROXI_ART = require('../../assets/nexus/roxi.webp');
/**
 * The same Roxi, pixel for pixel, as a PNG for the 3D room: expo-gl decodes only
 * PNG and JPEG, and a WebP there reached the graphics driver as an empty pointer
 * and crashed app 0.7.0 on the phone (AX-D052).
 */
export const ROXI_GL = require('../../assets/nexus/roxi-gl.png');
export const GLOBE_MAP = require('../../assets/nexus/globe.png');
/** The monumental black studio, built and rendered in Blender (tools/blender/studio.py). */
export const STUDIO_ART = require('../../assets/nexus/studio.webp');
/** The same studio, blurred (Gaussian, 7 px), for the focus pull (AX-D079). */
export const STUDIO_SOFT = require('../../assets/nexus/studio-soft.webp');
export const WORDMARK = require('../../assets/nexus/wordmark.webp');
export const GUARDIAN = {
  wingL: require('../../assets/nexus/guardian/wing-l.webp'),
  wingR: require('../../assets/nexus/guardian/wing-r.webp'),
  tail: require('../../assets/nexus/guardian/tail.webp'),
  body: require('../../assets/nexus/guardian/body.webp'),
  whole: require('../../assets/nexus/guardian/whole.webp'),
} as const;

export const PORTAL_ART: Readonly<Record<string, number>> = {
  mercadito: require('../../assets/nexus/portals/mercadito.webp'),
  yavayago: require('../../assets/nexus/portals/yavayago.webp'),
  services: require('../../assets/nexus/portals/services.webp'),
  work: require('../../assets/nexus/portals/work.webp'),
  community: require('../../assets/nexus/portals/community.webp'),
  sanctuary: require('../../assets/nexus/portals/sanctuary.webp'),
  animals: require('../../assets/nexus/portals/animals.webp'),
  hogar: require('../../assets/nexus/portals/hogar.webp'),
  movilidad: require('../../assets/nexus/portals/movilidad.webp'),
  salud: require('../../assets/nexus/portals/salud.webp'),
  aprender: require('../../assets/nexus/portals/aprender.webp'),
  negocios: require('../../assets/nexus/portals/negocios.webp'),
  campo: require('../../assets/nexus/portals/campo.webp'),
  barrio: require('../../assets/nexus/portals/barrio.webp'),
  diaspora: require('../../assets/nexus/portals/diaspora.webp'),
  violeta: require('../../assets/nexus/portals/violeta.webp'),
};

/** A district's full-screen scene (AX-04R art run), for the district screens. */
export const SCENE_ART: Readonly<Record<string, number>> = {
  mercadito: require('../../assets/aether/districts/mercadito.webp'),
  yavayago: require('../../assets/aether/districts/yavayago.webp'),
  services: require('../../assets/aether/districts/services.webp'),
  work: require('../../assets/aether/districts/work.webp'),
  community: require('../../assets/aether/districts/community.webp'),
  sanctuary: require('../../assets/aether/districts/sanctuary.webp'),
  animals: require('../../assets/aether/districts/animals.webp'),
  hogar: require('../../assets/aether/districts/hogar.webp'),
  movilidad: require('../../assets/aether/districts/movilidad.webp'),
  salud: require('../../assets/aether/districts/salud.webp'),
  aprender: require('../../assets/aether/districts/aprender.webp'),
  negocios: require('../../assets/aether/districts/negocios.webp'),
  campo: require('../../assets/aether/districts/campo.webp'),
  barrio: require('../../assets/aether/districts/barrio.webp'),
  diaspora: require('../../assets/aether/districts/diaspora.webp'),
};
