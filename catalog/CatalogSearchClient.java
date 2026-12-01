package git.artdeell.mojo.catalog;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Network layer for the in-launcher content catalog.
 *
 * Modrinth is queried through its public v2 API. CurseForge is deliberately
 * routed through the SLIME MC backend: its API key must never be embedded
 * in the APK or committed to the public repository.
 *
 * Call these methods from a background executor, never from the UI thread.
 */
public final class CatalogSearchClient {
    private static final String MODRINTH_API = "https://api.modrinth.com/v2";
    private static final int CONNECT_TIMEOUT_MS = 12000;
    private static final int READ_TIMEOUT_MS = 20000;

    private CatalogSearchClient() {}

    public static String searchModrinth(String query, String projectType, int limit)
            throws IOException {
        String type = normalizeProjectType(projectType);
        int safeLimit = Math.max(1, Math.min(limit, 100));
        String facets = "[[\"project_type:" + type + "\"]]";
        String url = MODRINTH_API + "/search?query=" + encode(query)
                + "&facets=" + encode(facets) + "&limit=" + safeLimit;
        return get(url, "SLIME-MC/1.0 (Android launcher)");
    }

    /**
     * Calls the SLIME MC backend proxy, not CurseForge directly.
     * The backend owns and protects the official CurseForge API key.
     */
    public static String searchCurseForge(String backendBaseUrl, String query,
                                          int classId, int pageSize) throws IOException {
        if (backendBaseUrl == null || !backendBaseUrl.startsWith("https://")) {
            throw new IOException("A valid HTTPS SLIME MC catalog backend is required.");
        }
        int safePageSize = Math.max(1, Math.min(pageSize, 50));
        String base = backendBaseUrl.endsWith("/")
                ? backendBaseUrl.substring(0, backendBaseUrl.length() - 1)
                : backendBaseUrl;
        String url = base + "/api/catalog/curseforge/search?gameId=432&classId="
                + classId + "&pageSize=" + safePageSize + "&searchFilter=" + encode(query);
        return get(url, "SLIME-MC/1.0 (Android launcher)");
    }

    private static String normalizeProjectType(String projectType) throws IOException {
        if (projectType == null) throw new IOException("Project type is required.");
        switch (projectType.toLowerCase(java.util.Locale.ROOT)) {
            case "mod":
            case "modpack":
            case "resourcepack":
            case "shader":
            case "plugin":
            case "datapack":
                return projectType.toLowerCase(java.util.Locale.ROOT);
            default:
                throw new IOException("Unsupported Modrinth project type: " + projectType);
        }
    }

    private static String encode(String value) throws IOException {
        return URLEncoder.encode(value == null ? "" : value, "UTF-8");
    }

    private static String get(String address, String userAgent) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
        connection.setReadTimeout(READ_TIMEOUT_MS);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("User-Agent", userAgent);
        try {
            int status = connection.getResponseCode();
            InputStream stream = status >= 200 && status < 300
                    ? connection.getInputStream() : connection.getErrorStream();
            StringBuilder body = new StringBuilder();
            if (stream != null) {
                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) body.append(line);
                }
            }
            if (status < 200 || status >= 300) {
                throw new IOException("Catalog request failed (HTTP " + status + "): "
                        + body.toString());
            }
            return body.toString();
        } finally {
            connection.disconnect();
        }
    }
}
