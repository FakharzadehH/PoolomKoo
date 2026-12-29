package ir.poolomkoo.alerts;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Recognise a single completed movement, never a balance or a request for approval. */
final class BluAlert {
    static final String PACKAGE = "com.samanpr.blu";
    private static final String DIGIT = "[0-9۰-۹٠-٩]";
    private static final String MONEY = "(?:" + DIGIT + "{1,3}(?:[,٬،]" + DIGIT + "{3})+|" + DIGIT + "{1,15})";
    private static final String UNIT = "(?:ریال|تومان|تومن)";
    private static final Pattern IGNORE = Pattern.compile("(?i)رمز|کد|تایید|تأیید|درخواست|بررسی|ناموفق|لغو|مسدود|ورود|https?://|otp|password|verification");
    private static final Pattern MOVEMENT = Pattern.compile(
        "^(?:بلو(?:بانک)?\\s+)?(?:برداشت پول|واریز پول|انتقال پل|دریافت پل|خرید|واریز|برداشت|انتقال وجه|کارت به کارت|دریافت وجه)\\s+"
        + "(?:[\\p{L} ]{1,70}[،,]\\s*)?(" + MONEY + ")\\s*(" + UNIT + ")\\s+"
        + "(از حساب شما (?:پرید|کسر شد|برداشت شد)|به حساب شما (?:نشست|واریز شد))[.،!]?"
        + "(?:\\s+(?:موجودی|مانده)\\s*[:：]\\s*" + MONEY + "\\s*" + UNIT + ")?"
        + "(?:\\s+(" + DIGIT + "{1,2}:" + DIGIT + "{2}(?::" + DIGIT + "{2})?)"
        + "\\s+(" + DIGIT + "{4}[./-]" + DIGIT + "{1,2}[./-]" + DIGIT + "{1,2}))?$" );
    final String id, amount, unit, direction, time, date;

    private BluAlert(Matcher m, String text, long timestamp) {
        amount = m.group(1);
        unit = m.group(2);
        direction = m.group(3);
        ZonedDateTime posted = Instant.ofEpochMilli(timestamp).atZone(ZoneId.of("Asia/Tehran"));
        time = m.group(4) == null ? posted.format(DateTimeFormatter.ofPattern("HH:mm:ss", Locale.ROOT)) : m.group(4);
        date = m.group(5) == null ? posted.toLocalDate().toString() : m.group(5);
        id = fingerprint(m.group(5) == null ? text + "|" + timestamp : text);
    }

    static BluAlert parse(String input, long timestamp) {
        if (input == null || input.length() > 768) return null;
        String text = input.replace('ي','ی').replace('ك','ک').replaceAll("[\\u200e\\u200f\\u202a-\\u202e]", "")
            .replaceAll("[\\s\\u00a0\\u200c]+", " ").trim();
        if (IGNORE.matcher(text).find()) return null;
        Matcher m = MOVEMENT.matcher(text);
        return m.matches() ? new BluAlert(m, text, timestamp) : null;
    }

    private static String fingerprint(String text) {
        try {
            StringBuilder hex = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8))) {
                hex.append(Character.forDigit((b >>> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException impossible) { throw new AssertionError(impossible); }
    }
}
