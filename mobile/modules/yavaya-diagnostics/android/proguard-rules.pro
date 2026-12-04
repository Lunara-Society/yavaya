# Consumer rules applied to the whole app's release (R8) build (AX-D057).
#
# expo-modules-core keeps the (Context, AppContext) constructor only for views
# that implement ExpoView. expo-gl's GLView is a TextureView, so R8 removed the
# constructor its view manager calls by reflection, and the 3D room crashed
# with "Didn't find a correct constructor for class ..." in app 0.7.4 and 0.7.5.
-keepclassmembers class * extends android.view.View {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}

# expo-gl's native side reaches its Java classes by name; keep them whole.
-keep class expo.modules.gl.** { *; }
