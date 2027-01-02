package app.focusgrove.mobile;

import android.app.*;
import android.app.usage.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.TextView;
import java.util.*;

public final class FocusService extends Service {
    static volatile boolean active;
    static FocusService instance;
    private boolean sync;
    private final Handler main = new Handler(Looper.getMainLooper());
    private long deadline, elapsedDeadline, start, lastEvent;
    private Set<String> apps;
    private UsageStatsManager usage;
    private WindowManager windows;
    private TextView popup;
    private String foreground;
    private boolean handled;

    static Set<String> selected(Context ctx) {
        return ctx.getSharedPreferences("focus", MODE_PRIVATE).getStringSet("apps", Collections.emptySet());
    }
    static boolean usageAllowed(Context ctx) {
        AppOpsManager ops = ctx.getSystemService(AppOpsManager.class);
        return ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                android.os.Process.myUid(), ctx.getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }
    static boolean allowed(Context ctx) {
        return Settings.canDrawOverlays(ctx) && usageAllowed(ctx);
    }

    private static Intent open(Context ctx, boolean timer) {
        return new Intent(ctx, MainActivity.class)
            .setAction(timer ? "app.focusgrove.mobile.TIMER" : Intent.ACTION_MAIN)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK |
            Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }
    private static Notification.Builder notification(Context ctx, boolean ongoing) {
        String id = ongoing ? "focus" : "alerts";
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(id,
            ongoing ? "App blocking" : "Timer and group chat",
            ongoing ? NotificationManager.IMPORTANCE_LOW : NotificationManager.IMPORTANCE_DEFAULT));
        return new Notification.Builder(ctx, id).setSmallIcon(R.drawable.timer)
            .setColor(0xff205d42).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(PendingIntent.getActivity(ctx, 0, open(ctx, ongoing), PendingIntent.FLAG_IMMUTABLE));
    }
    static void alert(Context ctx, String title, String body) {
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager.areNotificationsEnabled()) manager.notify(2, notification(ctx, false)
            .setContentTitle(title).setContentText(body).setAutoCancel(true).build());
    }

    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int id) {
        instance = this;
        configure(intent.getLongExtra("until", 0), intent.getBooleanExtra("sync", false));
        return START_NOT_STICKY;
    }
    void configure(long until, boolean standby) {
        long now = System.currentTimeMillis();
        sync = standby;
        deadline = until;
        elapsedDeadline = SystemClock.elapsedRealtime() + Math.min(14400000L, deadline - now);
        apps = selected(this);
        Notification.Builder note = notification(this, true).setOngoing(true)
            .setContentTitle("FocusGrove · App blocking on").setContentText("Open your timer to pause")
            .setWhen(deadline).setUsesChronometer(true).setChronometerCountDown(true);
        if (deadline <= now) note.setContentTitle("FocusGrove · Timer sync ready").setContentText("Waiting for a focus session").setUsesChronometer(false).setShowWhen(false);
        if (Build.VERSION.SDK_INT >= 31)
            note.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        startForeground(1, note.build());
        usage = getSystemService(UsageStatsManager.class);
        windows = getSystemService(WindowManager.class);
        main.removeCallbacksAndMessages(null);
        clear();
        start = now - 5000;
        lastEvent = start - 1;
        active = deadline > now;
        if (active) poll();
    }

    private boolean valid() {
        return System.currentTimeMillis() < deadline && SystemClock.elapsedRealtime() < elapsedDeadline &&
            !apps.isEmpty() && allowed(this);
    }
    private boolean unlocked() {
        return getSystemService(PowerManager.class).isInteractive() &&
            !getSystemService(KeyguardManager.class).isKeyguardLocked();
    }
    private void poll() {
        if (!valid()) {
            if (sync && allowed(this) && !selected(this).isEmpty()) configure(0, true);
            else stopSelf();
            return;
        }
        if (unlocked()) {
            long now = System.currentTimeMillis();
            // Overlap the queries because Android can publish a transition a little late.
            UsageEvents events = usage.queryEvents(Math.max(start, now - 5000), now + 1);
            UsageEvents.Event event = new UsageEvents.Event();
            long previous = lastEvent;
            while (events != null && events.hasNextEvent()) {
                events.getNextEvent(event);
                if (event.getTimeStamp() <= previous) continue;
                String pkg = event.getPackageName();
                if (event.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                    lastEvent = event.getTimeStamp();
                    if (!pkg.equals(foreground)) clear();
                    if (apps.contains(pkg)) foreground = pkg;
                } else if (event.getEventType() == UsageEvents.Event.MOVE_TO_BACKGROUND) {
                    lastEvent = event.getTimeStamp();
                    if (pkg.equals(foreground)) clear();
                }
            }
            if (foreground != null && !handled) showReminder();
        } else {
            clear();
        }
        main.postDelayed(this::poll, 350);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
    private void showReminder() {
        handled = true;
        TextView message = new TextView(this);
        message.setText("Focus session in progress\nBack to FocusGrove  →");
        message.setGravity(Gravity.CENTER);
        message.setTextColor(0xfff6f8f3);
        message.setTextSize(18);
        message.setLineSpacing(dp(5), 1);
        message.setTypeface(Typeface.DEFAULT_BOLD);
        message.setPadding(dp(24), dp(20), dp(24), dp(20));
        GradientDrawable background = new GradientDrawable();
        background.setColor(0xff163f2e);
        background.setCornerRadius(dp(24));
        background.setStroke(dp(2), 0xffffbe38);
        message.setBackground(background);
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.CENTER;
        message.setOnClickListener(v -> returnToTimer(message));
        try {
            windows.addView(message, params);
            popup = message;
            main.postDelayed(() -> returnToTimer(message), 600);
            main.postDelayed(() -> { if (popup == message) hide(); }, 6000);
        } catch (WindowManager.BadTokenException | SecurityException e) {
            stopSelf();
        }
    }
    private void returnToTimer(TextView message) {
        if (popup != message || !valid() || !unlocked()) return;
        try { startActivity(open(this, true)); }
        catch (SecurityException ignored) { /* The card also supports a direct tap. */ }
    }
    private void hide() {
        if (popup != null) {
            windows.removeViewImmediate(popup);
            popup = null;
        }
    }
    private void clear() {
        hide();
        foreground = null;
        handled = false;
    }
    @Override public void onDestroy() {
        instance = null;
        active = false;
        main.removeCallbacksAndMessages(null);
        clear();
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
