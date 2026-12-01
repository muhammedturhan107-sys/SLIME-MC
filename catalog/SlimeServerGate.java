package git.artdeell.mojo;

import android.app.Activity;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;

/** Checks SLIME MC reachability before starting the game. */
public final class SlimeServerGate {
    public static final String HOST = "slimemc.mangoohost.live";
    public static final int PORT = 25565;
    private static final int ATTEMPTS = 3;
    private static final int CONNECT_TIMEOUT_MS = 3500;

    public interface Callback {
        void onResult(boolean online, int attempts, String detail);
    }

    private SlimeServerGate() {}

    public static void check(Activity activity, Callback callback) {
        Thread worker = new Thread(() -> {
            boolean online = false;
            String detail = "Bağlantı kurulamadı.";
            int attemptsMade = 0;
            for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
                attemptsMade = attempt;
                try (Socket socket = new Socket()) {
                    socket.connect(new InetSocketAddress(HOST, PORT), CONNECT_TIMEOUT_MS);
                    online = true;
                    detail = "Sunucu bağlantısı hazır.";
                    break;
                } catch (IOException error) {
                    detail = error.getClass().getSimpleName() + ": "
                            + (error.getMessage() == null ? "Bağlantı hatası" : error.getMessage());
                    if (attempt < ATTEMPTS) {
                        try {
                            Thread.sleep(900L);
                        } catch (InterruptedException interrupted) {
                            Thread.currentThread().interrupt();
                            detail = "Bağlantı kontrolü iptal edildi.";
                            break;
                        }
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
