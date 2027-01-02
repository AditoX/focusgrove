package app.focusgrove.mobile;

import android.app.*;
import android.app.usage.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.telecom.TelecomManager;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private void tokenReady() {
        if (!isDestroyed()) web.evaluateJavascript("window.dispatchEvent(new Event('kit-token'))", null);
    }
    private final BroadcastReceiver tokenReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) { tokenReady(); }
    };
    private boolean visible;
    private volatile LoginServer login;
    private volatile boolean failed;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new LocalClient());
        web.addJavascriptInterface(new Bridge(), "FocusGroveAndroid");
        setContentView(web);
        IntentFilter filter=new IntentFilter("app.focusgrove.mobile.NEW_TOKEN");
        if(Build.VERSION.SDK_INT>=33) registerReceiver(tokenReceiver,filter,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(tokenReceiver,filter);
        Window window = getWindow();
        window.setStatusBarColor(Color.BLACK);
        window.setNavigationBarColor(Color.BLACK);
        window.getDecorView().setBackgroundColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= 35) {
            View root = findViewById(android.R.id.content);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            // The native bridge is exclusive to our bundled document.
            return true;
        }
        private WebResourceResponse denied() {
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri uri = r.getUrl();
            if (!"https".equals(uri.getScheme())) return denied();
            if (!HOST.equals(uri.getHost())) {
                return !r.isForMainFrame() && uri.getHost() != null &&
                    (uri.getHost().endsWith(".googleapis.com") ||
                     "https://focusgrove-aditox.vercel.app/android-release.json".equals(uri.toString())) ? null : denied();
            }
            String path = uri.getPath();
            if (path == null || path.contains("..") || !path.startsWith("/")) return denied();
            String mime;
            switch (path.substring(path.lastIndexOf('.') + 1)) {
                case "html": mime = "text/html"; break;
                case "js": mime = "application/javascript"; break;
                case "css": mime = "text/css"; break;
                case "svg": mime = "image/svg+xml"; break;
                case "webp": mime = "image/webp"; break;
                case "woff2": mime = "font/woff2"; break;
                default: return denied();
            }
            Map<String,String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; " +
                "img-src 'self' data:; font-src 'self' data:; connect-src https://*.googleapis.com https://focusgrove-aditox.vercel.app/android-release.json; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
            headers.put("Cache-Control", "no-store");
            try {
                return new WebResourceResponse(mime, null, 200, "OK", headers, getAssets().open(path.substring(1)));
            } catch (IOException ex) { return denied(); }
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if ("app.focusgrove.mobile.TIMER".equals(intent.getAction()))
            web.evaluateJavascript("window.dispatchEvent(new Event('grovereturn'))", null);
    }
    @Override protected void onResume() {
        super.onResume();
        visible = true;
        refresh();
    }
    @Override protected void onPause() {
        visible = false;
        super.onPause();
    }
    @Override protected void onDestroy() {
        closeLogin();
        unregisterReceiver(tokenReceiver);
        web.removeJavascriptInterface("FocusGroveAndroid");
        web.destroy();
        super.onDestroy();
    }
    private void refresh() {
        if (!isDestroyed()) web.evaluateJavascript("window.dispatchEvent(new Event('grovechange'))", null);
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        refresh();
    }
    private void openSettings(String action) {
        try {
            startActivity(new Intent(action, Uri.parse("package:" + getPackageName())));
        } catch (ActivityNotFoundException e) {
            try { startActivity(new Intent(action)); }
            catch (ActivityNotFoundException ignored) {
                Toast.makeText(this, "Open Special app access in Settings.", Toast.LENGTH_LONG).show();
            }
        }
    }

    private Map<String,String> choices() {
        PackageManager pm = getPackageManager();
        Set<String> reserved = new HashSet<>(Arrays.asList(getPackageName(), "android",
            "com.android.settings", "com.android.systemui", "com.android.phone",
            "com.android.emergency", "com.android.dialer", "com.google.android.dialer",
            getSystemService(TelecomManager.class).getDefaultDialerPackage()));
        for (ResolveInfo info : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_HOME), 0)) reserved.add(info.activityInfo.packageName);
        for (String action : new String[]{Settings.ACTION_SETTINGS, Settings.ACTION_USAGE_ACCESS_SETTINGS,
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Intent.ACTION_DIAL}) {
            for (ResolveInfo info : pm.queryIntentActivities(new Intent(action), 0))
                reserved.add(info.activityInfo.packageName);
        }
        Map<String,String> apps = new HashMap<>();
        for (ResolveInfo info : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
            String pkg = info.activityInfo.packageName;
            if (!reserved.contains(pkg)) apps.put(pkg, info.loadLabel(pm).toString());
        }
        return apps;
    }

    private void closeLogin() {
        LoginServer previous = login;
        login = null;
        if (previous != null) try { previous.close(); } catch (IOException ignored) { }
    }

    private void browse(String url) {
        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
    }

    private void loginResult(String nonce, String body) {
        if (isDestroyed()) return;
        String detail = "{nonce:" + JSONObject.quote(nonce) + ",body:" + JSONObject.quote(body) + "}";
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('google-result',{detail:" + detail + "}))", null);
    }

    private void startLogin(String nonce) {
        closeLogin();
        new Thread(() -> {
            String body = "";
            try (LoginServer pending = new LoginServer(nonce);
                 InputStream input = getAssets().open("login.html");
                 ByteArrayOutputStream page = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                for (int len; (len=input.read(buf))!=-1;) page.write(buf,0,len);
                login = pending;
                runOnUiThread(() -> {
                    if (login != pending) return;
                    if (!visible || isDestroyed()) { closeLogin(); return; }
                    try { browse(pending.url()); }
                    catch (ActivityNotFoundException e) { closeLogin(); }
                });
                body = pending.receive(page.toByteArray());
            } catch (IOException ignored) { }
            final String result = body;
            runOnUiThread(() -> loginResult(nonce, result));
        }, "KIT login").start();
    }

    private final class Bridge {
        @JavascriptInterface public String pushToken() {
            return getSharedPreferences("push",0).getString("token","");
        }
        @JavascriptInterface public void pushAccount(String uid) {
            SharedPreferences prefs=getSharedPreferences("push",0);
            if(!uid.equals(prefs.getString("uid","")))getSystemService(NotificationManager.class).cancelAll();
            prefs.edit().putString("uid",uid).apply();
            com.google.firebase.messaging.FirebaseMessaging client=com.google.firebase.messaging.FirebaseMessaging.getInstance();
            client.setAutoInitEnabled(!uid.isEmpty());
            if(uid.isEmpty())return;
            client.getToken().addOnSuccessListener(token->{
                if(!token.equals(pushToken())){
                    prefs.edit().putString("token",token).apply();
                    tokenReady();
                }
            });
        }
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (PackageManager.NameNotFoundException ignored) { return ""; }
        }
        @JavascriptInterface public void downloads() {
            runOnUiThread(() -> {
                if (!visible) return;
                try { browse("https://focusgrove-aditox.vercel.app/download/"); }
                catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Open KIT in your browser.", Toast.LENGTH_LONG).show();
                }
            });
        }
        @JavascriptInterface public boolean updateNotice(String release) {
            if (!release.matches("[0-9]+[.][0-9]+[.][0-9]+")) return false;
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (!manager.areNotificationsEnabled()) return false;
            manager.createNotificationChannel(new NotificationChannel("updates", "App updates",
                NotificationManager.IMPORTANCE_DEFAULT));
            if (manager.getNotificationChannel("updates").getImportance() == NotificationManager.IMPORTANCE_NONE)
                return false;
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("https://focusgrove-aditox.vercel.app/download/"));
            manager.notify(3, new Notification.Builder(MainActivity.this, "updates")
                .setSmallIcon(R.drawable.timer).setAutoCancel(true)
                .setContentTitle("KIT update available")
                .setContentText("Tap to download Android " + release + ".")
                .setContentIntent(PendingIntent.getActivity(MainActivity.this, 3, intent, PendingIntent.FLAG_IMMUTABLE))
                .build());
            return true;
        }
        @JavascriptInterface public void googleBrowser(String nonce) {
            runOnUiThread(() -> { if (visible) startLogin(nonce); });
        }
        @JavascriptInterface public void accountBrowser() {
            runOnUiThread(() -> {
                if (!visible) return;
                try { browse("https://focusgrove-aditox.vercel.app/#verify-email"); }
                catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Open KIT in your browser.", Toast.LENGTH_LONG).show();
                }
            });
        }
        @JavascriptInterface public String screenTime() {
            if (!FocusService.usageAllowed(MainActivity.this)) return "null";
            java.time.ZoneId zone = java.time.ZoneId.systemDefault();
            java.time.LocalDate today = java.time.LocalDate.now(zone);
            java.time.LocalDate first = today.minusDays(today.getDayOfWeek().getValue() - 1 + 21);
            long start = first.atStartOfDay(zone).toInstant().toEpochMilli();
            List<UsageStats> stats = getSystemService(UsageStatsManager.class)
                .queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, System.currentTimeMillis());
            if (stats == null) return "null";
            Map<String,long[]> totals = new HashMap<>();
            for (UsageStats row : stats) {
                long day = java.time.Instant.ofEpochMilli(row.getFirstTimeStamp())
                    .atZone(zone).toLocalDate().toEpochDay() - first.toEpochDay();
                if (day < 0 || day >= 28 || row.getTotalTimeInForeground() <= 0) continue;
                totals.computeIfAbsent(row.getPackageName(), id -> new long[28])[(int) day]
                    += row.getTotalTimeInForeground();
            }
            JSONArray apps = new JSONArray();
            Set<String> blocked = FocusService.selected(MainActivity.this);
            SharedPreferences prefs = getSharedPreferences("focus", MODE_PRIVATE);
            PackageManager pm = getPackageManager();
            try {
                for (Map.Entry<String,long[]> entry : totals.entrySet()) {
                    String pkg = entry.getKey();
                    String label = pkg;
                    String category = "Others";
                    try {
                        ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
                        label = pm.getApplicationLabel(info).toString();
                        if (info.category == ApplicationInfo.CATEGORY_PRODUCTIVITY)
                            category = "Productive";
                        if (info.category == ApplicationInfo.CATEGORY_GAME ||
                            info.category == ApplicationInfo.CATEGORY_SOCIAL ||
                            info.category == ApplicationInfo.CATEGORY_VIDEO)
                            category = "Distracting";
                    } catch (PackageManager.NameNotFoundException ignored) {}
                    if (pkg.equals(getPackageName())) category = "Productive";
                    if (blocked.contains(pkg)) category = "Distracting";
                    category = prefs.getString("category:" + pkg, category);
                    apps.put(new JSONObject().put("id",pkg).put("name",label)
                        .put("days",new JSONArray(entry.getValue())).put("kind",category));
                }
                return new JSONObject().put("first", first.toString())
                    .put("today", today.toEpochDay() - first.toEpochDay()).put("apps",apps).toString();
            } catch (JSONException e) { throw new IllegalStateException(e); }
        }
        @JavascriptInterface public String usageIcon(String pkg) {
            if (!FocusService.usageAllowed(MainActivity.this)) return "";
            try {
                android.graphics.drawable.Drawable icon = getPackageManager().getApplicationIcon(pkg);
                android.graphics.Bitmap bitmap = android.graphics.Bitmap.createBitmap(96, 96, android.graphics.Bitmap.Config.ARGB_8888);
                icon.setBounds(0, 0, 96, 96);
                icon.draw(new android.graphics.Canvas(bitmap));
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, bytes);
                return "data:image/png;base64," + android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
            } catch (PackageManager.NameNotFoundException ignored) { return ""; }
        }
        @JavascriptInterface public void categorize(String pkg, String category) {
            if (!FocusService.usageAllowed(MainActivity.this) || !pkg.matches("[a-zA-Z0-9_.]{1,255}") ||
                !Arrays.asList("Productive","Distracting","Others").contains(category)) return;
            getSharedPreferences("focus", MODE_PRIVATE).edit().putString("category:"+pkg, category).apply();
        }
        @JavascriptInterface public String apps() {
            return new JSONObject(choices()).toString();
        }
        @JavascriptInterface public void save(String ids) {
            try {
                JSONArray list = new JSONArray(ids);
                Set<String> selected = new HashSet<>();
                for (int i = 0; i < list.length(); i++) selected.add(list.getString(i));
                selected.retainAll(choices().keySet());
                getSharedPreferences("focus", MODE_PRIVATE).edit().putStringSet("apps", selected).apply();
                runOnUiThread(MainActivity.this::refresh);
            } catch (JSONException ignored) { }
        }
        @JavascriptInterface public String status() {
            Map<String,Object> result = new HashMap<>();
            result.put("selected", FocusService.selected(MainActivity.this));
            result.put("usage", FocusService.usageAllowed(MainActivity.this));
            result.put("overlay", Settings.canDrawOverlays(MainActivity.this));
            result.put("alerts", getSystemService(NotificationManager.class).areNotificationsEnabled());
            result.put("active", FocusService.active);
            result.put("failed", failed);
            return new JSONObject(result).toString();
        }
        @JavascriptInterface public void permission(String kind) {
            runOnUiThread(() -> {
                if (!visible) return;
                if ("overlay".equals(kind)) openSettings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
                if ("usage".equals(kind)) openSettings(Settings.ACTION_USAGE_ACCESS_SETTINGS);
                if ("alerts".equals(kind)) {
                    if (Build.VERSION.SDK_INT >= 33 &&
                            !getPreferences(0).getBoolean("asked", false)) {
                        getPreferences(0).edit().putBoolean("asked", true).apply();
                        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 1);
                    } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                }
            });
        }
        @JavascriptInterface public void alert(String title, String body) {
            runOnUiThread(() -> FocusService.alert(MainActivity.this, title, body));
        }
        @JavascriptInterface public void session(long until) {
            syncSession(until, false);
        }
        @JavascriptInterface public void syncSession(long until, boolean signedIn) {
            runOnUiThread(() -> {
                Intent service = new Intent(MainActivity.this, FocusService.class);
                failed = false;
                long remaining = until - System.currentTimeMillis();
                if ((!signedIn && remaining <= 0) || remaining > 14400000 || !FocusService.allowed(MainActivity.this)
                        || FocusService.selected(MainActivity.this).isEmpty()) {
                    stopService(service);
                } else if (FocusService.instance != null) {
                    FocusService.instance.configure(until, signedIn);
                } else if (visible) {
                    try { startForegroundService(service.putExtra("until", until).putExtra("sync", signedIn)); }
                    catch (RuntimeException e) { failed = true; }
                }
            });
        }
    }
}
