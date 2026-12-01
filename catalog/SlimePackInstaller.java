package git.artdeell.mojo.catalog;

import android.content.Context;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Installs the bundled SLIME MC Turkish resource pack into the selected Minecraft instance. */
public final class SlimePackInstaller {
    private static final String PACK_FILE = "SLIME-MC-V2.zip";
    private static final String PACK_ASSET = "slime-mc-v2.zip";
    private SlimePackInstaller() {}

    public static void install(Context context, File gameDirectory) throws IOException {
        if (context == null || gameDirectory == null) throw new IOException("Oyun klasörü bulunamadı.");
        File packDirectory = new File(gameDirectory, "resourcepacks");
        if (!packDirectory.isDirectory() && !packDirectory.mkdirs()) throw new IOException("Kaynak paketi klasörü oluşturulamadı.");
        File destination = new File(packDirectory, PACK_FILE);
        File temporary = new File(packDirectory, PACK_FILE + ".tmp");
        try (InputStream input = context.getAssets().open(PACK_ASSET);
             OutputStream output = new BufferedOutputStream(new FileOutputStream(temporary))) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        } catch (IOException error) {
            temporary.delete();
            throw new IOException("SLIME MC Türkçe paketi okunamadı: " + error.getMessage(), error);
        }
        if (destination.exists() && !destination.delete()) { temporary.delete(); throw new IOException("Eski kaynak paketi güncellenemedi."); }
        if (!temporary.renameTo(destination)) { temporary.delete(); throw new IOException("Kaynak paketi kaydedilemedi."); }

        File options = new File(gameDirectory, "options.txt");
        String content = options.isFile() ? read(options) : "";
        content = setOption(content, "lang", "tr_tr");
        String packs = getOption(content, "resourcePacks");
        if (packs == null || packs.trim().isEmpty()) packs = "[\"vanilla\"]";
        if (!packs.contains("file/SLIME-MC-V2")) {
            String trimmed = packs.trim();
            if (trimmed.endsWith("]")) {
                String inner = trimmed.substring(0, trimmed.length() - 1);
                if (!inner.endsWith("[")) inner += ",";
                packs = inner + "\"file/SLIME-MC-V2\"]";
            } else packs = "[\"vanilla\",\"file/SLIME-MC-V2\"]";
        }
        content = setOption(content, "resourcePacks", packs);
        writeAtomic(options, content);
    }

    private static String read(File file) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        }
        return output.toString("UTF-8");
    }
    private static String getOption(String content, String key) {
        Matcher matcher = Pattern.compile("(?m)^" + Pattern.quote(key) + ":(.*)$").matcher(content);
        return matcher.find() ? matcher.group(1).trim() : null;
    }
    private static String setOption(String content, String key, String value) {
        String line = key + ":" + value;
        Matcher matcher = Pattern.compile("(?m)^" + Pattern.quote(key) + ":.*$").matcher(content);
        if (matcher.find()) return matcher.replaceFirst(Matcher.quoteReplacement(line));
        return content + (content.isEmpty() || content.endsWith("\n") ? "" : "\n") + line + "\n";
    }
    private static void writeAtomic(File target, String content) throws IOException {
        File temp = new File(target.getParentFile(), target.getName() + ".slime-tmp");
        try (OutputStream output = new FileOutputStream(temp)) {
            output.write(content.getBytes(StandardCharsets.UTF_8)); output.flush();
        }
        if (target.exists() && !target.delete()) { temp.delete(); throw new IOException("Oyun ayarları güncellenemedi."); }
        if (!temp.renameTo(target)) { temp.delete(); throw new IOException("Oyun ayarları kaydedilemedi."); }
    }
}
