package com.cceronn.planesdedos;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.graphics.Color;
import android.view.Gravity;
import android.widget.*;
import androidx.browser.customtabs.*;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import java.util.Arrays;

public final class MainActivity extends Activity {
    private static final Uri SITE = Uri.parse("https://planes-de-dos.cceronnoguera.workers.dev/");
    private final Handler timer = new Handler(Looper.getMainLooper());
    private boolean bound, launched;
    private Uri target = SITE;
    private final CustomTabsServiceConnection connection = new CustomTabsServiceConnection() {
        @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
            if (launched || isFinishing() || isDestroyed()) return;
            try {
                client.warmup(0);
                CustomTabsSession session = client.newSession(null);
                if (session == null) { fallback(); return; }
                PushService.tokens(MainActivity.this).store(androidx.browser.trusted.Token.create(name.getPackageName(), getPackageManager()));
                Intent intent = new TrustedWebActivityIntentBuilder(target).build(session).getIntent();
                intent.setPackage(name.getPackageName());
                startActivity(intent);
                launched = true;
                finish();
            } catch (RuntimeException unsupported) { fallback(); }
        }
        @Override public void onServiceDisconnected(ComponentName name) { fallback(); }
    };
    private void fallback() {
        if (launched || isFinishing() || isDestroyed()) return;
        launched = true;
        try { Intent web = new Intent(Intent.ACTION_VIEW, target);
            web.setSelector(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER));
            startActivity(web); finish(); }
        catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Instala o activa Chrome para abrir Planes de Dos.", Toast.LENGTH_LONG).show();
            finish();
        }
    }
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        TextView title = new TextView(this);
        title.setText("♡\nPlanes de Dos");
        title.setTextColor(Color.WHITE);
        title.setTextSize(30);
        title.setGravity(Gravity.CENTER);
        setContentView(title);
        Uri link=getIntent().getData();
        if (link!=null && "https".equals(link.getScheme()) && SITE.getAuthority().equals(link.getAuthority())
                && "/".equals(link.getPath())) target=link;
        try {
            android.content.pm.PackageInfo app=getPackageManager().getPackageInfo(getPackageName(),0);
            Uri.Builder launch=SITE.buildUpon().appendQueryParameter("androidBuild",Integer.toString(app.versionCode));
            if(app.versionName!=null) launch.appendQueryParameter("androidVersion",app.versionName);
            String cita=target.getQueryParameter("cita");
            if(cita!=null) launch.appendQueryParameter("cita",cita);
            target=launch.fragment(target.getFragment()).build();
        } catch (android.content.pm.PackageManager.NameNotFoundException ignored) {}
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0
                && !getPreferences(MODE_PRIVATE).getBoolean("asked", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("asked",true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 11);
            return;
        }
        openSite();
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==11) openSite();
    }
    private void openSite() {
        String provider = CustomTabsClient.getPackageName(this, Arrays.asList("com.android.chrome"), true);
        if (provider == null) provider = CustomTabsClient.getPackageName(this, null);
        if (provider != null) bound = CustomTabsClient.bindCustomTabsService(this, provider, connection);
        if (!bound) fallback();
        else timer.postDelayed(this::fallback, 4000);
    }
    @Override protected void onDestroy() {
        timer.removeCallbacksAndMessages(null);
        if (bound) unbindService(connection);
        super.onDestroy();
    }
}
