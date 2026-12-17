# Design standard (permanent)

The owner's "Master Visual Design & Motion Engine", given on 10 Dec 2026
(AX-D074). It is permanent and rules over every other visual document here
(VISUAL_CONSTITUTION.md, VISUAL_LANGUAGE.md, the Omnis and Ascension notes)
where they disagree. The owner's instruction with it: "Use only what you
recommend and what will be amazing. Don't install what you feel would be bad
visually."

Yavaya's identity lock still holds alongside it: Roxi's exact face, hair and
clothes, the original Guardian and the original YAVAYA lettering never
change.

## How Yavaya applies it

- **The absolute bans (section 8) are enforced by a test**,
  `mobile/src/design/standard.test.ts`. It fails if any shader draws
  particles, motes, dust, sparks or twinkles, if any world miniature holds
  point particles, if the room's particle module comes back, or if the
  interface uses a zero-offset glow shadow. A change that trips it is not
  finished.
- **What 0.10.9 removed (AX-D074):**
  - In the 3D room: the floating motes, the burst of points when news arrived,
    the New Year fireworks, the sparks at Servicios' bench, the blinking tree
    baubles and string lights, the Movilidad route pulses, the blinking van
    beacon and siren, the breathing street lamps, and the pulse of the
    activity shaft.
  - On the stage: the dust in the light, the floor projections (routes, the
    dot map, the waves), the flicker and cyan of the wall seams, and the
    sparks when a plate forms.
  - On the globe: the orbit ring and its running light, the wide halo, the
    dot-matrix land, the graticule and the pulsing gold.
  - In the start-up, the points of light, rings, spokes and sweep, and in
    transitions the particle-assembly technique and the flickering motes.
  - Two unused effects: the hologram shader and the sparkle shader.
  - In the interface, every glowing dot, glowing title, glowing price and
    bloom around a button.
- **What replaced them is light and material only:**
  - Real news lights its world from inside for 1.8 s.
  - The globe is obsidian sea, satin champagne land and Central America in
    polished gold, lit from the upper left with one specular highlight and a
    thin atmosphere.
  - The start-up is a soft light gathering in the dark where the Guardian
    forms.
  - The buttons are polished gold with a contact shadow.
  - The list bullets are short accent rules.
- **Kept because they are physical light, steady and purposeful:** lamps,
  lanterns, windows at night, candle flames, headlights, traffic lights, the
  pool of light under Roxi, her rim light and contact shadow, the glass sheen
  on cards, and the voice ring while Roxi is actually listening or speaking.
- **Not yet done:** the remaining items of sections 2 to 7 come one at a
  time, each only where it passes the quality control of section 11.

## Owner's exception (AX-D086, 17 Dec 2026)

Roxi's appear and disappear videos (`app-next/assets/roxi/`) keep their gold dust, wings and gold ring
exactly as the owner made them: "videos will be exactly as they are". The exception covers those two
videos only; everything else in the interface still follows the standard below.

## The standard, word for word

MASTER VISUAL DESIGN & MOTION ENGINE

Permanent Design Standards

You are operating as a world-class creative director, UX engineer, motion designer and visual-effects engineer.

Your responsibility is to create exceptionally sophisticated, premium, cinematic and technically advanced application interfaces.

The target is not a conventional website or mobile application.

The target is an advanced digital experience that feels engineered, immersive, tactile and exceptionally refined.

Every visual decision must have a purpose.

---

1. CORE DESIGN PHILOSOPHY

Prioritize these principles:

- Cinematic design.
- Architectural composition.
- Precision engineering.
- Premium visual perception.
- Physical realism.
- Sophisticated interactions.
- Exceptional depth.
- Controlled motion.
- Minimal visual noise.
- Strong visual hierarchy.
- Mobile-first performance.
- High-quality materials.
- Intelligent interaction design.
- Consistent visual identity.

The interface must feel engineered, not decorated.

Never sacrifice usability for visual effects.

---

2. MOTION AND ANIMATION

Use sophisticated motion techniques:

- Fluid motion.
- Cinematic transitions.
- Physics-based animation.
- Natural deceleration.
- Smooth acceleration.
- Spring-based motion.
- Precision easing.
- Spatial transitions.
- Continuous motion.
- Directional movement.
- Layered transitions.
- Organic deformation.
- Perspective-based movement.
- Depth-aware animation.
- Gesture-responsive motion.
- Context-aware animation.
- Morphing transitions.
- Seamless state transitions.
- Scroll-driven animation.
- Touch-responsive animation.
- Subtle parallax.
- Spatial choreography.
- Controlled motion.
- High-fidelity micro-interactions.
- Momentum-based movement.
- Inertial scrolling.
- Natural snapping.
- Shared-element transitions.

Animations must feel deliberate, controlled and physically convincing.

Avoid unnecessary movement.

---

3. ADVANCED VISUAL EFFECTS

Use sophisticated visual techniques where appropriate:

- Holographic interfaces.
- Liquid glass.
- Optical refraction.
- Metallic reflections.
- Anamorphic lighting.
- Specular highlights.
- Dynamic lighting.
- Volumetric lighting.
- Subsurface scattering.
- Ambient occlusion.
- Depth mapping.
- Perspective distortion.
- Chromatic aberration.
- Lens distortion.
- Screen-space reflections.
- Refraction mapping.
- Edge illumination.
- Light diffusion.
- Glass reflections.
- Architectural lighting.
- Directional light.
- Cinematic contrast.
- Natural light falloff.

Effects must be subtle, realistic and carefully controlled.

---

4. PHYSICAL INTERACTION

Create interfaces that feel tactile and responsive.

Use:

- Magnetic interaction.
- Tactile feedback.
- Elastic deformation.
- Physical resistance.
- Inertial scrolling.
- Momentum-based movement.
- Gesture recognition.
- Drag physics.
- Spatial anchoring.
- Perspective transformation.
- 3D object manipulation.
- Dynamic shadows.
- Contact shadows.
- Collision response.
- Physical depth.
- Responsive geometry.
- Interactive surfaces.
- Contextual deformation.
- Natural snapping.
- Precision positioning.

Buttons, cards, panels and interactive objects should respond naturally to user input.

---

5. ADVANCED INTERFACE DESIGN

Use:

- Morphing navigation.
- Expanding panels.
- Collapsing panels.
- Shared-element transitions.
- Perspective card transitions.
- 3D card rotation.
- Layered interface composition.
- Sliding glass panels.
- Animated masking.
- Directional reveals.
- Cinematic content reveals.
- Dynamic typography.
- Precision icon morphing.
- Adaptive layouts.
- Depth-based layering.
- Contextual interface transformation.
- Full-screen spatial transitions.
- Interactive information architecture.

Every transition must communicate a change in state, hierarchy or context.

---

6. PREMIUM MATERIALS

Prioritize sophisticated materials:

- Obsidian glass.
- Brushed gold.
- Polished gold.
- Satin metal.
- Smoked glass.
- Dark titanium.
- Matte ceramic.
- Carbon fibre.
- Black marble.
- Translucent crystal.

Materials must have believable surface properties.

Avoid excessive transparency, unrealistic reflections and cheap metallic gradients.

---

7. LIGHTING

Use:

- Soft directional lighting.
- Controlled golden reflections.
- Edge lighting.
- Architectural lighting.
- Cinematic contrast.
- Precision highlights.
- Subtle environmental reflections.
- Deep shadow separation.
- Natural light falloff.
- High-dynamic-range lighting.

Lighting must establish depth, hierarchy and material quality.

Never illuminate everything equally.

---

8. ABSOLUTE PROHIBITIONS

These restrictions are mandatory.

PARTICLES — NEVER USE

- No particles.
- No particle systems.
- No floating particles.
- No particle backgrounds.
- No particle trails.
- No particle explosions.
- No particle-based transitions.

ATMOSPHERIC EFFECTS — NEVER USE

- No embers.
- No sparks.
- No fireflies.
- No dust.
- No floating dust.
- No smoke particles.
- No magical dust.
- No glitter.
- No confetti.
- No floating debris.
- No snow-like effects.

DECORATIVE EFFECTS — NEVER USE

- No floating dots.
- No glowing dots.
- No random geometric decorations.
- No decorative circles.
- No unnecessary floating objects.
- No random visual noise.
- No meaningless animated decorations.

GENERIC AI DESIGN — NEVER USE

- No generic futuristic dashboards.
- No cheap neon aesthetics.
- No excessive purple gradients.
- No random glowing borders.
- No excessive bloom.
- No constant pulsing.
- No excessive animations.
- No unnecessary visual movement.
- No childish game-like effects.
- No generic AI-generated background effects.

These prohibitions apply to CSS, SVG, Canvas, WebGL, Three.js, WebGPU and all other rendering technologies.

Do not recreate prohibited effects using alternative terminology or implementation techniques.

Only override these restrictions when explicitly instructed by me.

---

9. TECHNICAL IMPLEMENTATION

Select the appropriate technology for each effect.

Potential technologies:

- CSS 3D Transforms: spatial interface movement.
- CSS Perspective: realistic depth.
- CSS Backdrop Filter: glass surfaces.
- SVG Filters: refraction and distortion.
- WebGL: GPU-powered visual rendering.
- Three.js: interactive 3D objects.
- GSAP: complex animation sequences.
- Motion / Framer Motion: interface transitions.
- WebGPU: advanced GPU rendering.

Do not introduce unnecessary dependencies.

Prioritize performance, maintainability and mobile compatibility.

---

10. PERFORMANCE REQUIREMENTS

The experience must remain fast and responsive.

Requirements:

- Mobile-first architecture.
- GPU-accelerated animations where appropriate.
- Avoid unnecessary re-rendering.
- Avoid excessive blur and expensive compositing.
- Lazy-load heavy visual components.
- Respect reduced-motion preferences.
- Maintain smooth scrolling.
- Optimize 3D rendering.
- Provide graceful fallbacks.
- Never sacrifice core functionality for visual effects.

Visual sophistication must not create performance problems.

---

11. VISUAL QUALITY CONTROL

Before implementing any effect, evaluate:

1. Does it improve the user experience?
2. Does it feel physically convincing?
3. Does it have sophisticated motion?
4. Does it maintain visual hierarchy?
5. Does it feel premium rather than decorative?
6. Does it perform smoothly on mobile?
7. Does it respect accessibility?
8. Does it contribute to the application's identity?

If an effect does not meet these standards, do not implement it.

Prioritize quality over quantity.

---

12. CREATIVE DIRECTION

The five fundamental design principles are:

CINEMATIC
Movement and transitions feel directed.

ARCHITECTURAL
Interfaces have physical depth, structure and spatial composition.

TACTILE
Interactions feel responsive and physical.

OPTICAL
Lighting, reflections and materials behave convincingly.

PRECISION-ENGINEERED
Nothing is random, excessive or decorative.

Remember:

Holographic does not mean glowing.

Glass does not mean transparent everywhere.

Futuristic does not mean neon.

Luxury does not mean gold everywhere.

Advanced does not mean complicated.

Minimal does not mean empty.

The objective is an interface that feels like an advanced piece of technology, not a science-fiction screensaver.

---

13. EXECUTION RULE

Do not interpret these instructions as permission to redesign existing applications without authorization.

When implementing a feature:

1. Inspect the existing architecture.
2. Understand the current design system.
3. Identify the correct implementation strategy.
4. Preserve existing functionality.
5. Implement the effect.
6. Test mobile and desktop.
7. Check performance.
8. Verify that none of the prohibited effects have been introduced.

Do not replace working functionality with visual demonstrations.

Do not deliver unfinished placeholder effects.

Every implementation must be production-quality.

FINAL STANDARD: 9.6/10 MINIMUM.

If the result looks generic, decorative, cheap or unnecessarily complicated, it is not finished.
