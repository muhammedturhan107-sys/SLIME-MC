package git.artdeell.mojo;

import android.app.Activity;
import android.os.Bundle;
import android.os.Environment;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import git.artdeell.mojo.catalog.CatalogSearchClient;
import git.artdeell.mojo.instances.Instance;
import git.artdeell.mojo.instances.Instances;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class SlimeCatalogActivity extends AppCompatActivity {
    private static final String BACKEND = "https://slime-mc-backend.onrender.com";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private LinearLayout results;
    private EditText query;
    private Spinner provider, type, loader;
    private TextView status;
    private Instance instance;
    private String loaderForSearch = "fabric";

    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        instance = Instances.loadSelectedInstance();
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(16), dp(14), dp(16), dp(16));
        root.setBackgroundColor(0xFF080D12);
        setContentView(root);

        TextView title = new TextView(this);
        title.setText("SLIME MC  •  MOD KATALOĞU");
        title.setTextColor(0xFF69EBA0);
        title.setTextSize(20);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Modrinth ve CurseForge içeriklerini ara. Uyumlu dosyaları indir; mod ve kaynak paketleri seçili profile yerleştirilir.");
        subtitle.setTextColor(0xFFA6B7B0);
        subtitle.setTextSize(12);
        subtitle.setPadding(0, dp(6), 0, dp(12));
        root.addView(subtitle);

        provider = spinner(root, new String[]{"Modrinth", "CurseForge"});
        type = spinner(root, new String[]{"Mod", "Eklenti (Plugin)", "Mod paketi", "Kaynak paketi", "Shader"});
        loader = spinner(root, new String[]{"Fabric", "Forge", "NeoForge", "Quilt", "Paper"});
        query = new EditText(this);
        query.setSingleLine(true);
        query.setHint("İçerik ara…");
        query.setTextColor(0xFFF4FFF8);
        query.setHintTextColor(0xFF82958B);
        query.setBackgroundColor(0xFF17242A);
        root.addView(query, new LinearLayout.LayoutParams(-1, dp(48)));

        Button search = button("ARA");
        root.addView(search, new LinearLayout.LayoutParams(-1, dp(46)));
        status = new TextView(this);
        status.setTextColor(0xFF69EBA0);
        status.setTextSize(12);
        status.setPadding(0, dp(8), 0, dp(8));
        root.addView(status);
        ScrollView scroll = new ScrollView(this);
        results = new LinearLayout(this);
        results.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(results);
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        search.setOnClickListener(v -> search());
    }

    private Spinner spinner(LinearLayout parent, String[] values) {
        Spinner spinner = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, values);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        parent.addView(spinner, new LinearLayout.LayoutParams(-1, dp(42)));
        return spinner;
    }

    private Button button(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(0xFF07110C);
        button.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF39E879));
        return button;
    }

    private int dp(int value) { return (int)(value * getResources().getDisplayMetrics().density + 0.5f); }

    private String selectedType() {
        switch (type.getSelectedItemPosition()) {
            case 1: return "plugin";
            case 2: return "modpack";
            case 3: return "resourcepack";
            case 4: return "shader";
            default: return "mod";
        }
    }

    private String selectedLoader() {
        switch (loader.getSelectedItemPosition()) {
            case 1: return "forge";
            case 2: return "neoforge";
            case 3: return "quilt";
            case 4: return "paper";
            default: return "fabric";
        }
    }

    private void search() {
        String term = query.getText().toString().trim();
        if (term.isEmpty()) { status.setText("Aramak istediğin içeriğin adını yaz."); return; }
        status.setText("Katalog aranıyor…");
        results.removeAllViews();
        final String typeValue = selectedType();
        final boolean curse = provider.getSelectedItemPosition() == 1;
        loaderForSearch = selectedLoader();
        worker.execute(() -> {
            try {
                String raw;
                if (curse) {
                    int classId = typeValue.equals("resourcepack") ? 12 :
                            typeValue.equals("modpack") ? 4471 :
                            typeValue.equals("shader") ? 6552 :
                            typeValue.equals("plugin") ? 5 : 6;
                    raw = CatalogSearchClient.searchCurseForge(BACKEND, term, classId, 30);
                } else {
                    raw = CatalogSearchClient.searchModrinth(term, typeValue, 30);
                }
                JSONArray items = curse ? new JSONObject(raw).optJSONArray("data") :
                        new JSONObject(raw).optJSONArray("hits");
                runOnUiThread(() -> {
                    results.removeAllViews();
                    if (items == null || items.length() == 0) { status.setText("Sonuç bulunamadı."); return; }
                    status.setText(items.length() + " sonuç bulundu • " + (curse ? "CurseForge" : "Modrinth"));
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item == null) continue;
                        addResult(item, curse, typeValue);
                    }
                });
            } catch (Exception error) {
                runOnUiThread(() -> status.setText("Arama başarısız: " + error.getMessage()));
            }
        });
    }

    private void addResult(JSONObject item, boolean curse, String projectType) {
        String id = curse ? item.optString("id") : item.optString("project_id");
        String name = curse ? item.optString("name", "İsimsiz içerik") : item.optString("title", "İsimsiz içerik");
        String description = curse ? item.optString("summary", "") : item.optString("description", "");
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(12), dp(10), dp(12), dp(10));
        card.setBackgroundColor(0xFF152129);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.setMargins(0, 0, 0, dp(10));
        results.addView(card, params);
        TextView heading = new TextView(this);
        heading.setText(name);
        heading.setTextColor(0xFFF4FFF8);
        heading.setTextSize(15);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        card.addView(heading);
        TextView detail = new TextView(this);
        detail.setText(description);
        detail.setTextColor(0xFFA6B7B0);
        detail.setTextSize(11);
        detail.setMaxLines(3);
        card.addView(detail);
        Button install = button(projectType.equals("plugin") || projectType.equals("modpack") ? "İNDİR" : "İNDİR VE KUR");
        card.addView(install);
        install.setOnClickListener(v -> download(id, name, item, curse, projectType, install));
    }

    private void download(String id, String name, JSONObject item, boolean curse, String projectType, Button button) {
        button.setEnabled(false);
        button.setText("İNDİRİLİYOR…");
        worker.execute(() -> {
            try {
                JSONObject file;
                if (curse) {
                    JSONArray files = item.optJSONArray("latestFiles");
                    if (files == null || files.length() == 0) throw new IOException("Bu içerik için indirilebilir dosya bulunamadı.");
                    file = files.getJSONObject(0);
                    String url = file.optString("downloadUrl", "");
                    if (url.isEmpty()) throw new IOException("CurseForge bu dosya için doğrudan indirme adresi sağlamadı.");
                    saveFile(url, file.optString("fileName", name + ".jar"), projectType);
                } else {
                    String version = instance == null ? "" : instance.versionId;
                    String query = "";
                    if (!version.isEmpty()) query += "game_versions=" + encode("[\"" + version + "\"]");
                    if (projectType.equals("mod")) query += (query.isEmpty() ? "" : "&") + "loaders=" + encode("[\"" + loaderForSearch + "\"]");
                    if (projectType.equals("plugin")) query += (query.isEmpty() ? "" : "&") + "loaders=" + encode("[\"paper\"]");
                    String endpoint = "https://api.modrinth.com/v2/project/" + encode(id) + "/version" + (query.isEmpty() ? "" : "?" + query);
                    JSONArray versions = new JSONArray(httpGet(endpoint));
                    if (versions.length() == 0) throw new IOException("Seçili Minecraft sürümü/yükleyici için uyumlu dosya bulunamadı.");
                    JSONObject first = versions.getJSONObject(0);
                    JSONArray files = first.optJSONArray("files");
                    if (files == null || files.length() == 0) throw new IOException("İndirilebilir dosya bulunamadı.");
                    file = files.getJSONObject(0);
                    for (int i = 0; i < files.length(); i++) if (files.getJSONObject(i).optBoolean("primary")) { file = files.getJSONObject(i); break; }
                    saveFile(file.getString("url"), file.optString("filename", name + ".jar"), projectType);
                }
                runOnUiThread(() -> { button.setText("TAMAMLANDI"); status.setText(name + " indirildi."); });
            } catch (Exception error) {
                runOnUiThread(() -> { button.setEnabled(true); button.setText("TEKRAR DENE"); status.setText("İndirme başarısız: " + error.getMessage()); });
            }
        });
    }

    private void saveFile(String address, String filename, String projectType) throws IOException {
        File target;
        if (instance != null && projectType.equals("mod")) target = new File(instance.getGameDirectory(), "mods");
        else if (instance != null && projectType.equals("resourcepack")) target = new File(instance.getGameDirectory(), "resourcepacks");
        else if (instance != null && projectType.equals("shader")) target = new File(instance.getGameDirectory(), "shaderpacks");
        else {
            File downloads = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (downloads == null) downloads = getFilesDir();
            target = new File(downloads, "SLIME-MC/" + folderName(projectType));
        }
        if (!target.exists() && !target.mkdirs()) throw new IOException("Hedef klasör oluşturulamadı.");
        String safe = filename.replaceAll("[^A-Za-z0-9._-]", "_");
        File output = new File(target, safe);
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        try (InputStream input = connection.getInputStream(); FileOutputStream out = new FileOutputStream(output)) {
            byte[] buffer = new byte[16384]; int count;
            while ((count = input.read(buffer)) != -1) out.write(buffer, 0, count);
        } finally { connection.disconnect(); }
    }

    private String folderName(String type) {
        if (type.equals("plugin")) return "Plugins";
        if (type.equals("modpack")) return "Modpacks";
        if (type.equals("resourcepack")) return "Resourcepacks";
        if (type.equals("shader")) return "Shaders";
        return "Mods";
    }

    private String httpGet(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(12000); connection.setReadTimeout(20000);
        connection.setRequestProperty("Accept", "application/json");
        try (InputStream input = connection.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = input.read(buffer)) != -1) out.write(buffer, 0, count);
            return out.toString(StandardCharsets.UTF_8.name());
        } finally { connection.disconnect(); }
    }

    private String encode(String value) throws IOException { return URLEncoder.encode(value, "UTF-8"); }

    @Override protected void onDestroy() {
        super.onDestroy();
        worker.shutdownNow();
    }
}