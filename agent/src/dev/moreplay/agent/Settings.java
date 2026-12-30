package dev.moreplay.agent;

import android.content.ClipData;
import android.os.Build;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/** Phone state a test sets up that needs no UiAutomation: mocked location and the clipboard. */
final class Settings {
    private static final String SHELL_PACKAGE = "com.android.shell";

    /**
     * Mocks the providers in $1's place and sends the point every second: an app that starts
     * listening later never gets a point that was sent only once. A line on stdin is a new point.
     * The loop ends when the agent closes the pipe or dies, so the real location always comes
     * back. A provider another app already mocks is left alone.
     */
    private static final String MOCK_SCRIPT =
            "loc=$1; mine=; busy=; now=$(dumpsys location)\n"
            + "appops set " + SHELL_PACKAGE + " android:mock_location allow\n"
            + "send() { for p in $mine; do cmd location providers set-test-provider-location $p --location $loc --accuracy 5; done; }\n"
            + "for p in gps network fused; do\n"
            + "  case \"$now\" in *\"$p provider [mock]\"*) busy=\"$busy $p\"; continue;; esac\n"
            + "  cmd location providers add-test-provider $p >/dev/null 2>&1 || continue\n"
            + "  mine=\"$mine $p\"; cmd location providers set-test-provider-enabled $p true >/dev/null 2>&1\n"
            + "done\n"
            + "if [ -n \"$mine\" ] && err=$(send 2>&1); then echo \"ok:$busy\"; else echo \"fail: $err\" | tr '\\n' ' '; echo; fi\n"
            + "exec >/dev/null 2>&1\n"
            + "while :; do\n"
            + "  read -t 1 x; rc=$?\n"
            + "  if [ $rc = 0 ]; then loc=$x; elif [ $rc -le 128 ]; then break; fi\n"
            + "  send\n"
            + "done\n"
            + "for p in $mine; do cmd location providers remove-test-provider $p; done\n"
            + "appops set " + SHELL_PACKAGE + " android:mock_location default\n";

    private Process mock;

    /** "lat,lng" mocks the location until "off" or until the agent ends. */
    String location(String value) throws Exception {
        boolean off = value.equalsIgnoreCase("off");
        String point = off ? null : point(value);
        if (Build.VERSION.SDK_INT < 31) throw new IllegalStateException("location needs Android 12 or newer");
        if (off) {
            stopMock();
            return "real location";
        }
        if (mock != null && mock.isAlive()) {
            // Moving keeps the mock up: stopping it first let the real location through in between.
            mock.getOutputStream().write((point + "\n").getBytes(StandardCharsets.UTF_8));
            mock.getOutputStream().flush();
            return "location " + point;
        }
        mock = new ProcessBuilder("sh", "-c", MOCK_SCRIPT, "moreplay-location", point)
                .redirectError(new File("/dev/null")).start();
        String line = new BufferedReader(new InputStreamReader(mock.getInputStream())).readLine();
        if (line == null || !line.startsWith("ok:")) {
            stopMock();
            throw new IllegalStateException("could not mock the location: " + line);
        }
        String busy = line.substring(3).trim();
        return "location " + point + (busy.isEmpty() ? "" : " (another app already mocks: " + busy + ")");
    }

    private static String point(String value) {
        String[] p = value.split(",", -1);
        try {
            double lat = Double.parseDouble(p[0].trim());
            double lng = Double.parseDouble(p[1].trim());
            if (p.length == 2 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return lat + "," + lng;
        } catch (NumberFormatException | ArrayIndexOutOfBoundsException ignored) {
        }
        throw new IllegalArgumentException("location must be 'lat,lng' or off, got: " + value);
    }

    private void stopMock() throws Exception {
        if (mock == null) return;
        mock.getOutputStream().close();
        if (!mock.waitFor(5, TimeUnit.SECONDS)) throw new IllegalStateException("the mocked location did not stop");
        mock = null;
    }

    /** Sets the clipboard; the value stays out of the output, since it may be a secret. */
    static String copy(String value) throws Exception {
        clipboardCall("setPrimaryClip", ClipData.newPlainText("moreplay", value));
        return "copied " + value.length() + " characters";
    }

    static String clipboard() throws Exception {
        ClipData clip = (ClipData) clipboardCall("getPrimaryClip", null);
        if (clip == null || clip.getItemCount() == 0) return "(empty)";
        ClipData.Item item = clip.getItemAt(0);
        return item.getText() != null ? item.getText().toString() : "(not text)";
    }

    /** IClipboard's methods gained parameters over the versions; fill them by type instead of by version. */
    private static Object clipboardCall(String name, ClipData clip) throws Exception {
        Object binder = Class.forName("android.os.ServiceManager").getMethod("getService", String.class).invoke(null, "clipboard");
        Object service = Class.forName("android.content.IClipboard$Stub")
                .getMethod("asInterface", android.os.IBinder.class).invoke(null, binder);
        for (Method m : Class.forName("android.content.IClipboard").getMethods()) {
            if (!m.getName().equals(name)) continue;
            Class<?>[] types = m.getParameterTypes();
            Object[] args = new Object[types.length];
            boolean named = false;
            for (int i = 0; i < types.length; i++) {
                if (types[i] == ClipData.class) args[i] = clip;
                else if (types[i] == int.class) args[i] = 0; // user 0, default device
                else if (types[i] == String.class && !named) {
                    args[i] = SHELL_PACKAGE; // the first string is the caller, the next its attribution tag
                    named = true;
                }
            }
            try {
                return m.invoke(service, args);
            } catch (InvocationTargetException e) {
                throw new IllegalStateException("clipboard: " + e.getCause(), e);
            }
        }
        throw new IllegalStateException("clipboard: no " + name + " on this Android version");
    }
}
