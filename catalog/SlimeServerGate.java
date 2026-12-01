package git.artdeell.mojo;

import android.app.Activity;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Checks the Minecraft server through a status endpoint that resolves Minecraft SRV records.
 * A raw TCP connection to HOST:25565 is not reliable when the host uses a custom SRV port.
 */
public final class SlimeServerGate {
    public static final String HOST = "slimemc.mangoohost.live";
    private static final int ATTEMPTS = 3;
    private static final int TIMEOUT_MS = 5000;

    public interface Callback {
        void onResult(boolean online, int attempts, String detail);
    }

    private SlimeServerGate() {}

    public static void check(Activity activity, Callback callback) {
        Thread worker = new Thread(() -> {
            boolean online = false;
            String detail = "Sunucu durumu doğrulanamadı.";
            int attemptsMade = 0;

            for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
                attemptsMade = attempt;
                HttpURLConnection connection = null;
                try {
                    // The status service performs Minecraft SRV lookup and checks the actual port.
                    URL url = new URL("https://api.mcsrvstat.us/3/" + HOST);
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setRequestMethod("GET");
                    connection.setConnectTimeout(TIMEOUT_MS);
                    connection.setReadTimeout(TIMEOUT_MS);
                    connection.setRequestProperty("Accept", "application/json");
                    connection.setRequestProperty("User-Agent", "SLIME-MC-Launcher/1.0");
                    int status = connection.getResponseCode();
                    if (status != HttpURLConnection.HTTP_OK) {
                        throw new IOException("Durum servisi HTTP " + status);
                    }

                    StringBuilder body = new StringBuilder();
                    try (InputStream input = connection.getInputStream();
                         BufferedReader reader = new BufferedReader(
                                 new InputStreamReader(input, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) body.append(line);
                    }

                    JSONObject result = new JSONObject(body.toString());
                    online = result.optBoolean("online", false);
                    if (online) {
                        detail = "Minecraft sunucusu çevrimiçi.";
                        break;
                    }
                    detail = "Sunucu çevrimdışı görünüyor veya bağlantıları kabul etmiyor.";
                } catch (Exception error) {
                    detail = error.getClass().getSimpleName() + ": "
                            + (error.getMessage() == null ? "Durum kontrolü başarısız." : error.getMessage());
                } finally {
                    if (connection != null) connection.disconnect();
                }

                if (attempt < ATTEMPTS) {
                    try {
                        Thread.sleep(1000L);
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                        detail = "Bağlantı kontrolü iptal edildi.";
                        break;
                    }
                }
            }

            final boolean result = online;
            final int count = attemptsMade;
            final String message = detail;
            if (!activity.isFinishing()) {
                activity.runOnUiThread(() -> {
                    if (!activity.isFinishing()) callback.onResult(result, count, message);
                });
            }
        }, "SLIME-MC-Server-Check");
        worker.setDaemon(true);
        worker.start();
    }
}
