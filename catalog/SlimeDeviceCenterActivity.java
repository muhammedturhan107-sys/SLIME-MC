package git.artdeell.mojo;

import android.app.ActivityManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.StatFs;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import git.artdeell.mojo.instances.Instance;
import git.artdeell.mojo.instances.Instances;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** V3 device diagnostics and safe backup of selected profile settings. */
public final class SlimeDeviceCenterActivity extends AppCompatActivity {
    private LinearLayout content;
    private TextView reportView;
    private GLSurfaceView glSurface;
    private volatile String glVendor = "OpenGL bilgisi bekleniyor…";
    private volatile String glRenderer = "—";
    private volatile String glVersion = "—";
    private Instance selectedInstance;

    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        selectedInstance = Instances.loadSelectedInstance();
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(0xFF080D12);
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(18), dp(18), dp(18), dp(22));
        scroll.addView(content);
        setContentView(scroll);

        addText("SLIME MC  •  V3 KONTROL MERKEZİ", 21, 0xFF69EBA0, true);
        addText("Cihaz uyumluluğu, grafik sürücüsü ve profil yedekleme", 12, 0xFFA6B7B0, false);
        gap(14);
        reportView = addText(buildReport(), 12, 0xFFF4FFF8, false);
        reportView.setBackgroundColor(0xFF152129);
        reportView.setPadding(dp(14), dp(14), dp(14), dp(14));

        Button refresh = button("ANALİZİ YENİLE");
        refresh.setOnClickListener(v -> {
            selectedInstance = Instances.loadSelectedInstance();
            reportView.setText(buildReport());
            Toast.makeText(this, "Cihaz bilgileri yenilendi.", Toast.LENGTH_SHORT).show();
        });
        Button copy = button("TANI RAPORUNU KOPYALA");
        copy.setOnClickListener(v -> {
            ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (clipboard != null) {
                clipboard.setPrimaryClip(ClipData.newPlainText("SLIME MC V3 tanı raporu", buildReport()));
                Toast.makeText(this, "Tanı raporu panoya kopyalandı.", Toast.LENGTH_SHORT).show();
            }
        });
        Button backup = button("PROFİL AYARLARINI YEDEKLE");
        backup.setOnClickListener(v -> createProfileBackup());

        gap(8);
        addText("Not: Bu ekran Android OpenGL ES bilgisini ölçer. Minecraft içindeki LWJGL/GL4ES ve LTW desteğini tek başına doğrulamaz.", 11, 0xFFFFD27A, false);

        glSurface = new GLSurfaceView(this);
        glSurface.setEGLContextClientVersion(2);
        glSurface.setRenderer(new GLSurfaceView.Renderer() {
            @Override public void onSurfaceCreated(GL10 gl, EGLConfig config) {
                glVendor = glString(GLES20.GL_VENDOR);
                glRenderer = glString(GLES20.GL_RENDERER);
                glVersion = glString(GLES20.GL_VERSION);
                runOnUiThread(() -> { if (reportView != null) reportView.setText(buildReport()); });
            }
            @Override public void onSurfaceChanged(GL10 gl, int width, int height) {}
            @Override public void onDrawFrame(GL10 gl) {}
        });
        glSurface.setAlpha(0.01f);
        content.addView(glSurface, new LinearLayout.LayoutParams(dp(2), dp(2)));
    }

    private String buildReport() {
        StringBuilder out = new StringBuilder();
        out.append("CİHAZ\n").append(Build.MANUFACTURER).append(" ").append(Build.MODEL);
        out.append("\nAndroid: ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append(")\nABI: ");
        if (Build.SUPPORTED_ABIS != null) {
            for (int i = 0; i < Build.SUPPORTED_ABIS.length; i++) {
                if (i > 0) out.append(", ");
                out.append(Build.SUPPORTED_ABIS[i]);
            }
        } else out.append(Build.CPU_ABI);
        out.append("\n\nBELLEK\n");
        ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        if (manager != null) {
            manager.getMemoryInfo(memory);
            out.append("Toplam RAM: ").append(bytes(memory.totalMem)).append("\nKullanılabilir RAM: ").append(bytes(memory.availMem));
            out.append("\nDüşük bellek durumu: ").append(memory.lowMemory ? "Evet" : "Hayır").append("\n");
        }
        out.append("Launcher heap üst sınırı: ").append(bytes(Runtime.getRuntime().maxMemory()));
        out.append("\n\nANDROID OPENGL ES\nÜretici: ").append(glVendor);
        out.append("\nGPU/Renderer: ").append(glRenderer).append("\nSürüm: ").append(glVersion);
        out.append("\n\nMINECRAFT PROFİLİ\n");
        if (selectedInstance == null) out.append("Seçili profil: Yok\n");
        else {
            out.append("Sürüm: ").append(selectedInstance.versionId).append("\n");
            File gameDir = selectedInstance.getGameDirectory();
            out.append("Oyun klasörü: ").append(gameDir == null ? "—" : gameDir.getAbsolutePath()).append("\n");
            if (gameDir != null && gameDir.exists()) {
                try { out.append("Boş alan: ").append(bytes(new StatFs(gameDir.getAbsolutePath()).getAvailableBytes())).append("\n"); }
                catch (Exception ignored) { out.append("Boş alan: Ölçülemedi\n"); }
            }
        }
        try { out.append("\nSLIME MC sürümü: ").append(getPackageManager().getPackageInfo(getPackageName(), 0).versionName).append("\n"); }
        catch (Exception ignored) {}
        out.append("Launcher Java: ").append(System.getProperty("java.version", "bilinmiyor"));
        out.append("\n\nBu rapor Android/launcher tanı bilgisidir; Minecraft oyun runtime'ının LTW uyumluluk garantisi değildir.\n");
        return out.toString();
    }

    private void createProfileBackup() {
        if (selectedInstance == null) {
            Toast.makeText(this, "Önce bir Minecraft profili seç.", Toast.LENGTH_LONG).show();
            return;
        }
        File gameDir = selectedInstance.getGameDirectory();
        if (gameDir == null || !gameDir.isDirectory()) {
            Toast.makeText(this, "Seçili profil klasörü bulunamadı.", Toast.LENGTH_LONG).show();
            return;
        }
        File base = getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
        if (base == null) base = getFilesDir();
        File folder = new File(base, "SLIME-MC/backups");
        if (!folder.exists() && !folder.mkdirs()) {
            Toast.makeText(this, "Yedek klasörü oluşturulamadı.", Toast.LENGTH_LONG).show();
            return;
        }
        String stamp = new java.text.SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new java.util.Date());
        File target = new File(folder, "profile-" + stamp + ".zip");
        int copied = 0;
        try (ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(target))) {
            String[] names = {"options.txt", "servers.dat", "optionsof.txt", "optionsshaders.txt"};
            for (String name : names) {
                File source = new File(gameDir, name);
                if (source.isFile()) { addFile(zip, source, name); copied++; }
            }
            if (copied == 0) {
                target.delete();
                Toast.makeText(this, "Yedeklenecek profil ayarı bulunamadı.", Toast.LENGTH_LONG).show();
                return;
            }
            Toast.makeText(this, "Yedek oluşturuldu: " + target.getAbsolutePath(), Toast.LENGTH_LONG).show();
        } catch (IOException error) {
            target.delete();
            Toast.makeText(this, "Yedekleme başarısız: " + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private static void addFile(ZipOutputStream zip, File source, String name) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        try (BufferedInputStream input = new BufferedInputStream(new FileInputStream(source))) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) zip.write(buffer, 0, count);
        }
        zip.closeEntry();
    }

    private static String glString(int key) {
        String value = GLES20.glGetString(key);
        return value == null ? "Bilgi alınamadı" : value;
    }

    private TextView addText(String value, int size, int color, boolean bold) {
        TextView text = new TextView(this);
        text.setText(value);
        text.setTextSize(size);
        text.setTextColor(color);
        if (bold) text.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        content.addView(text, new LinearLayout.LayoutParams(-1, -2));
        return text;
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextColor(0xFF07110C);
        button.setAllCaps(false);
        button.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF39E879));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(48));
        params.topMargin = dp(9);
        content.addView(button, params);
        return button;
    }

    private void gap(int value) {
        content.addView(new View(this), new LinearLayout.LayoutParams(1, dp(value)));
    }

    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    private static String bytes(long value) {
        if (value < 0) return "bilinmiyor";
        double size = value;
        String[] units = {"B", "KB", "MB", "GB", "TB"};
        int unit = 0;
        while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
        return String.format(Locale.US, "%.2f %s", size, units[unit]);
    }

    @Override protected void onResume() {
        super.onResume();
        if (glSurface != null) glSurface.onResume();
    }

    @Override protected void onPause() {
        if (glSurface != null) glSurface.onPause();
        super.onPause();
    }
}
