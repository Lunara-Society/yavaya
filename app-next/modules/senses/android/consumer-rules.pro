# The finished app leaves out code that nobody seems to call. Expo makes its views by reflection, and its own rule only
# saves the ones that are an ExpoView: expo-gl's is not (58.0.4), so without this line every room with something in 3D
# turns the whole app black, and only in a finished build. tools/phone-check would see it.
-keepclassmembers class expo.modules.gl.GLView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}
