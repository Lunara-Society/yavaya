# The finished app leaves out, or renames, code that nobody seems to call. expo-gl (58.0.4) brings no rule of its own, and
# two things in it are only reached by name: its view, which Expo makes by reflection (its own rule only saves the ones
# that are an ExpoView), and GLContext.flush, which its C++ looks up. Without this, every room with something in 3D turns
# the whole app black or closes it, and only in a finished build. tools/phone-check would see it.
-keep class expo.modules.gl.** { *; }
