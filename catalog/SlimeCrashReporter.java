package git.artdeell.mojo;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.RandomAccessFile;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Consent-based crash report prompt and uploader for SLIME MC. */
public final class SlimeCrashReporter {
    private static final String ENDPOINT = "https://slime-mc-backend.onrender.com/api/crash-reports";
    private static final int MAX_LOG_BYTES = 48000;

    private SlimeCrashReporter() {}

    public static boolean isLikelyCrash(File logFile) {
        String log = readTail(logFile).toLowerCase(java.util.Locale.ROOT);
        String[] markers = {
            "---- minecraft crash report ----",
            "java.lang.outofmemoryerror",
            "exception in thread \"main\"",
            "uncaught exception",
            "a critical error occurred",
            "fatal error",
            "crash report saved to"
        };
        for (String marker : markers) if (log.contains(marker)) return true;
        return false;
    }

    public static void offer(Activity activity, String minecraftVersion, Runnable after) {
        activity.runOnUiThread(() -> new AlertDialog.Builder(activity)
            .setTitle("SLIME MC • Oyun çökmesi algılandı")
            .setMessage("Hata günlüğünü destek ekibine göndermek ister misin? Gönderimden önce onayın gerekir. Günlükte cihaz veya oyun bilgileri bulunabilir.")
            .setPositiveButton("Raporu gönder", (dialog, which) ->
                upload(activity, minecraftVersion, after))
            .setNegativeButton("Gönderme", (dialog, which) -> after.run())
            .setOnCancelListener(dialog -> after.run())
            .show());
    }

    private static void upload(Activity activity, String version, Runnable after) {
        Thread worker = new Thread(() -> {
            HttpURLConnection connection = null;
            String reportId = null;
            String failure = null;
            try {
                JSONObject body = new JSONObject();
                body.put("launcherVersion", BuildConfig.VERSION_NAME);
                body.put("minecraftVersion", version == null ? "unknown" : version);
                body.put("device", Build.MANUFACTURER + " " + Build.MODEL);
                body.put("log", readTail(new File(Tools.DIR_GAME_HOME, "latestlog.txt")));
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                connection = (HttpURLConnection) new URL(ENDPOINT).openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(15000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                connection.setFixedLengthStreamingMode(bytes.length);
                try (java.io.OutputStream out = connection.getOutputStream()) { out.write(bytes); }
                int status = connection.getResponseCode();
                InputStream input = status >= 200 && status < 300
                    ? connection.getInputStream() : connection.getErrorStream();
                String response = readStream(input);
                if (status < 200 || status >= 300) throw new java.io.IOException("HTTP " + status);
                reportId = new JSONObject(response).optString("reportId", "");
                if (reportId.isEmpty()) throw new java.io.IOException("Rapor kodu alınamadı.");
            } catch (Exception error) {
                failure = error.getMessage() == null ? "Bağlantı hatası" : error.getMessage();
            } finally {
                if (connection != null) connection.disconnect();
            }
            final String finalId = reportId;
            final String finalFailure = failure;
            activity.runOnUiThread(() -> {
                if (finalFailure == null) {
                    Toast.makeText(activity, "Rapor gönderildi. Kod: " + finalId, Toast.LENGTH_LONG).show();
                } else {
                    Toast.makeText(activity, "Rapor gönderilemedi: " + finalFailure, Toast.LENGTH_LONG).show();
                }
                after.run();
            });
        }, "SLIME-MC-Crash-Upload");
        worker.setDaemon(true);
        worker.start();
    }

    private static String readTail(File file) {
        if (file == null || !file.isFile()) return "";
        try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
            long length = input.length();
            long start = Math.max(0, length - MAX_LOG_BYTES);
            byte[] bytes = new byte[(int) (length - start)];
            input.seek(start);
            input.readFully(bytes);
            return new String(bytes, StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            return "";
        }
    }

    private static String readStream(InputStream input) throws Exception {
        if (input == null) return "";
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[2048];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
