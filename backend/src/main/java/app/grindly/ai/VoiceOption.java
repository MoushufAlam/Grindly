package app.grindly.ai;

/** One examiner's voice. Limited: made by Cloudflare, with a free amount per day. */
public record VoiceOption(String id, String name, String gender, String accent, boolean limited) {
    /** Cloudflare's name for a limited voice: "xf_thalia" is "thalia". */
    String speaker() {
        return id.substring(id.indexOf('_') + 1);
    }
}
