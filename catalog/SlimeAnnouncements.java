package git.artdeell.mojo;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.text.TextUtils;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class SlimeAnnouncements {
    private static final String ENDPOINT = "https://slime-mc-backend.onrender.com/api/announcements";
    private static final String PREFS = "slime_mc_news";
    private static final String LAST_SEEN = "last_seen_id";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private SlimeAnnouncements() {}

    public static void open(Activity activity) {
        fetch(activity, true, false);
    }

    public static void checkNew(Activity activity) {
        fetch(activity, false, true);
    }

    private static void fetch(Activity activity, boolean showAll, boolean silent) {
        EXECUTOR.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(ENDPOINT).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(9000);
                connection.setReadTimeout(12000);
                connection.setRequestProperty("Accept", "application/json");
                StringBuilder response = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                        connection.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) response.append(line);
                }
                JSONArray items = new JSONArray(response.toString());
                if (items.length() == 0) {
                    if (showAll) activity.runOnUiThread(() -> Toast.makeText(activity,
                            "Henüz duyuru yok.", Toast.LENGTH_SHORT).show());
                    return;
                }
                SharedPreferences prefs = activity.getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
                String lastSeen = prefs.getString(LAST_SEEN, "");
                JSONObject newest = items.getJSONObject(0);
                String newestId = newest.optString("id", "");
                if (!showAll && (TextUtils.isEmpty(newestId) || newestId.equals(lastSeen))) return;
                StringBuilder message = new StringBuilder();
                int count = showAll ? items.length() : 1;
                for (int i = 0; i < count; i++) {
                    JSONObject item = items.getJSONObject(i);
                    if (i > 0) message.append("\n\n────────────────\n\n");
                    message.append(item.optString("title", "SLIME MC Duyurusu"))
                            .append("\n")
                            .append(item.optString("body", ""));
                }
                String shownId = newestId;
                String shownMessage = message.toString();
                activity.runOnUiThread(() -> {
                    if (activity.isFinishing()) return;
                    new AlertDialog.Builder(activity)
                            .setTitle(showAll ? "SLIME MC • Duyurular" : "Yeni SLIME MC duyurusu")
                            .setMessage(shownMessage)
                            .setPositiveButton("Tamam", (dialog, which) -> {
                                if (!TextUtils.isEmpty(shownId)) prefs.edit().putString(LAST_SEEN, shownId).apply();
                            })
                            .setOnCancelListener(dialog -> {
                                if (!TextUtils.isEmpty(shownId)) prefs.edit().putString(LAST_SEEN, shownId).apply();
                            })
                            .show();
                });
            } catch (Exception error) {
                if (showAll && !silent) activity.runOnUiThread(() -> {
                    if (!activity.isFinishing()) Toast.makeText(activity,
                            "Duyurular alınamadı. İnternet bağlantını kontrol et.",
                            Toast.LENGTH_LONG).show();
                });
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }
}
